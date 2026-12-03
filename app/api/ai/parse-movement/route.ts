import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "../../../../lib/supabase/server";
import { parseSpanishMovementText, type ParsedMovement } from "../../../../lib/spanish-movement-parser";
import { hasProcessingConsent } from "../../../../lib/ai-consent.mjs";

export const maxDuration = 30;

type RequestBody = {
  consentToProcessing?: boolean;
  mode?: "image" | "audio" | "text";
  defaultKind?: "income" | "expense";
  base64?: string;
  mimeType?: string;
  transcript?: string;
  categories?: { name: string; kind: string }[];
};

function sanitizeResult(
  raw: Record<string, unknown>,
  defaultKind: "income" | "expense",
  categories: { name: string; kind: string }[],
  source: "gemini" | "openai"
): ParsedMovement {
  const kind = raw.kind === "income" || raw.kind === "expense" ? raw.kind : defaultKind;
  const amountNum = Number(raw.amount);
  const amount = Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum) : null;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const rawDate = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) && raw.date <= today ? raw.date : today;
  const description =
    typeof raw.description === "string" && raw.description.trim()
      ? raw.description.trim().slice(0, 180)
      : kind === "income"
      ? "Ingreso detectado"
      : "Gasto detectado";
  const rawCat = typeof raw.categoryName === "string" ? raw.categoryName.trim() : "";
  const categoryMatch = categories.find(
    (c) => c.kind === kind && c.name.toLowerCase() === rawCat.toLowerCase()
  )?.name || null;

  return {
    kind,
    amount,
    description,
    date: rawDate,
    categoryName: categoryMatch,
    notes: typeof raw.notes === "string" ? raw.notes.trim().slice(0, 400) : "",
    transcript: typeof raw.transcript === "string" ? raw.transcript.trim().slice(0, 500) : undefined,
    source,
  };
}

function buildPrompt(defaultKind: "income" | "expense", categories: { name: string; kind: string }[], transcript?: string) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const catList = categories.map((c) => `${c.name} (${c.kind})`).join(", ") || "Sin categorías";

  return [
    "Eres un asistente financiero experto en Colombia (moneda COP, pesos colombianos).",
    `Fecha actual en Colombia: ${today}. Tipo sugerido por defecto: ${defaultKind}.`,
    `Categorías disponibles del usuario: ${catList}.`,
    transcript ? `Texto o transcripción adicional del usuario: "${transcript}".` : "",
    "Extrae los datos del movimiento financiero (recibo/factura en imagen o nota de voz en audio) y responde ÚNICAMENTE un JSON válido con estos campos exactos:",
    `{"kind":"income"|"expense","amount":number|null,"description":string,"date":"YYYY-MM-DD","categoryName":string|null,"notes":string,"transcript":string}`,
    "Reglas: amount debe ser entero en COP sin puntos ni decimales; si dice '45 mil' o '45k' es 45000; no inventes montos si no se leen/escuchan claramente (devuelve null); description debe ser breve y clara (ej. comercio o concepto); date nunca puede ser futura respecto a la fecha actual.",
  ]
    .filter(Boolean)
    .join("\n");
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as unknown;
  if (Array.isArray(parsed)) {
    return (parsed[0] && typeof parsed[0] === "object" ? parsed[0] : {}) as Record<string, unknown>;
  }
  return (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
}

async function discoverFlashModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      models?: { name?: string; supportedGenerationMethods?: string[] }[];
    };
    const candidates = (data.models || []).filter(
      (m) =>
        m.name &&
        m.supportedGenerationMethods?.includes("generateContent") &&
        m.name.includes("flash") &&
        !m.name.includes("image") &&
        !m.name.includes("tts") &&
        !m.name.includes("live")
    );
    const preferred =
      candidates.find((m) => m.name?.includes("2.5-flash") && !m.name?.includes("lite")) ||
      candidates.find((m) => m.name?.includes("flash-latest")) ||
      candidates[0];
    return preferred?.name ? preferred.name.replace(/^models\//, "") : null;
  } catch {
    return null;
  }
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  parts: Record<string, unknown>[]
): Promise<{ ok: true; text: string } | { ok: false; status: number; detail: string }> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    }
  );
  if (res.ok) {
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return { ok: true, text: data.candidates?.[0]?.content?.parts?.[0]?.text || "{}" };
  }
  return { ok: false, status: res.status, detail: await res.text().catch(() => "") };
}

async function parseWithGemini(
  apiKey: string,
  body: RequestBody,
  defaultKind: "income" | "expense",
  categories: { name: string; kind: string }[]
): Promise<ParsedMovement> {
  const parts: Record<string, unknown>[] = [{ text: buildPrompt(defaultKind, categories, body.transcript) }];
  if (body.base64 && body.mimeType) {
    const cleanMime = body.mimeType.split(";")[0].trim() || (body.mode === "audio" ? "audio/webm" : "image/jpeg");
    parts.push({ inlineData: { mimeType: cleanMime, data: body.base64 } });
  }

  const models = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3-flash-preview"];
  let lastStatus = 0;
  let lastDetail = "";

  for (const model of models) {
    const attempt = await callGeminiModel(apiKey, model, parts);
    if (attempt.ok) {
      const parsed = extractJsonObject(attempt.text);
      return sanitizeResult(parsed, defaultKind, categories, "gemini");
    }
    lastStatus = attempt.status;
    lastDetail = attempt.detail;
    if (attempt.status === 401 || attempt.status === 403) break;
  }

  if (lastStatus === 404) {
    const discovered = await discoverFlashModel(apiKey);
    if (discovered && !models.includes(discovered)) {
      const attempt = await callGeminiModel(apiKey, discovered, parts);
      if (attempt.ok) {
        const parsed = extractJsonObject(attempt.text);
        return sanitizeResult(parsed, defaultKind, categories, "gemini");
      }
      lastStatus = attempt.status;
      lastDetail = attempt.detail;
    }
  }

  throw new Error(`Gemini ${lastStatus}: ${lastDetail.slice(0, 140)}`);
}

