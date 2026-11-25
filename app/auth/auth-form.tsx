"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { login, signup, requestReset } from "./actions";

function Submit({ label }: { label: string }) { const { pending } = useFormStatus(); return <button className="auth2-submit" type="submit" disabled={pending}>{pending ? "Un momento…" : label}<span aria-hidden="true">→</span></button>; }

export default function AuthForm({ error, status }: { error?: string; status?: string }) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [visible, setVisible] = useState(false);
  const title = mode === "login" ? "Qué bueno verte de nuevo." : mode === "signup" ? "Comienza a tu manera." : "Recupera tu acceso.";
  return <div className="auth2-form-area"><span className="auth2-kicker">TU ESPACIO PERSONAL</span><h2>{title}</h2><p className="auth2-intro">{mode === "login" ? "Inicia sesión para continuar con tus finanzas." : mode === "signup" ? "Crea tu cuenta de prueba para empezar." : "Te enviaremos un enlace para crear una nueva contraseña."}</p>
    {error && <p className="auth2-message error" role="alert">No pudimos completar la solicitud. Comprueba tus datos y vuelve a intentarlo.</p>}
    {status && <p className="auth2-message" role="status">Si corresponde, revisa tu correo o inicia sesión con tu nueva contraseña.</p>}
    <form className="auth2-form" action={mode === "login" ? login : mode === "signup" ? signup : requestReset}>
      <label>Correo electrónico<input name="email" type="email" required autoComplete="email" placeholder="nombre@correo.com"/></label>
      {mode !== "reset" && <label>Contraseña<div className="auth2-password"><input name="password" type={visible ? "text" : "password"} required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="Mínimo 8 caracteres"/><button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={()=>setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</button></div></label>}
      {mode === "login" && <button className="auth2-forgot" type="button" onClick={()=>setMode("reset")}>¿Olvidaste tu contraseña?</button>}
      <Submit label={mode === "login" ? "Iniciar sesión" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}/>
    </form>
    <div className="auth2-divider"><span/> O CONTINÚA CON <span/></div><button className="auth2-google" type="button" disabled><b>G</b> Google <small>Próximamente</small></button>
    <p className="auth2-switch">{mode === "login" ? "¿Aún no tienes cuenta?" : "¿Ya tienes cuenta?"} <button type="button" onClick={()=>setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "Crear cuenta" : "Iniciar sesión"}</button></p>
  </div>;
}
