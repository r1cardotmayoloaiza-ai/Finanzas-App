import { login, signup, requestReset } from "./actions";
import { appConfig } from "../../lib/config";
import "./auth.css";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; status?: string }> }) {
  const params = await searchParams;
  return <main className="auth-page"><div className="auth-brand"><span>F</span>{appConfig.name}</div><section className="auth-card">
    <span className="auth-eyebrow">TU ESPACIO FINANCIERO</span><h1>Bienvenido a {appConfig.name}</h1><p>Accede a tu espacio de desarrollo para organizar tus finanzas.</p><div className="auth-note">Entorno de prueba · Usa únicamente datos ficticios</div>
    {params.error && <p role="alert">No se pudo completar la solicitud. Revisa tus datos y la configuración del entorno.</p>}
    {params.status && <p role="status">Si corresponde, revisa tu correo o inicia sesión con tu nueva contraseña.</p>}
    <form className="auth-form"><label>Correo electrónico<input name="email" type="email" required autoComplete="email" placeholder="tu@correo.com" /></label><label>Contraseña<input name="password" type="password" minLength={8} autoComplete="current-password" /></label><button className="auth-primary" formAction={login}>Iniciar sesión</button><button className="auth-secondary" formAction={signup}>Crear cuenta</button><button className="auth-link" formAction={requestReset} formNoValidate>Recuperar contraseña</button></form><a className="auth-back" href="/">← Volver a la demostración</a>
  </section><p className="auth-footer">Un paso a la vez, hacia una vida financiera más clara.</p></main>;
}
