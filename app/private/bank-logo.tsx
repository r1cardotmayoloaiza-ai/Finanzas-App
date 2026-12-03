"use client";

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
  return (` ${normalized} `).includes(` ${word} `);
}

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
  if (n.includes("colpatria") || n.includes("scotiabank")) return "colpatria";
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

export function BankLogo({ brand, label }: { brand: BankBrandId; label?: string }) {
  const common = {
    viewBox: "0 0 40 40",
    width: "100%",
    height: "100%",
    role: "img" as const,
    "aria-label": label || brand,
    className: "fin-bank-svg",
  };

  switch (brand) {
    case "lulo":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#0B1316" />
          <path d="M13 10.5V24.5C13 27.5 15.2 29.5 18.2 29.5H27.5" stroke="#B7F438" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="27.5" cy="14" r="3.2" fill="#3BE3A2" />
        </svg>
      );

    case "nequi":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#200020" />
          <path d="M12.5 28V12.5L22.5 27.5V12.5" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="28" cy="13.5" r="3.2" fill="#DA0081" />
          <path d="M26 26.5C27.4 26.5 28.6 25.4 29 24" stroke="#6E3BFF" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "bancolombia":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#1C1E26" />
          <path d="M8.5 16.5C15 13 24 12.2 31.5 13.8" stroke="#FDDA24" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M9.5 22C16 19.2 24.5 18.8 31 20.4" stroke="#0052B4" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M11 27.4C17 25.2 24.5 25 30 26.5" stroke="#EF3340" strokeWidth="4.2" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "nu":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#820AD1" />
          <path d="M10.5 26.5V16.5C10.5 14 12.3 12.5 14.5 12.5C16.7 12.5 18.2 14 18.2 16.5V26.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M21.8 13.5V23.5C21.8 26 23.6 27.5 25.8 27.5C28 27.5 29.5 26 29.5 23.5V13.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "daviplata":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#E30613" />
          <path d="M12.5 12H19.5C24.5 12 28 15.2 28 20C28 24.8 24.5 28 19.5 28H12.5V12Z" stroke="#FFFFFF" strokeWidth="3.4" strokeLinejoin="round" fill="none" />
          <circle cx="19" cy="20" r="2.6" fill="#FFE082" />
        </svg>
      );

    case "davivienda":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#D90416" />
          <path d="M10 20L20 11.5L30 20V28.5H10V20Z" fill="#FFFFFF" />
          <rect x="17.2" y="21.5" width="5.6" height="7" rx="1" fill="#D90416" />
        </svg>
      );

    case "bogota":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#00338D" />
          <circle cx="20" cy="18.5" r="7.5" fill="#FFD100" />
          <path d="M10 28.5C14.5 25.2 25.5 25.2 30 28.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "bbva":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#004481" />
          <text x="20" y="23.5" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" fontFamily="system-ui, sans-serif" letterSpacing="-0.4">
            BBVA
          </text>
          <path d="M11 28H29" stroke="#2DCCCD" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "occidente":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#003594" />
          <circle cx="20" cy="20" r="8.5" stroke="#FFFFFF" strokeWidth="3.5" fill="none" />
          <path d="M23 13.5L29 20L23 26.5" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );

    case "colpatria":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#EC111A" />
          <circle cx="20" cy="20" r="8" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
          <path d="M23.5 15.5C21.8 14.3 17.5 14.6 16.7 17.2C15.9 19.8 23.6 19.6 22.8 22.8C22 25.6 17.6 25.6 15.8 24.3" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "popular":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#007A3D" />
          <path d="M14 29V12H21.5C24.8 12 27 14 27 17C27 20 24.8 22 21.5 22H14" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="25.5" cy="27" r="2.8" fill="#FFD100" />
        </svg>
      );

    case "avvillas":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#0B2358" />
          <path d="M10 27L16.2 13L20.5 22.5L25 13L30 27" stroke="#E11D48" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M12.5 22.5H20.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case "cajasocial":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#0072CE" />
          <circle cx="20" cy="14" r="3.4" fill="#FFFFFF" />
          <path d="M12 27.5C12.8 22.5 16 20 20 20C24 20 27.2 22.5 28 27.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "agrario":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#006837" />
          <path d="M13 28C13 18.5 18.5 12.5 28 12C27.5 21.5 21.5 27.5 13 28Z" fill="#7ED957" />
          <path d="M13 28L23 17.5" stroke="#006837" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "itau":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#EC7000" />
          <rect x="7" y="7" width="26" height="26" rx="7" fill="#003399" />
          <text x="20" y="23.5" textAnchor="middle" fill="#FFD100" fontSize="11.5" fontWeight="800" fontFamily="system-ui, sans-serif">
            Itaú
          </text>
        </svg>
      );

    case "falabella":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#77B800" />
          <path d="M15 28V12.5H26" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M15 20H23.5" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        </svg>
      );

    case "rappi":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#FF441F" />
          <path d="M13.5 28V12H21.5C24.8 12 26.8 13.8 26.8 16.5C26.8 19 25 20.7 22.2 21L27 28" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M13.5 21H22" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case "uala":
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="finUala" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B5BFF" />
              <stop offset="100%" stopColor="#FF4F6D" />
            </linearGradient>
          </defs>
          <rect width="40" height="40" rx="12" fill="url(#finUala)" />
          <path d="M13 13V22C13 25.8 15.8 28.2 20 28.2C24.2 28.2 27 25.8 27 22V13" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "dale":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#6B1DFF" />
          <text x="20" y="23.8" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="800" fontFamily="system-ui, sans-serif">
            dale!
          </text>
        </svg>
      );

    case "movii":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#FF006E" />
          <path d="M10.5 26.5V14.5L16.5 22L22.5 14.5V26.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="28.5" cy="24" r="2.8" fill="#FFE600" />
        </svg>
      );

    case "mercadopago":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#009EE3" />
          <ellipse cx="20" cy="20" rx="11" ry="7.2" fill="#FFFFFF" />
          <path d="M13.5 20.5C15.5 18 18.2 18 20 20C21.8 18 24.5 18 26.5 20.5" stroke="#009EE3" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </svg>
      );

    case "paypal":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#003087" />
          <path d="M14.5 28L17 12.5H23.2C26.2 12.5 27.8 14 27.4 16.8C26.9 19.8 24.7 21.4 21.6 21.4H18.4" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M19 25.5L20.5 16.5H25C27.3 16.5 28.6 17.7 28.2 20C27.8 22.3 26.2 23.5 23.8 23.5H20.8" stroke="#009CDE" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );

    case "wise":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#9FE870" />
          <path d="M12.5 13L18.5 18.5L13 24H21.5L27.5 13H12.5Z" fill="#163300" />
          <path d="M19 27H26" stroke="#163300" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case "global66":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#0B1F44" />
          <text x="20" y="24" textAnchor="middle" fill="#2EE59D" fontSize="14.5" fontWeight="800" fontFamily="system-ui, sans-serif">
            G66
          </text>
        </svg>
      );

    case "pibank":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#18181B" />
          <text x="20" y="24.5" textAnchor="middle" fill="#FFD400" fontSize="16" fontWeight="800" fontFamily="system-ui, sans-serif">
            π
          </text>
        </svg>
      );

    case "bold":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#121B4F" />
          <text x="20" y="23.8" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800" fontFamily="system-ui, sans-serif">
            bold
          </text>
          <circle cx="30" cy="12" r="2.6" fill="#FF3E5F" />
        </svg>
      );

    case "finandina":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#A30062" />
          <path d="M14.5 27.5V12.5H26" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M14.5 20H23" stroke="#FF80C8" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );

    case "coomeva":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#00843D" />
          <circle cx="20" cy="20" r="8" stroke="#FFFFFF" strokeWidth="3.2" strokeDasharray="36 12" fill="none" />
        </svg>
      );

    case "bancamia":
      return (
        <svg {...common}>
          <rect width="40" height="40" rx="12" fill="#E65100" />
          <path d="M11 26V14.5L16.5 21L22 14.5V26" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="28" cy="14" r="2.8" fill="#52EDB8" />
        </svg>
      );
  }
}
