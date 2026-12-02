import { redirect } from "next/navigation";
import { createSupabaseServer } from "../../lib/supabase/server";
import { logout } from "../auth/actions";
import { FinancialDashboard } from "./financial-dashboard";
import { AdvancedOperations } from "./advanced-operations";
import { PrivateShell } from "./private-shell";
import { authEnvironment } from "../../lib/auth-environment";

export const dynamic = "force-dynamic";

export default async function PrivatePage() {
  let authorized = false;
  try { const supabase = await createSupabaseServer(); const { data, error } = await supabase.auth.getClaims(); authorized = !error && Boolean(data?.claims?.sub); } catch { /* Fail closed if configuration or verification fails. */ }
  if (!authorized) redirect("/auth?error=acceso");
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return <PrivateShell production={authEnvironment().production} url={url} publicKey={key} logout={logout} dashboard={<FinancialDashboard url={url} publicKey={key}/>} operations={<AdvancedOperations url={url} publicKey={key}/>}/>;
}
