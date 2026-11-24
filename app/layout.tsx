import type { Metadata } from "next";
import "./globals.css";
import "./storage-warning.css";

export const metadata: Metadata = {
  title: "FINANZA | Tus finanzas, claras",
  description: "Gestión personal de ingresos, gastos, metas y presupuestos.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