async function parseWithOpenAI(
  apiKey: string,
  body: RequestBody,
  defaultKind: "income" | "expense",
  categories: { name: string; kind: string }[]
): Promise<ParsedMovement> {
  let transcript = body.transcript || "";

  if (body.mode === "audio" && body.base64 && body.mimeType) {
    const cleanMime = body.mimeType.split(";")[0].trim() || "audio/webm";
    const buf = Buffer.from(body.base64, "base64");
    const ext = cleanMime.includes("mp4") ? "mp4" : cleanMime.includes("wav") ? "wav" : cleanMime.includes("ogg") ? "ogg" : "webm";
    const fd = new FormData();
    fd.append("file", new Blob([buf], { type: cleanMime }), `audio.${ext}`);
    fd.append("model", "gpt-4o-mini-transcribe");
    fd.append("language", "es");
    const tr = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: fd,
    });
    if (!tr.ok) throw new Error(`OpenAI audio error ${tr.status}`);
    const trJson = (await tr.json()) as { text?: string };
    if (trJson.text) transcript = trJson.text;
  }

  const content: Record<string, unknown>[] = [{ type: "text", text: buildPrompt(defaultKind, categories, transcript) }];
  if (body.mode === "image" && body.base64 && body.mimeType) {
    content.push({
      type: "image_url",
      image_url: { url: `data:${body.mimeType};base64,${body.base64}` },
    });
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}`);
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}") as Record<string, unknown>;
  if (!parsed.transcript && transcript) parsed.transcript = transcript;
  return sanitizeResult(parsed, defaultKind, categories, "openai");
}

export async function POST(request: NextRequest) {
  let authorized = false;
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.getClaims();
    authorized = !error && Boolean(data?.claims?.sub);
  } catch {
    authorized = false;
  }
  if (!authorized) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  if (!hasProcessingConsent(body)) {
    return NextResponse.json({ error: "Debes autorizar el procesamiento antes de continuar." }, { status: 400 });
  }

  if (body.base64 && body.base64.length > 6_000_000) {
    return NextResponse.json({ error: "El archivo supera el tamaño permitido." }, { status: 413 });
  }

  const defaultKind = body.defaultKind === "income" ? "income" : "expense";
  const categories = Array.isArray(body.categories) ? body.categories.slice(0, 100) : [];
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  try {
    let providerError: unknown;
    if (geminiKey && (body.base64 || body.transcript)) {
      try {
        const parsed = await parseWithGemini(geminiKey, body, defaultKind, categories);
        return NextResponse.json({ ok: true, parsed });
      } catch (error) { providerError = error; }
    }
    if (openAiKey && (body.base64 || body.transcript)) {
      try {
        const parsed = await parseWithOpenAI(openAiKey, body, defaultKind, categories);
        return NextResponse.json({ ok: true, parsed });
      } catch (error) { providerError = error; }
    }
    if (providerError) throw providerError;
  } catch (err) {
    if (body.transcript?.trim()) {
      const fallback = parseSpanishMovementText(
        body.transcript,
        defaultKind,
        categories.filter((c) => c.kind === defaultKind).map((c) => c.name)
      );
      return NextResponse.json({ ok: true, parsed: fallback });
    }
    const msg = err instanceof Error ? err.message : "";
    const statusMatch = msg.match(/Gemini (\d{3})/);
    const code = statusMatch ? Number(statusMatch[1]) : 0;
    const hint =
      code === 400
        ? "La IA no pudo interpretar ese audio o imagen (código 400). Intenta hablar más claro o usar el texto abajo."
        : code === 401 || code === 403
        ? `La clave GEMINI_API_KEY en Vercel no es válida o está restringida (código ${code}).`
        : code === 404
        ? "El modelo de IA configurado no estuvo disponible (código 404). Completa o dicta los datos abajo."
        : code === 429
        ? "Se alcanzó el límite temporal de la IA (código 429). Intenta de nuevo en unos segundos."
        : `No fue posible analizar con IA (${code ? `código ${code}` : "formato"}). Puedes completar o dictar los datos abajo.`;
    return NextResponse.json({ ok: false, error: hint }, { status: 502 });
  }

  if (body.transcript?.trim()) {
    const parsed = parseSpanishMovementText(
      body.transcript,
      defaultKind,
      categories.filter((c) => c.kind === defaultKind).map((c) => c.name)
    );
    return NextResponse.json({ ok: true, parsed });
  }

  return NextResponse.json(
    {
      ok: false,
      needsApiKey: true,
      error:
        body.mode === "image"
          ? "Para leer fotos de recibos con IA falta configurar GEMINI_API_KEY u OPENAI_API_KEY en Vercel. Puedes completar los datos abajo."
          : "No se detectó voz en el navegador y falta configurar GEMINI_API_KEY u OPENAI_API_KEY en Vercel para transcribir audio.",
    },
    { status: 200 }
  );
}
