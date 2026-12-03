"use client";
import {useEffect,useState} from 'react';
import {Bell} from 'lucide-react';

function publicKeyBytes(value:string){const decoded=atob((value+'='.repeat((4-value.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(decoded,c=>c.charCodeAt(0));}
export function PushSettings(){
 const [available,setAvailable]=useState(false),[active,setActive]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{let alive=true;async function check(){if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))return;try{const [response,registration]=await Promise.all([fetch('/api/push/config',{cache:'no-store'}),navigator.serviceWorker.ready]);const config=await response.json();if(!alive)return;setAvailable(Boolean(config.publicKey));const subscription=await registration.pushManager.getSubscription();if(subscription&&config.publicKey){const status=await fetch('/api/push/subscription',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});if(!status.ok)throw new Error('status');const body=await status.json();if(alive)setActive(body.active===true);}}catch{if(alive)setAvailable(false);}}void check();return()=>{alive=false;};},[]);
 async function change(){
  if(busy)return;setBusy(true);setMessage('');
  try{
   if(!active&&Notification.permission==='denied')throw new Error('Activa las notificaciones de FINANZA en los ajustes del dispositivo.');
   if(!active&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw new Error('El dispositivo no autorizó las notificaciones.');
   const registration=await navigator.serviceWorker.ready;let subscription=await registration.pushManager.getSubscription();
   if(active&&subscription){const result=await fetch('/api/push/subscription',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});if(!result.ok)throw new Error('No fue posible desactivar los avisos.');await subscription.unsubscribe();setActive(false);setMessage('Avisos desactivados en este dispositivo.');return;}
   const config=await (await fetch('/api/push/config',{cache:'no-store'})).json();if(!config.publicKey)throw new Error('Los avisos aún no están configurados.');
   let created=false;if(!subscription){subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKeyBytes(config.publicKey)});created=true;}
   const result=await fetch('/api/push/subscription',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(subscription.toJSON())});
   if(!result.ok){if(created)await subscription.unsubscribe();const body=await result.json();throw new Error(body.error||'No fue posible activar los avisos.');}
   setActive(true);setMessage('Avisos activados en este dispositivo.');
  }catch(error){setMessage(error instanceof Error?error.message:'No fue posible configurar los avisos.');}finally{setBusy(false);}
 }
 return <section className="fin-panel fin-push-settings"><span className="fin-eyebrow">RECORDATORIOS</span><h2>Avisos de pagos</h2><p>Recibe recordatorios 5, 2 y 1 día antes, el día del vencimiento y al día siguiente si sigue pendiente.</p>{available?<button type="button" className="fin-lock-btn-secondary" disabled={busy} onClick={()=>void change()}><Bell size={18}/> {busy?'Configurando…':active?'Desactivar avisos en este dispositivo':'Activar avisos en este dispositivo'}</button>:<p>Los avisos aún no están disponibles en este dispositivo o entorno. En iPhone, agrega FINANZA a la pantalla de inicio.</p>}{message&&<p role="status">{message}</p>}</section>;
}
