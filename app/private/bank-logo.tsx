"use client";
import { useEffect, useState } from "react";

export type BankBrandId =
  | "lulo"
  | "nequi"
  | "bancolombia"
  | "nu"
  | "daviplata"
  | "davivienda"
  | "bogota"
  | "bbva"
  | "occidente"
  | "colpatria"
  | "popular"
  | "avvillas"
  | "cajasocial"
  | "agrario"
  | "itau"
  | "falabella"
  | "rappi"
  | "uala"
  | "dale"
  | "movii"
  | "mercadopago"
  | "paypal"
  | "wise"
  | "global66"
  | "pibank"
  | "bold"
  | "finandina"
  | "coomeva"
  | "bancamia";

function normalizeBankName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function hasWord(normalized: string, word: string): boolean {
  return ` ${normalized} `.includes(` ${word} `);
}

const GENERIC_ACCOUNT_NAMES = new Set([
  "efectivo",
  "caja",
  "caja menor",
  "billetera",
  "wallet",
  "banco",
  "cuenta",
  "cuenta bancaria",
  "cuenta de ahorros",
  "cuenta ahorros",
  "cuenta corriente",
  "ahorros",
  "ahorro",
  "tarjeta",
  "tarjeta de credito",
  "tarjeta credito",
  "principal",
  "mi cuenta",
  "dinero",
]);

const EXTERNAL_BANK_KEYWORDS = [
  "banco",
  "bank",
  "santander",
  "pichincha",
  "sudameris",
  "serfinanza",
  "revolut",
  "citibank",
  "citi",
  "hsbc",
  "chase",
  "mibanco",
  "payoneer",
  "binance",
  "airtm",
  "banistmo",
  "bcp",
  "interbank",
  "mercantil",
  "banesco",
  "btg",
  "skandia",
  "tyba",
  "trii",
];

export function detectBankBrand(accountName: string): BankBrandId | null {
  const n = normalizeBankName(accountName);
  if (!n) return null;

  if (n.includes("lulo")) return "lulo";
  if (n.includes("nequi")) return "nequi";
  if (n.includes("bancolombia") || n.includes("a la mano") || n.includes("alamano")) return "bancolombia";
  if (n.includes("daviplata")) return "daviplata";
  if (n.includes("davivienda")) return "davivienda";
  if (n.includes("nubank") || n.includes("nu bank") || n.includes("nu colombia") || n.includes("cajita nu") || hasWord(n, "nu")) return "nu";
  if (n.includes("bogota")) return "bogota";
  if (hasWord(n, "bbva")) return "bbva";
  if (n.includes("occidente")) return "occidente";
  if (n.includes("colpatria") || n.includes("scotiabank") || n.includes("davibank")) return "colpatria";
  if (n.includes("av villas") || n.includes("avvillas")) return "avvillas";
  if (n.includes("caja social") || hasWord(n, "bcs")) return "cajasocial";
  if (n.includes("agrario")) return "agrario";
  if (n.includes("banco popular") || hasWord(n, "popular")) return "popular";
  if (hasWord(n, "itau")) return "itau";
  if (n.includes("falabella") || hasWord(n, "cmr")) return "falabella";
  if (n.includes("rappi")) return "rappi";
  if (hasWord(n, "uala")) return "uala";
  if (hasWord(n, "dale")) return "dale";
  if (n.includes("movii")) return "movii";
  if (n.includes("mercado pago") || n.includes("mercadopago")) return "mercadopago";
  if (n.includes("paypal")) return "paypal";
  if (hasWord(n, "wise") || n.includes("transferwise")) return "wise";
  if (n.includes("global66") || n.includes("global 66")) return "global66";
  if (n.includes("pibank")) return "pibank";
  if (hasWord(n, "bold")) return "bold";
  if (n.includes("finandina")) return "finandina";
  if (n.includes("coomeva") || n.includes("bancoomeva")) return "coomeva";
  if (n.includes("bancamia")) return "bancamia";

  return null;
}

export function resolveBankLogoUrl(accountName: string, accountKind?: string): string | null {
  const brand = detectBankBrand(accountName);
  if (brand) return `https://res.cloudinary.com/do2emeu0/image/upload/${brand}`;

  const n = normalizeBankName(accountName);
  if (!n || GENERIC_ACCOUNT_NAMES.has(n)) return null;

  const looksLikeBank =
    accountKind === "bank" ||
    EXTERNAL_BANK_KEYWORDS.some((kw) => n.includes(kw));

  if (!looksLikeBank) return null;
  return `/api/bank-logo?q=${encodeURIComponent(accountName.trim())}`;
}

export function AccountLogoIcon({
  name,
  kind,
  className,
  fallback,
}: {
  name: string;
  kind?: string;
  className: string;
  fallback: React.ReactNode;
}) {
  const src = resolveBankLogoUrl(name, kind);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <span className={className}>{fallback}</span>;
  }

  return (
    <span className={`${className} has-bank-logo`}>
      <img
        src={src}
        alt={name}
        className="fin-bank-img"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
