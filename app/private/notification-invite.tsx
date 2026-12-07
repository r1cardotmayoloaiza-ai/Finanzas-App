"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {BellRing,CalendarClock,CheckCircle2,X} from 'lucide-react';

type Reason='activate'|'blocked'|'failed'|'success';
const snoozeMs=7*24*60*60*1000;
function keyBytes(value:string){const decoded=atob((value+'='.repeat((4-value.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(decoded,c=>c.charCodeAt(0));}
function deferKey(userId:string){return `finanza:push-invite-next:${userId}`}
function deferred(userId:string){try{const next=Number(localStorage.getItem(deferKey(userId))||0);return Number.isFinite(next)&&Date.now()<next}catch{return false}}
function defer(userId:string){try{localStorage.setItem(deferKey(userId),String(Date.now()+snoozeMs))}catch{}}

export function NotificationInvite({ready,userId,onSettings}:{ready:boolean;userId:string;onSettings:()=>void}){
 const [reason,setReason]=useState<Reason|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),inFlight=useRef(false),dismissed=useRef(false),prompted=useRef(false),lastChecked=useRef(0);
 const close=useCallback(()=>{defer(userId);dismissed.current=true;setReason(null);setMessage('')},[userId]);
 useEffect(()=>{if(!ready){setReason(null);return}if(reason&&!dialog.current?.open)dialog.current?.showModal();else if(!reason&&dialog.current?.open)dialog.current.close()},[ready,reason]);
 useEffect(()=>{if(!ready||!userId)return;let live=true;
  const check=async()=>{
   if(!live||inFlight.current||dismissed.current||prompted.current||document.visibilityState!=='visible'||deferred(userId)||Date.now()-lastChecked.current<300000)return;
   if(document.querySelector('.fin-sub-overlay, dialog[open], [role="dialog"][aria-modal="true"]'))return;
   if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return;
   inFlight.current=true;lastChecked.current=Date.now();
   try{
    const response=await fetch('/api/push/config',{cache:'no-store'});if(!response.ok)return;const config=await response.json();if(!config.publicKey)return;
    const registration=await navigator.serviceWorker.ready;const subscription=await registration.pushManager.getSubscription();
    if(!live)return;
    let next:Reason|null=null;
    if(Notification.permission==='denied')next='blocked';
    else if(Notification.permission!=='granted'||!subscription)next='activate';
    else{
     const status=await fetch('/api/push/subscription',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});if(!status.ok)return;
     const body=await status.json();if(!body.active||!body.daily)next='activate';
     else{
      const response=await fetch('/api/push/diagnostic',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});
      if(response.ok){const data=await response.json();const last=data.attempts?.[0];if(last?.status==='failed'&&Date.now()-new Date(last.updated_at).getTime()<48*60*60*1000)next='failed'}
     }
    }
    if(live&&next&&!dismissed.current&&!deferred(userId)&&!document.querySelector('.fin-sub-overlay, dialog[open], [role="dialog"][aria-modal="true"]')){prompted.current=true;setReason(next)}
   }catch{/* La red puede fallar: no concluir que la persona desactivó los avisos. */}finally{inFlight.current=false}
  };
  const first=window.setTimeout(()=>void check(),1500);const timer=window.setInterval(()=>void check(),15000);
  let mutationTimer:number|undefined;const observer=new MutationObserver(()=>{if(mutationTimer)window.clearTimeout(mutationTimer);mutationTimer=window.setTimeout(()=>void check(),150)});observer.observe(document.body,{childList:true,subtree:true});
  const visible=()=>{if(document.visibilityState==='visible')void check()};const changed=(event:Event)=>{if((event as CustomEvent).detail==='disabled'){defer(userId);dismissed.current=true}};document.addEventListener('visibilitychange',visible);window.addEventListener('finanza:push-settings-changed',changed);
  return()=>{live=false;window.clearTimeout(first);window.clearInterval(timer);if(mutationTimer)window.clearTimeout(mutationTimer);observer.disconnect();document.removeEventListener('visibilitychange',visible);window.removeEventListener('finanza:push-settings-changed',changed)}
 },[ready,userId]);
 async function activate(){
  if(busy)return;setMessage('');
  if(Notification.permission==='denied'){setMessage('En los ajustes de tu teléfono o navegador, permite las notificaciones de FINANZA y vuelve a intentarlo.');return}
  try{
   // El navegador exige pedir el permiso como consecuencia directa de un clic.
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission!=='granted'){setMessage('No se activaron los avisos. Puedes habilitarlos después desde Configuración.');return}
   setBusy(true);
   const registration=await navigator.serviceWorker.ready;const response=await fetch('/api/push/config',{cache:'no-store'});const config=await response.json();if(!response.ok||!config.publicKey)throw new Error('Los recordatorios no están disponibles ahora. Inténtalo más tarde.');
   let subscription=await registration.pushManager.getSubscription();let created=false;
   if(!subscription){subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(config.publicKey)});created=true}
   const saved=await fetch('/api/push/subscription',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(subscription.toJSON())});
   if(!saved.ok){if(created)await subscription.unsubscribe();const result=await saved.json().catch(()=>({}));throw new Error(result.error||'No pudimos registrar este dispositivo.')}
   const daily=await fetch('/api/push/subscription',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint,daily:true})});
   if(!daily.ok)throw new Error('No pudimos activar los recordatorios diarios. Inténtalo nuevamente desde Configuración.');
   setReason('success');dismissed.current=true;window.dispatchEvent(new Event('finanza:push-settings-changed'));
  }catch(error){setMessage(error instanceof Error?error.message:'No pudimos activar los recordatorios. Inténtalo de nuevo.')}finally{setBusy(false)}
 }
 return <dialog ref={dialog} className="fin-push-invite" aria-labelledby="fin-push-invite-title" onCancel={event=>{event.preventDefault();if(!busy)close()}} onClose={()=>{if(reason&&!busy)close()}}>
  {reason&&<div className="fin-push-invite-content"><button type="button" className="fin-push-invite-close" onClick={close} aria-label="Cerrar" disabled={busy}><X size={20}/></button><span className="fin-push-invite-icon"><BellRing size={25}/></span><span className="fin-eyebrow">TUS RECORDATORIOS</span><h2 id="fin-push-invite-title">{reason==='success'?'¡Recordatorios activados!':reason==='failed'?'Revisemos tus avisos':reason==='blocked'?'Activa los avisos en tu teléfono':'Que tus planes no se te escapen'}</h2><p>{reason==='success'?'Tu dispositivo quedó registrado para recibir avisos de pagos y recordatorios diarios.':reason==='failed'?'Detectamos un inconveniente al enviar un recordatorio. Abre Configuración para revisar los avisos de este dispositivo.':reason==='blocked'?'Los avisos de FINANZA están bloqueados en este dispositivo. Puedes permitirlos desde los ajustes de tu teléfono o navegador.':'Activa las notificaciones para recordar tus pagos y registrar tus movimientos durante el día.'}</p><div className="fin-push-invite-points"><span><CalendarClock size={18}/> Fechas de pago y compromisos</span><span><CheckCircle2 size={18}/> Recordatorios para tus movimientos</span></div>{message&&<p className="fin-push-invite-message" role="status">{message}</p>}{reason==='activate'?<button type="button" className="fin-primary fin-push-invite-action" disabled={busy} onClick={()=>void activate()}>{busy?'Activando…':'Activar recordatorios'}</button>:reason==='success'?<button type="button" className="fin-primary fin-push-invite-action" onClick={close}>Continuar</button>:<button type="button" className="fin-primary fin-push-invite-action" onClick={()=>{close();onSettings()}}>Ir a configuración</button>}{reason!=='success'&&<button type="button" className="fin-push-invite-later" disabled={busy} onClick={close}>Ahora no</button>}<small>Puedes cambiarlo en Configuración. La entrega depende del dispositivo y de la conexión.</small></div>}
 </dialog>;
}
