'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {createBrowserClient} from '@supabase/ssr';
import {ArrowRight,Mail,Phone,UserRound} from 'lucide-react';
import './contact-intro.css';

export function ContactIntro({name,email,url,publicKey,logout}:{name:string;email:string;url:string;publicKey:string;logout:()=>Promise<void>}){
 const [fullName,setFullName]=useState(name),[phone,setPhone]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const router=useRouter();
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;
  const clean=phone.trim().replace(/[ ()-]/g,'');
  if(fullName.trim().length<2||!/^\+?[0-9]{7,15}$/.test(clean)){setError('Revisa tu nombre y escribe un teléfono válido con entre 7 y 15 dígitos.');return}
  setBusy(true);setError('');
  try{const result=await createBrowserClient(url,publicKey).schema('finanza_core').rpc('save_my_contact_details',{p_name:fullName.trim(),p_phone:clean});if(result.error)throw result.error;router.refresh()}catch{setError('No pudimos guardar tus datos. Revisa la conexión e inténtalo de nuevo.');setBusy(false)}
 }
 return <main className="fin-contact-intro"><section className="fin-contact-card" aria-labelledby="contact-title">
  <div className="fin-contact-brand"><img src="/finanza-isotipo.png" width="42" height="42" alt=""/><strong>FINANZA</strong></div>
  <span className="fin-contact-kicker">BIENVENIDO A FINANZA</span><h1 id="contact-title">Empecemos por conocerte</h1><p>Confirma tu nombre y agrega un teléfono de contacto. Después continuaremos con tu perfil financiero.</p>
  <form onSubmit={submit} className="fin-contact-form">
   <label><span><UserRound size={17}/> Nombre completo</span><input name="name" autoComplete="name" minLength={2} maxLength={120} value={fullName} onChange={e=>setFullName(e.target.value)} required/></label>
   <label><span><Mail size={17}/> Correo de Google</span><input type="email" value={email} readOnly aria-describedby="contact-email-note"/><small id="contact-email-note">Este es el correo de tu cuenta de Google.</small></label>
   <label><span><Phone size={17}/> Teléfono de contacto</span><input type="tel" name="phone" autoComplete="tel" inputMode="tel" maxLength={24} placeholder="Ej. 300 123 4567" value={phone} onChange={e=>setPhone(e.target.value)} required/><small>Lo usaremos como dato de contacto. No se verifica por mensaje.</small></label>
   {error&&<p role="alert" className="fin-contact-error">{error}</p>}
   <button type="submit" disabled={busy}>{busy?'Guardando…':'Continuar'} <ArrowRight size={18}/></button>
  </form><form action={logout}><button type="submit" className="fin-contact-logout">Usar otra cuenta</button></form>
 </section></main>;
}
