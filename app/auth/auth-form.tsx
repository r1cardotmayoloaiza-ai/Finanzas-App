"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { login, signup, requestReset, loginWithGoogle } from "./actions";
function Submit({ label }: { label: string }) { const { pending } = useFormStatus(); return <button className="auth2-submit" type="submit" disabled={pending}>{pending ? "Un momento…" : label}<span aria-hidden="true">→</span></button>; }

export default function AuthForm({ error, status, googleEnabled, consentSaved = false, initialMode = "login" }: { error?: string; status?: string; googleEnabled: boolean; consentSaved?: boolean; initialMode?: "login" | "signup" }) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">(initialMode);
  const [visible, setVisible] = useState(false);
  const [confirmation,setConfirmation]=useState(""); const [password,setPassword]=useState("");
  const [consentAccepted, setConsentAccepted] = useState(consentSaved);
  const [showConsentFields, setShowConsentFields] = useState(!consentSaved);

  useEffect(() => {
    try {
      if (consentSaved) {
        localStorage.setItem("finanza:consent_accepted", "1");
      } else if (localStorage.getItem("finanza:consent_accepted") === "1") {
        setConsentAccepted(true);
        setShowConsentFields(false);
      }
    } catch { /* Storage may be restricted. */ }
  }, [consentSaved]);

  const markConsent = () => {
    try { localStorage.setItem("finanza:consent_accepted", "1"); } catch {}
    setConsentAccepted(true);
    setShowConsentFields(false);
  };

  const title = mode === "login" ? "Qué bueno verte de nuevo." : mode === "signup" ? "Comienza a tu manera." : "Recupera tu acceso.";
  return <div className="auth2-form-area"><span className="auth2-kicker">TU ESPACIO PERSONAL</span><h2>{title}</h2><p className="auth2-intro">{mode === "login" ? "Inicia sesión para continuar con tus finanzas." : mode === "signup" ? "Crea tu cuenta de prueba para empezar." : "Te enviaremos un enlace para crear una nueva contraseña."}</p>
    {error && <div className="auth2-message error" role="alert">{error === 'credenciales' ? 'No pudimos iniciar sesión. Revisa tu correo y contraseña e inténtalo de nuevo.' : 'No pudimos completar la solicitud. Comprueba tus datos y vuelve a intentarlo.'}{mode === 'login' && (error === 'credenciales' || error === 'acceso') && <div className="auth2-error-signup">¿Aún no tienes una cuenta? <a href="/auth?mode=signup">Crear cuenta</a></div>}</div>}
    {status && <p className="auth2-message" role="status">Si corresponde, revisa tu correo o inicia sesión con tu nueva contraseña.</p>}
    <form className="auth2-form" onSubmit={()=>{ if (mode === "signup") markConsent(); }} action={mode === "login" ? login : mode === "signup" ? signup : requestReset}>
      {mode === "signup" && <div className="auth2-names"><label>Nombre<input name="first_name" required maxLength={60} autoComplete="given-name"/></label><label>Apellido<input name="last_name" required maxLength={60} autoComplete="family-name"/></label></div>}
      <label>Correo electrónico<input name="email" type="email" required autoComplete="email" placeholder="nombre@correo.com"/></label>
      {mode !== "reset" && <label>Contraseña<div className="auth2-password"><input name="password" value={password} onChange={e=>setPassword(e.target.value)} type={visible ? "text" : "password"} required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="Mínimo 8 caracteres"/><button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={()=>setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</button></div></label>}
      {mode === "signup" && <><label>Confirmar contraseña<input name="confirm_password" type={visible?"text":"password"} value={confirmation} onChange={e=>setConfirmation(e.target.value)} required minLength={8} autoComplete="new-password" aria-invalid={confirmation.length>0&&confirmation!==password}/></label>{confirmation.length>0&&confirmation!==password&&<p className="auth2-message error" role="alert">Las contraseñas no coinciden.</p>}<details className="auth2-legal"><summary>Condiciones y privacidad de esta prueba</summary><p>Esta versión es exclusivamente de desarrollo. Usa solo datos ficticios. Los documentos legales definitivos están pendientes de aprobación antes del lanzamiento.</p></details><label className="auth2-consent"><input type="checkbox" name="test_conditions" required defaultChecked={consentAccepted}/>Acepto las condiciones de uso de esta prueba.</label><label className="auth2-consent"><input type="checkbox" name="test_privacy" required defaultChecked={consentAccepted}/>He leído el aviso de privacidad de esta prueba.</label><p className="auth2-legal-note">Los términos y la política de privacidad definitivos aún están pendientes de aprobación; estas casillas no sustituyen su aceptación.</p></>}
      {mode === "login" && <button className="auth2-forgot" type="button" onClick={()=>setMode("reset")}>¿Olvidaste tu contraseña?</button>}
      <Submit label={mode === "login" ? "Iniciar sesión" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}/>
    </form>
    <div className="auth2-divider"><span/> O CONTINÚA CON <span/></div>{googleEnabled ? <form action={loginWithGoogle} onSubmit={markConsent} className="auth2-form">{(!consentAccepted || showConsentFields) ? <><details className="auth2-legal"><summary>Condiciones y privacidad de esta prueba</summary><p>Esta versión es exclusivamente de desarrollo. Usa solo datos ficticios. Los documentos legales definitivos están pendientes de aprobación antes del lanzamiento.</p></details><label className="auth2-consent"><input type="checkbox" name="test_conditions" required defaultChecked={consentAccepted}/>Acepto las condiciones de uso de esta prueba.</label><label className="auth2-consent"><input type="checkbox" name="test_privacy" required defaultChecked={consentAccepted}/>He leído el aviso de privacidad de esta prueba.</label></> : <><input type="hidden" name="test_conditions" value="on"/><input type="hidden" name="test_privacy" value="on"/></>}<button className="auth2-google auth2-google-active" type="submit"><img src="https://developers.google.com/static/identity/images/g-logo.png" alt="" width="20" height="20"/> Continuar con Google</button>{consentAccepted && !showConsentFields && <p className="auth2-consent-saved">Condiciones de prueba ya aceptadas en este dispositivo. <button type="button" onClick={()=>setShowConsentFields(true)}>Revisar</button></p>}</form> : <button className="auth2-google" type="button" disabled><img src="https://developers.google.com/static/identity/images/g-logo.png" alt="" width="20" height="20"/> Google <small>Próximamente</small></button>}
    <p className="auth2-switch">{mode === "login" ? "¿Aún no tienes cuenta?" : "¿Ya tienes cuenta?"} <button type="button" onClick={()=>setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "Crear cuenta" : "Iniciar sesión"}</button></p>
  </div>;
}
