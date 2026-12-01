import { appConfig } from "../../lib/config";
import { googleAuthEnabled } from "../../lib/auth-environment";
import AuthForm from "./auth-form";
import "./auth.css";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; status?: string }> }) {
  const params = await searchParams;
  return <main className="auth2">
    <section className="auth2-story">
      <a className="auth2-logo" href="/"><img className="finanza-brand-image" src="/finanza-isotipo.png" alt="" width={48} height={48}/>{appConfig.name}</a>
      <div className="auth2-story-content"><span className="auth2-eyebrow">UN ESPACIO PARA TU TRANQUILIDAD</span><h1>Más claridad para lo que <em>viene.</em></h1><p>Organiza tu dinero, entiende tus hábitos y toma decisiones con confianza. Un paso a la vez.</p><div className="auth2-line"/><small>FINANZAS PERSONALES · A TU RITMO</small></div>
      <p className="auth2-story-foot">Tu dinero tiene una historia. Empieza a escribirla aquí.</p>
    </section>
    <section className="auth2-access"><div className="auth2-access-inner"><a className="auth2-back" href="/">← Explorar la demostración</a><AuthForm error={params.error} status={params.status} googleEnabled={googleAuthEnabled()}/><p className="auth2-footer">Entorno de desarrollo · Usa únicamente datos ficticios</p><p className="auth2-footer"><a href="/privacidad">Privacidad</a> · <a href="/terminos">Condiciones de uso</a></p></div></section>
  </main>;
}
