import type { Metadata } from "next";
import { appConfig } from "../lib/config";
import "./globals.css";
import "./storage-warning.css";
import "./demo-phase02.css";
import "./demo-redesign.css";
import "./phase02-modules.css";
import "./dashboard-refresh.css";
import "./mobile-refresh.css";
import "./mobile-home.css";

export const metadata: Metadata = {
  title: `${appConfig.name} | Tus finanzas, claras`,
  description: "Gestión personal de ingresos, gastos, metas y presupuestos.",
  icons: { icon: "/finanza-isotipo.png", apple: "/finanza-isotipo.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
