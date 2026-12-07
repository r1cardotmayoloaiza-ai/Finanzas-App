export type ParsedMovement = {
  kind: "income" | "expense";
  amount: number | null;
  description: string;
  date: string;
  categoryName: string | null;
  notes: string;
  source: "gemini" | "openai" | "speech-local";
  transcript?: string;
};

function bogotaDateOffset(daysAgo = 0): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() - daysAgo);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const NUMBER_WORDS: Record<string, number> = {
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  quince: 15,
  veinte: 20,
  veintiuno: 21,
  veintidos: 22,
  veintidós: 22,
  veinticinco: 25,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
};

function extractAmountCop(text: string): number | null {
  const lower = text.toLowerCase().replace(/\$/g, " ");

  // Ejemplos: "1.5 millones", "2 millones", "un millón", "1 millon 200 mil"
  const millionMatch = lower.match(/\b(\d+(?:[.,]\d+)?|un|uno|una|dos|tres|cuatro|cinco)\s+mill[oó]n(?:es)?(?:\s+(\d+)\s*mil)?/);
  if (millionMatch) {
    const baseRaw = millionMatch[1];
    const base = NUMBER_WORDS[baseRaw] ?? Number(baseRaw.replace(",", "."));
    const extraMil = millionMatch[2] ? Number(millionMatch[2]) * 1000 : 0;
    if (Number.isFinite(base) && base > 0) {
      return Math.round(base * 1_000_000 + extraMil);
    }
  }

  // Ejemplos: "45 mil", "45k", "120.5 mil"
  const thousandMatch = lower.match(/\b(\d+(?:[.,]\d+)?)\s*(?:mil|k)\b/);
  if (thousandMatch) {
    const base = Number(thousandMatch[1].replace(",", "."));
    if (Number.isFinite(base) && base > 0) return Math.round(base * 1000);
  }

  // Ejemplos con palabras: "cincuenta mil", "veinte cinco mil"
  const wordsMilMatch = lower.match(/\b([a-záéíóú]+(?:\s+y\s+[a-záéíóú]+)?)\s+mil\b/);
  if (wordsMilMatch) {
    const parts = wordsMilMatch[1].split(/\s+y\s+|\s+/).map((w) => NUMBER_WORDS[w] || 0);
    const sum = parts.reduce((a, b) => a + b, 0);
    if (sum > 0) return sum * 1000;
  }

  // Números con separadores de miles en Colombia: "45.000", "1.250.000", "45000"
  const formattedMatch = lower.match(/\b(\d{1,3}(?:[.,]\d{3})+|\d{3,9})\b/);
  if (formattedMatch) {
    const digits = formattedMatch[1].replace(/[.,]/g, "");
    const num = Number(digits);
    if (Number.isSafeInteger(num) && num > 0) return num;
  }

  return null;
}

export function parseSpanishMovementText(
  rawText: string,
  defaultKind: "income" | "expense",
  categoryNames: string[]
): ParsedMovement {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  let kind: "income" | "expense" = defaultKind;
  if (/(?:^|\s)(gast[eé]|pagu[eé]|compr[eé]|gasto|factura|compra|pago de|me cobraron|transfer[ií] para pagar)(?=\s|$|[.,;!?])/i.test(lower)) {
    kind = "expense";
  } else if (/(?:^|\s)(recib[ií]|me pagaron|cobr[eé]|ingreso|venta|vend[ií]|honorarios|n[oó]mina|salario|me entr[oó])(?=\s|$|[.,;!?])/i.test(lower)) {
    kind = "income";
  }

  let date = bogotaDateOffset(0);
  if (/(?:^|\s)(antier|anteayer)(?=\s|$|[.,;!?])/i.test(lower)) date = bogotaDateOffset(2);
  else if (/(?:^|\s)ayer(?=\s|$|[.,;!?])/i.test(lower)) date = bogotaDateOffset(1);

  const amount = extractAmountCop(text);

  // Limpiar palabras de relleno para dejar un concepto claro
  let description = text
    .replace(/\b(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento)(?:\s+y\s+(?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?\s+(?:mil|mill[oó]n(?:es)?)\b/gi, " ")
    .replace(/\$?\s*\b(\d+(?:[.,]\d+)?)\s*(?:mill[oó]n(?:es)?|mil|k)\b/gi, " ")
    .replace(/\$?\s*\b\d{1,3}(?:[.,]\d{3})+\b/g, " ")
    .replace(/\$?\s*\b\d{3,9}\b/g, " ")
    .replace(/(?:^|\s)(hoy|ayer|antier|anteayer|pesos|cop|en|de|por|para|el|la|un|una|me|pagaron|cobraron|gast[eé]|pagu[eé]|compr[eé]|recib[ií]|cobr[eé]|vend[ií])(?=\s|$|[.,;!?])/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (description.length > 0) {
    description = description.charAt(0).toUpperCase() + description.slice(1);
  } else {
    description = kind === "income" ? "Ingreso por voz" : "Gasto por voz";
  }

  if (kind === "expense" && description !== "Gasto por voz") {
    description = `Gasto de ${description.replace(/^gasto(?:\s+de)?\s*/i, "").toLocaleLowerCase("es-CO")}`;
  }

  const matchedCategory =
    categoryNames.find((cat) => lower.includes(cat.toLowerCase())) || null;

  return {
    kind,
    amount,
    description: description.slice(0, 120),
    date,
    categoryName: matchedCategory,
    notes: text,
    source: "speech-local",
    transcript: text,
  };
}

// Dividir solo si cada fragmento contiene una cantidad reconocible: evita inventar valores.
export function parseSpanishMovements(rawText:string, defaultKind:"income"|"expense", categoryNames:string[]): ParsedMovement & {items?:ParsedMovement[]} {
  const text=rawText.trim();
  const chunks=text.split(/\s*(?:[,;](?=\s|[a-záéíóú])|\s+y\s+)\s*/i).map(x=>x.trim()).filter(Boolean);
  if(chunks.length>1 && chunks.length<=20 && chunks.every(x=>extractAmountCop(x)!==null)){
    const items=chunks.map(x=>parseSpanishMovementText(x,defaultKind,categoryNames));
    return {...items[0],transcript:text,items};
  }
  if(chunks.length>1 && chunks.filter(x=>extractAmountCop(x)!==null).length>1){
    return {...parseSpanishMovementText(text,defaultKind,categoryNames),amount:null,description:'Revisa cada movimiento',transcript:text};
  }
  return parseSpanishMovementText(text,defaultKind,categoryNames);
}

// Solo acepta un total explícito y sin ambigüedad; no usa subtotal ni impuestos.
export function parseReceiptText(rawText:string,kind:"income"|"expense"):ParsedMovement {
  const lines=rawText.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const totals=lines.filter(line=>/\btotal(?:\s+a\s+pagar)?\b/i.test(line)&&!/\bsub\s*total\b/i.test(line)).map(line=>{
    const match=line.match(/(?:\$\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,9})(?:[.,]00)?\s*$/);
    if(!match)return null;const number=Number(match[1].replace(/[.,]/g,""));return Number.isSafeInteger(number)&&number>0?number:null;
  }).filter((x):x is number=>x!==null);
  const unique=[...new Set(totals)];
  return {kind,amount:unique.length===1?unique[0]:null,description:'',date:bogotaDateOffset(),categoryName:null,notes:'',source:'speech-local'};
}
