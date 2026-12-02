import { appConfig } from "../../lib/config";
import { StartRedirect } from "./start-redirect";

export default function StartPage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "radial-gradient(circle at top, #12316b 0%, #0b172c 68%)",
        color: "#eef4ff",
        textAlign: "center",
        fontFamily: "Manrope, Arial, sans-serif",
      }}
    >
      <div style={{ display: "grid", justifyItems: "center", gap: "14px", maxWidth: "300px" }}>
        <img
          src="/finanza-isotipo.png"
          alt={appConfig.name}
          width={76}
          height={76}
          style={{ width: "76px", height: "76px", objectFit: "contain", display: "block" }}
        />
        <strong style={{ fontSize: "24px", letterSpacing: "0.06em" }}>{appConfig.name}</strong>
        <p style={{ margin: 0, fontSize: "14px", color: "#b8cbe8" }}>Preparando tu espacio financiero…</p>
      </div>
      <StartRedirect url={url} publicKey={key} />
    </main>
  );
}
