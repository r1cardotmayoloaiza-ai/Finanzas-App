"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { login, signup, requestReset, loginWithGoogle } from "./actions";
import { ArrowLeft, ArrowRight, Pause, Play, Sparkles } from "lucide-react";

const benefits = [
  { title: "Para todos", text: "Estudiantes, pensionados, trabajadores, contadores y emprendedores pueden organizar su dinero a su manera." },
  { title: "Registra con tu voz", text: "Habla y deja que la IA identifique tus ingresos y gastos." },
  { title: "Usa una foto", text: "Captura un comprobante y revisa los datos que la IA extrae." },
  { title: "No pierdas de vista tus pagos", text: "Consulta tus compromisos y próximas fechas en el calendario." },
  { title: "Dale vida a tus sueños y metas", text: "Organiza tus ahorros, sigue tu progreso y descubre cuánto te falta para hacerlos realidad." },
  { title: "Conoce tus finanzas", text: "Consulta tus movimientos, deudas y cuentas en un solo lugar." },
];
function Benefits() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!playing || interacting || reducedMotion) return;
    const id = window.setInterval(() => setIndex(current => (current + 1) % benefits.length), 9000);
    return () => window.clearInterval(id);
  }, [playing, interacting, reducedMotion]);
  const move = (change: number) => { setPlaying(false); setIndex(current => (current + change + benefits.length) % benefits.length); };
  return <section className="auth2-benefits" aria-label="Beneficios de FINANZA" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocus={() => setInteracting(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}>
    <div className="auth2-benefits-copy" aria-live={!playing || reducedMotion ? "polite" : "off"} aria-atomic="true"><span className="auth2-benefits-icon" aria-hidden="true"><Sparkles size={18}/></span><div><strong>{benefits[index].title}</strong><p>{benefits[index].text}</p></div></div>
    <div className="auth2-benefits-navigation"><span className="auth2-benefits-count">{String(index + 1).padStart(2, "0")} <span>/</span> 06</span><div className="auth2-benefits-controls"><button type="button" onClick={() => move(-1)} aria-label="Beneficio anterior"><ArrowLeft size={16}/></button><button type="button" onClick={() => move(1)} aria-label="Beneficio siguiente"><ArrowRight size={16}/></button>{!reducedMotion && <button type="button" onClick={() => setPlaying(value => !value)} aria-label={playing ? "Pausar beneficios" : "Reproducir beneficios"} title={playing ? "Pausar" : "Reproducir"}>{playing ? <Pause size={14}/> : <Play size={14}/>}</button>}</div></div>
  </section>;
}

function Submit({ label }: { label: string }) { const { pending } = useFormStatus(); return <button className="auth2-submit" type="submit" disabled={pending}>{pending ? "Un momento…" : label}<span aria-hidden="true">→</span></button>; }

export default function AuthForm({ error, status, googleEnabled, consentSaved = false }: { error?: string; status?: string; googleEnabled: boolean; consentSaved?: boolean }) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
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

  const title = mode === "login" ? "Tu Dinero en un solo lugar." : mode === "signup" ? "Comienza a tu manera." : "Recupera tu acceso.";
  return <div className="auth2-form-area"><span className="auth2-kicker">TU ESPACIO PERSONAL</span><h2>{title}</h2>{mode === "login" ? <Benefits/> : <p className="auth2-intro">{mode === "signup" ? "Crea tu cuenta de prueba para empezar." : "Te enviaremos un enlace para crear una nueva contraseña."}</p>}
    {error && <p className="auth2-message error" role="alert">No pudimos completar la solicitud. Comprueba tus datos y vuelve a intentarlo.</p>}
    {status && <p className="auth2-message" role="status">Si corresponde, revisa tu correo o inicia sesión con tu nueva contraseña.</p>}
    <form className="auth2-form" onSubmit={()=>{ if (mode === "signup") markConsent(); }} action={mode === "login" ? login : mode === "signup" ? signup : requestReset}>
      {mode === "signup" && <div className="auth2-names"><label>Nombre<input name="first_name" required maxLength={60} autoComplete="given-name"/></label><label>Apellido<input name="last_name" required maxLength={60} autoComplete="family-name"/></label></div>}
      <label>Correo electrónico<input name="email" type="email" required autoComplete="email" placeholder="nombre@correo.com"/></label>
      {mode !== "reset" && <label>Contraseña<div className="auth2-password"><input name="password" value={password} onChange={e=>setPassword(e.target.value)} type={visible ? "text" : "password"} required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="Mínimo 8 caracteres"/><button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={()=>setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</button></div></label>}
      {mode === "signup" && <><label>Confirmar contraseña<input name="confirm_password" type={visible?"text":"password"} value={confirmation} onChange={e=>setConfirmation(e.target.value)} required minLength={8} autoComplete="new-password" aria-invalid={confirmation.length>0&&confirmation!==password}/></label>{confirmation.length>0&&confirmation!==password&&<p className="auth2-message error" role="alert">Las contraseñas no coinciden.</p>}<details className="auth2-legal"><summary>Condiciones y privacidad de esta prueba</summary><p>Esta versión es exclusivamente de desarrollo. Usa solo datos ficticios. Los documentos legales definitivos están pendientes de aprobación antes del lanzamiento.</p></details><label className="auth2-consent"><input type="checkbox" name="test_conditions" required defaultChecked={consentAccepted}/>Acepto las condiciones de uso de esta prueba.</label><label className="auth2-consent"><input type="checkbox" name="test_privacy" required defaultChecked={consentAccepted}/>He leído el aviso de privacidad de esta prueba.</label><p className="auth2-legal-note">Los términos y la política de privacidad definitivos aún están pendientes de aprobación; estas casillas no sustituyen su aceptación.</p></>}
      {mode === "login" && <button className="auth2-forgot" type="button" onClick={()=>setMode("reset")}>¿Olvidaste tu contraseña?</button>}
      <Submit label={mode === "login" ? "Iniciar sesión" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}/>
    </form>
    <div className="auth2-divider"><span/> O CONTINÚA CON <span/></div>{googleEnabled ? <form action={loginWithGoogle} onSubmit={markConsent} className="auth2-form">{(!consentAccepted || showConsentFields) ? <><details className="auth2-legal"><summary>Condiciones y privacidad de esta prueba</summary><p>Esta versión es exclusivamente de desarrollo. Usa solo datos ficticios. Los documentos legales definitivos están pendientes de aprobación antes del lanzamiento.</p></details><label className="auth2-consent"><input type="checkbox" name="test_conditions" required defaultChecked={consentAccepted}/>Acepto las condiciones de uso de esta prueba.</label><label className="auth2-consent"><input type="checkbox" name="test_privacy" required defaultChecked={consentAccepted}/>He leído el aviso de privacidad de esta prueba.</label></> : <><input type="hidden" name="test_conditions" value="on"/><input type="hidden" name="test_privacy" value="on"/></>}<button className="auth2-google auth2-google-active" type="submit"><b>G</b> Continuar con Google</button>{consentAccepted && !showConsentFields && <p className="auth2-consent-saved">Condiciones de prueba ya aceptadas en este dispositivo. <button type="button" onClick={()=>setShowConsentFields(true)}>Revisar</button></p>}</form> : <button className="auth2-google" type="button" disabled><b>G</b> Google <small>Próximamente</small></button>}
    <p className="auth2-switch">{mode === "login" ? "¿Aún no tienes cuenta?" : "¿Ya tienes cuenta?"} <button type="button" onClick={()=>setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "Crear cuenta" : "Iniciar sesión"}</button></p>
  </div>;
}
