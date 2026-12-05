"use client";
import {useEffect,useState} from 'react';
import {createBrowserClient} from '@supabase/ssr';
import {Bell,Smartphone} from 'lucide-react';

type Status={installed_last_opened_at:string|null;push_devices:number;daily_devices:number};
export function DeviceStatus({userId,url,publicKey}:{userId:string;url:string;publicKey:string}){
 const [status,setStatus]=useState<Status|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{let alive=true;const client=createBrowserClient(url,publicKey);setStatus(null);setError(false);const load=async()=>{if(document.visibilityState!=='visible')return;const result=await client.schema('finanza_core').rpc('admin_device_status',{p_user:userId});if(!alive)return;if(result.error||!result.data){setError(true);return}setStatus(result.data as Status);setError(false)};void load();const timer=window.setInterval(()=>void load(),30000);return()=>{alive=false;window.clearInterval(timer)}},[userId,url,publicKey]);
 const date=status?.installed_last_opened_at?new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'}).format(new Date(status.installed_last_opened_at)):null;
 return <section className="fin-admin-devices" aria-label="Instalación y notificaciones"><div className="fin-admin-devices-head"><h3>Instalación y notificaciones</h3><p>Información disponible de esta cuenta.</p></div>{error?<p>No se pudo consultar esta información.</p>:!status?<p>Cargando información…</p>:<><div className="fin-admin-device-grid"><div><Smartphone size={19}/><span><small>Aplicación instalada</small><strong>{date?'Uso detectado':'Sin confirmar'}</strong><em>{date?`Última apertura detectada: ${date}`:'Aún no se ha detectado una apertura instalada.'}</em></span></div><div><Bell size={19}/><span><small>Notificaciones</small><strong>{status.push_devices>0?`${status.push_devices} ${status.push_devices===1?'dispositivo registrado':'dispositivos registrados'}`:'Sin dispositivos registrados'}</strong><em>{status.daily_devices>0?`${status.daily_devices} con recordatorios diarios activados`:'Sin recordatorios diarios registrados'}</em></span></div></div><p>La instalación se confirma cuando la persona abre FINANZA como aplicación. Un dispositivo registrado puede dejar de recibir avisos si cambian sus permisos o conexión.</p></>}</section>;
}
