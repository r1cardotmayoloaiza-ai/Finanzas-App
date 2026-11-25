import { login, signup, requestReset } from "./actions";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; status?: string }> }) {
  const params = await searchParams;
  return <main style={{ maxWidth: 420, margin: "80px auto", padding: 24 }}>
    <h1>Acceso a FINANZA</h1><p>Entorno de desarrollo</p>
    {params.error && <p role="alert">No se pudo completar la solicitud. Revisa tus datos y la configuración del entorno.</p>}
    {params.status && <p role="status">Si corresponde, revisa tu correo o inicia sesión con tu nueva contraseña.</p>}
    <form style={{ display: "grid", gap: 14 }}><label>Correo <input name="email" type="email" required autoComplete="email" /></label><label>Contraseña <input name="password" type="password" minLength={8} autoComplete="current-password" /></label><button formAction={login}>Iniciar sesión</button><button formAction={signup}>Crear cuenta</button><button formAction={requestReset}>Recuperar contraseña</button></form>
  </main>;
}
