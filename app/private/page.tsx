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
  let displayName = '';
  let avatarUrl = '';
  let fullName = '';
  let email = '';
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.getClaims();
    authorized = !error && Boolean(data?.claims?.sub);
    if (authorized) {
      if (typeof data?.claims?.email === 'string') email = data.claims.email;
      const metadata = data?.claims?.user_metadata as Record<string, unknown> | undefined;
      const full = metadata?.full_name || metadata?.name || metadata?.given_name;
      if (typeof full === 'string') fullName = full.trim().slice(0, 120);
      const rawName = metadata?.given_name || metadata?.full_name || metadata?.name;
      if (typeof rawName === 'string') displayName = rawName.trim().split(/\s+/)[0].slice(0, 40);
      const rawAvatar = metadata?.avatar_url || metadata?.picture;
      if (typeof rawAvatar === 'string') {
        try { const image = new URL(rawAvatar); if (image.protocol === 'https:' && (image.hostname === 'googleusercontent.com' || image.hostname.endsWith('.googleusercontent.com'))) avatarUrl = image.toString(); } catch { /* Use initials when the provider has no valid photo. */ }
      }
    }
  } catch { /* Fail closed if configuration or verification fails. */ }
  if (!authorized) redirect("/auth?error=acceso");
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return <PrivateShell production={authEnvironment().production} url={url} publicKey={key} logout={logout} displayName={displayName} fullName={fullName} email={email} avatarUrl={avatarUrl} dashboard={<FinancialDashboard url={url} publicKey={key}/>} operations={<AdvancedOperations url={url} publicKey={key}/>}/>;
}
