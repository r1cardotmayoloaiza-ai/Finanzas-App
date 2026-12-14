import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "../../../../lib/supabase/server";
import { parseSpanishMovements, type ParsedMovement } from "../../../../lib/spanish-movement-parser";
import { hasProcessingConsent } from "../../../../lib/ai-consent.mjs";
import {generateGeminiJson,geminiMessage,GeminiError} from "../../../../lib/gemini-client.mjs";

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
type ReceiptLineItem = { description: string; quantity: number; amount: number };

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
    `{"kind":"income"|"expense","amount":number|null,"description":string,"date":"YYYY-MM-DD","categoryName":string|null,"notes":string,"transcript":string,"items":[{"kind":"income"|"expense","amount":number|null,"description":string,"date":"YYYY-MM-DD","categoryName":string|null,"notes":string}],"receiptItems":[{"description":string,"quantity":number,"amount":number}]}`,
    "En audio con varios movimientos, usa items con una entrada por movimiento; no combines importes. En una factura de imagen, conserva el total pagado en amount y devuelve en receiptItems una línea por cada producto o servicio claramente visible. Cada línea lleva nombre fiel y breve, cantidad y valor TOTAL neto de esa línea (no el precio unitario). No repitas el total del recibo como producto. Incluye impuestos y cargos que cambien el total como líneas claramente nombradas. Aplica los descuentos reduciendo el valor de la línea correspondiente; no agregues descuentos como valores positivos. Si las líneas no son legibles, devuelve receiptItems vacío; no inventes datos.",
    "Reglas: montos enteros en COP sin puntos ni decimales; no inventes valores ilegibles. description principal identifica el comercio o recibo y no concatena productos. La suma de receiptItems debe coincidir con amount; si no puedes cuadrarla con certeza, omite las líneas dudosas. Date nunca puede ser futura respecto a hoy.",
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

function ensureTranscriptItems(
  parsed: ParsedMovement & { items?: ParsedMovement[]; receiptItems?: ReceiptLineItem[] },
  body: RequestBody,
  defaultKind: "income" | "expense",
  categories: { name: string; kind: string }[]
): ParsedMovement & { items?: ParsedMovement[]; receiptItems?: ReceiptLineItem[] } {
  if (body.mode === "image") return parsed;
  const transcript = (body.transcript || parsed.transcript || "").trim();
  if (!transcript) return parsed;

  const split = parseSpanishMovements(
    transcript,
    defaultKind,
    categories.filter((category) => category.kind === defaultKind).map((category) => category.name)
  );
  if (!split.items || split.items.length < 2) return { ...parsed, transcript };

  // La IA puede transcribir bien la frase pero devolver un solo movimiento agregado.
  // Para frases con varios importes, la separación determinista preserva cada par monto/concepto.
  const items = split.items.map((item) => ({ ...item, source: parsed.source }));
  return { ...items[0], transcript, notes: parsed.notes || transcript, items };
}

async function parseWithGemini(apiKey:string,body:RequestBody,defaultKind:"income"|"expense",categories:{name:string;kind:string}[]):Promise<ParsedMovement & {items?: ParsedMovement[];receiptItems?:ReceiptLineItem[]}>{
 const parts:Record<string,unknown>[]=[{text:buildPrompt(defaultKind,categories,body.transcript)}];
 if(body.base64&&body.mimeType){const cleanMime=body.mimeType.split(';')[0].trim()||(body.mode==='audio'?'audio/webm':'image/jpeg');parts.push({inlineData:{mimeType:cleanMime,data:body.base64}})}
 const parsed=await generateGeminiJson(apiKey,{contents:[{role:'user',parts}],generationConfig:{temperature:0.1,maxOutputTokens:body.mode==='image'?4096:2048,responseMimeType:'application/json'}});
 if(!Array.isArray(parsed.items)&&!parsed.amount&&!(typeof parsed.description==='string'&&parsed.description.trim())&&!(typeof parsed.transcript==='string'&&parsed.transcript.trim()))throw new GeminiError('empty');
 const first=sanitizeResult(parsed,defaultKind,categories,'gemini');
 if(Array.isArray(parsed.items)&&parsed.items.length>20)throw new Error('Demasiados movimientos; intenta dividir el audio.');
 const items=body.mode!=='image'&&Array.isArray(parsed.items)?parsed.items.filter((item):item is Record<string,unknown>=>Boolean(item)&&typeof item==='object'&&!Array.isArray(item)).map(item=>sanitizeResult(item,defaultKind,categories,'gemini')):[];
 const receiptItems=body.mode==='image'?sanitizeReceiptItems(parsed.receiptItems):[];
 return items.length?{...first,...items[0],transcript:first.transcript,items}:receiptItems.length?{...first,receiptItems}:first;
}

