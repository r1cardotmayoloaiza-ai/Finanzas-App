import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "../../../../lib/supabase/server";
import { parseSpanishMovementText, type ParsedMovement } from "../../../../lib/spanish-movement-parser";

export const maxDuration = 30;

type RequestBody = {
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

async function parseWithGemini(
  apiKey: string,
  body: RequestBody,
  defaultKind: "income" | "expense",
  categories: { name: string; kind: string }[]
): Promise<ParsedMovement> {
  const parts: Record<string, unknown>[] = [{ text: buildPrompt(defaultKind, categories, body.transcript) }];
  if (body.base64 && body.mimeType) {
    const cleanMime = body.mimeType.split(";")[0].trim() || (body.mode === "audio" ? "audio/webm" : "image/jpeg");
    parts.push({ inline_data: { mime_type: cleanMime, data: body.base64 } });
  }

  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastStatus = 0;
  let lastDetail = "";

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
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
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return sanitizeResult(parsed, defaultKind, categories, "gemini");
    }
    lastStatus = res.status;
    lastDetail = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403) break;
  }
  throw new Error(`Gemini ${lastStatus}: ${lastDetail.slice(0, 120)}`);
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

  if (body.base64 && body.base64.length > 6_000_000) {
    return NextResponse.json({ error: "El archivo supera el tamaño permitido." }, { status: 413 });
  }

  const defaultKind = body.defaultKind === "income" ? "income" : "expense";
  const categories = Array.isArray(body.categories) ? body.categories.slice(0, 100) : [];
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  try {
    if (geminiKey && (body.base64 || body.transcript)) {
      const parsed = await parseWithGemini(geminiKey, body, defaultKind, categories);
      return NextResponse.json({ ok: true, parsed });
    }
    if (openAiKey && (body.base64 || body.transcript)) {
      const parsed = await parseWithOpenAI(openAiKey, body, defaultKind, categories);
      return NextResponse.json({ ok: true, parsed });
    }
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
        ? "No pudimos entender el audio o la imagen. Intenta hablar más claro o usar el campo de texto abajo."
        : code === 401 || code === 403
        ? "La clave GEMINI_API_KEY en Vercel no es válida o está restringida."
        : code === 429
        ? "Se alcanzó el límite temporal de la IA. Intenta de nuevo en unos segundos."
        : "No fue posible analizar el archivo con IA en este momento. Puedes escribir o completar los datos abajo.";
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
