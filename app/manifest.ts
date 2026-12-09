import type { MetadataRoute } from "next";
import { appConfig } from "../lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${appConfig.name} | Tus finanzas, claras`,
    short_name: appConfig.name,
    description: "Gestión personal y empresarial de ingresos, gastos, metas y presupuestos.",
    start_url: "/start",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b172c",
    theme_color: "#0b172c",
    icons: [
      {
        src: "/icon-192.png?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