function sanitizeReceiptItems(raw:unknown):ReceiptLineItem[]{
 if(!Array.isArray(raw))return [];
 return raw.slice(0,30).flatMap((value):ReceiptLineItem[]=>{
  if(!value||typeof value!=='object'||Array.isArray(value))return [];
  const item=value as Record<string,unknown>,description=typeof item.description==='string'?item.description.trim().replace(/\s+/g,' ').slice(0,100):'',amount=Number(item.amount),quantity=Number(item.quantity??1);
  if(!description||!Number.isSafeInteger(amount)||amount<=0||amount>9_000_000_000_000||!Number.isSafeInteger(quantity)||quantity<1||quantity>9999)return [];
  return [{description,quantity,amount}];
 });
}

async function parseWithOpenAI(
  apiKey: string,
  body: RequestBody,
  defaultKind: "income" | "expense",
  categories: { name: string; kind: string }[]
): Promise<ParsedMovement & {items?: ParsedMovement[];receiptItems?:ReceiptLineItem[]}> {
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
  const first=sanitizeResult(parsed, defaultKind, categories, "openai");
  if(Array.isArray(parsed.items)&&parsed.items.length>20)throw new Error("Demasiados movimientos");
  const items=body.mode!=="image"&&Array.isArray(parsed.items)?parsed.items.filter((item):item is Record<string,unknown>=>Boolean(item)&&typeof item==="object"&&!Array.isArray(item)).map(item=>sanitizeResult(item,defaultKind,categories,"openai")):[];
  const receiptItems=body.mode==="image"?sanitizeReceiptItems(parsed.receiptItems):[];
  return items.length?{...first,...items[0],transcript:first.transcript,items}:receiptItems.length?{...first,receiptItems}:first;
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
        const parsed = ensureTranscriptItems(await parseWithGemini(geminiKey, body, defaultKind, categories), body, defaultKind, categories);
        return NextResponse.json({ ok: true, parsed });
      } catch (error) { providerError = error; }
    }
    if (openAiKey && (body.base64 || body.transcript)) {
      try {
        const parsed = ensureTranscriptItems(await parseWithOpenAI(openAiKey, body, defaultKind, categories), body, defaultKind, categories);
        return NextResponse.json({ ok: true, parsed });
      } catch (error) { providerError = error; }
    }
    if (providerError) throw providerError;
  } catch (err) {
    if (body.transcript?.trim()) {
      const fallback = parseSpanishMovements(
        body.transcript,
        defaultKind,
        categories.filter((c) => c.kind === defaultKind).map((c) => c.name)
      );
      console.warn('Gemini movement failed, using local transcript:',err instanceof GeminiError?err.code:'unavailable');
      return NextResponse.json({ ok: true, parsed: fallback, warning: `${geminiMessage(err)} Se utilizó la interpretación de respaldo; revisa cada dato detectado.` });
    }
    const code=err instanceof GeminiError?err.code:'unavailable';
    console.warn('Gemini movement failed:',code,err instanceof GeminiError?err.status:0);
    return NextResponse.json({ok:false,error:geminiMessage(err)},{status:502});
  }

  if (body.transcript?.trim()) {
    const parsed = parseSpanishMovements(
      body.transcript,
      defaultKind,
      categories.filter((c) => c.kind === defaultKind).map((c) => c.name)
    );
    return NextResponse.json({ ok: true, parsed, warning: "Se utilizó la interpretación de respaldo; revisa cada dato detectado." });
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
