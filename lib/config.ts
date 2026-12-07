/** Valores iniciales de la identidad y localización; no contiene secretos. */
export const appConfig = {
  name: "FINANZA",
  tagline: "No solo administres tu dinero. Construye tu futuro.",
  locale: "es-CO",
  currency: "COP",
  timeZone: "America/Bogota",
  market: "Colombia",
  colors: { primary: "#071a42", accent: "#2864f0" },
  font: "Manrope",
} as const;
