import { redirect } from "next/navigation";
import { createSupabaseServer } from "../../lib/supabase/server";
import { logout } from "../auth/actions";
import { FinancialDashboard } from "./financial-dashboard";
import { AdvancedOperations } from "./advanced-operations";
import { SubscriptionExpired, type SubscriptionStatus } from './subscription';
import { PrivateShell } from "./private-shell";
import { ActivityTracker } from "./activity-tracker";
import { authEnvironment } from "../../lib/auth-environment";
import { ContactIntro } from './contact-intro';

export const dynamic = "force-dynamic";

export default async function PrivatePage() {
  let authorized = false;
  let displayName = '';
  let avatarUrl = '';
  let fullName = '';
  let email = '';
  let userId = '';
  let isAdmin = false;
  let needsContact = false;
  let contactUnavailable = false;
  let subscription: SubscriptionStatus | null = null;
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.getClaims();
    authorized = !error && Boolean(data?.claims?.sub);
    if (authorized) {
      userId = String(data!.claims!.sub);
      const adminResult = await supabase.schema('finanza_core').rpc('is_subscription_admin');
      isAdmin = !adminResult.error && adminResult.data === true;
      const subscriptionResult = await supabase.schema('finanza_core').rpc('my_subscription');
      if (!subscriptionResult.error && subscriptionResult.data && ['trial','active','pending','expired','free'].includes(subscriptionResult.data.status)) subscription = subscriptionResult.data as SubscriptionStatus;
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
      const appMetadata = data?.claims?.app_metadata as {provider?:string;providers?:string[]} | undefined;
      if (appMetadata?.provider === 'google' || appMetadata?.providers?.includes('google')) {
        const [preferences, contact] = await Promise.all([
          supabase.schema('finanza_core').from('onboarding_preferences').select('completed').eq('user_id',userId).maybeSingle(),
          supabase.schema('finanza_core').rpc('my_contact_details'),
        ]);
        if (!contact.error && contact.data?.name) { fullName = String(contact.data.name); displayName = fullName.split(/\s+/)[0].slice(0,40); }
        if (!preferences.error && !preferences.data?.completed) {
          if (contact.error) contactUnavailable = true;
          else needsContact = !contact.data;
        }
      }
    }
  } catch { /* Fail closed if configuration or verification fails. */ }
  if (!authorized) redirect("/auth?error=acceso");
  if (contactUnavailable) return <main style={{maxWidth:560,margin:'10vh auto',padding:24}}><h1>No pudimos cargar tus datos</h1><p>Inténtalo más tarde o comunícate con soporte.</p><a href="https://wa.me/573117659435" target="_blank" rel="noopener noreferrer">Contactar por WhatsApp</a><form action={logout}><button type="submit">Usar otra cuenta</button></form></main>;
  if (needsContact) return <ContactIntro name={fullName} email={email} url={process.env.NEXT_PUBLIC_SUPABASE_URL!} publicKey={(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!} logout={logout}/>;
  if (!subscription) return <main style={{maxWidth:560,margin:'10vh auto',padding:24}}><h1>No pudimos consultar tu suscripción</h1><p>Inténtalo más tarde o comunícate con soporte.</p><a href="https://wa.me/573117659435" target="_blank" rel="noopener noreferrer">Contactar por WhatsApp</a><form action={logout}><button type="submit">Cerrar sesión</button></form></main>;
  if (subscription.status === 'expired') return <><ActivityTracker userId={userId} url={process.env.NEXT_PUBLIC_SUPABASE_URL!} publicKey={(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!}/><SubscriptionExpired subscription={subscription} logout={logout} url={process.env.NEXT_PUBLIC_SUPABASE_URL!} publicKey={(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!}/></>;
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return <><ActivityTracker userId={userId} url={url} publicKey={key}/><PrivateShell isAdmin={isAdmin} subscription={subscription} userId={userId} production={authEnvironment().production} url={url} publicKey={key} logout={logout} displayName={displayName} fullName={fullName} email={email} avatarUrl={avatarUrl} dashboard={<FinancialDashboard url={url} publicKey={key}/>} operations={<AdvancedOperations url={url} publicKey={key}/>}/></>;
}
