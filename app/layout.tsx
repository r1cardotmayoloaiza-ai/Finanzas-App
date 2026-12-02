import type { Metadata, Viewport } from "next";
import { appConfig } from "../lib/config";
import { PwaRegister } from "./pwa-register";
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
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: appConfig.name,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b172c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}<PwaRegister /></body></html>;
}
