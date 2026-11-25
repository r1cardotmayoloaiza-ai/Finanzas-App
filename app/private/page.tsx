import { redirect } from "next/navigation";
import { createSupabaseServer } from "../../lib/supabase/server";
import { logout } from "../auth/actions";
import { FinancialDashboard } from "./financial-dashboard";
import { AdvancedOperations } from "./advanced-operations";

export const dynamic = "force-dynamic";

export default async function PrivatePage() {
  let authorized = false;
  try { const supabase = await createSupabaseServer(); const { data, error } = await supabase.auth.getClaims(); authorized = !error && Boolean(data?.claims?.sub); } catch { /* Fail closed if configuration or verification fails. */ }
  if (!authorized) redirect("/auth?error=acceso");
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return <main style={{ maxWidth: 760, margin: "50px auto", padding: 24 }}><h1>Mis finanzas</h1><p>Entorno de desarrollo: utiliza únicamente datos de prueba.</p><form action={logout}><button type="submit">Cerrar sesión</button></form><FinancialDashboard url={url} publicKey={key}/><AdvancedOperations url={url} publicKey={key}/></main>;
}
