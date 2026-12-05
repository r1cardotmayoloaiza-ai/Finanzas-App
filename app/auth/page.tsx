import { cookies } from "next/headers";
import { Check } from "lucide-react";
import { redirect } from "next/navigation";
import { appConfig } from "../../lib/config";
import { googleAuthEnabled } from "../../lib/auth-environment";
import { createSupabaseServer } from "../../lib/supabase/server";
import AuthForm from "./auth-form";
import "./auth.css";

export const dynamic = "force-dynamic";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; status?: string }> }) {
  let signedIn = false;
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.getClaims();
    signedIn = !error && Boolean(data?.claims?.sub);
  } catch { /* Stay on /auth if session or env check fails. */ }
  if (signedIn) redirect("/private");

  const params = await searchParams;
  const cookieStore = await cookies();
  const consentSaved = cookieStore.get("finanza_consent")?.value === "1";

  return <main className="auth2">
    <section className="auth2-story">
      <a className="auth2-logo" href="/"><img className="finanza-brand-image" src="/finanza-isotipo.png" alt="" width={48} height={48}/>{appConfig.name}</a>
      <div className="auth2-story-content"><span className="auth2-eyebrow">UN ESPACIO PARA TU TRANQUILIDAD</span><h1>Tu Dinero <em>en un solo lugar.</em></h1><ul className="auth2-story-benefits">
        <li><span className="auth2-story-check"><Check size={15} strokeWidth={3} aria-hidden="true"/></span><span><strong>Para todos:</strong> estudiantes, pensionados, trabajadores, contadores y emprendedores pueden organizar su dinero a su manera.</span></li>
        <li><span className="auth2-story-check"><Check size={15} strokeWidth={3} aria-hidden="true"/></span><span><strong>Registra con tu voz:</strong> habla y deja que la IA identifique tus ingresos y gastos.</span></li>
        <li><span className="auth2-story-check"><Check size={15} strokeWidth={3} aria-hidden="true"/></span><span><strong>Usa una foto:</strong> captura un comprobante y revisa los datos que la IA extrae.</span></li>
        <li><span className="auth2-story-check"><Check size={15} strokeWidth={3} aria-hidden="true"/></span><span><strong>No pierdas de vista tus pagos:</strong> consulta tus compromisos y próximas fechas en el calendario.</span></li>
        <li><span className="auth2-story-check"><Check size={15} strokeWidth={3} aria-hidden="true"/></span><span><strong>Dale vida a tus sueños y metas:</strong> organiza tus ahorros, sigue tu progreso y descubre cuánto te falta para hacerlos realidad.</span></li>
        <li><span className="auth2-story-check"><Check size={15} strokeWidth={3} aria-hidden="true"/></span><span><strong>Conoce tus finanzas:</strong> consulta tus movimientos, deudas y cuentas en un solo lugar.</span></li>
      </ul></div>
      <p className="auth2-story-foot">Tu dinero tiene una historia. Empieza a escribirla aquí.</p>
    </section>
    <section className="auth2-access"><div className="auth2-access-inner"><a className="auth2-back" href="/">← Explorar la demostración</a><AuthForm error={params.error} status={params.status} googleEnabled={googleAuthEnabled()} consentSaved={consentSaved}/><p className="auth2-footer">Entorno de desarrollo · Usa únicamente datos ficticios</p><p className="auth2-footer"><a href="/privacidad">Privacidad</a> · <a href="/terminos">Condiciones de uso</a></p></div></section>
  </main>;
}
