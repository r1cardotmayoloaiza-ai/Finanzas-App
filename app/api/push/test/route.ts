import * as webpush from 'web-push';
import {createSupabaseServer} from '../../../../lib/supabase/server';
import {authCallbackOrigin} from '../../../../lib/auth-environment';
import {allowedPushEndpoint} from '../../../../lib/payment-reminders.mjs';
import {pushServer} from '../../../../lib/push-server';

export const dynamic='force-dynamic';
export async function POST(request:Request){
 try{if(request.headers.get('origin')!==authCallbackOrigin())return Response.json({error:'No autorizado'},{status:403});}catch{return Response.json({error:'Servicio no configurado'},{status:503});}
 try{
  if(Number(request.headers.get('content-length')||0)>8192)return Response.json({error:'Datos inválidos'},{status:400});
  const client=await createSupabaseServer();const {data,error}=await client.auth.getClaims();const user=data?.claims?.sub;if(error||typeof user!=='string')return Response.json({error:'Inicia sesión.'},{status:401});
  const {endpoint}=await request.json();if(typeof endpoint!=='string'||endpoint.length>2048||!allowedPushEndpoint(endpoint))return Response.json({error:'Dispositivo inválido.'},{status:400});
  const db=pushServer();const result=await db.from('push_subscriptions').select('id,endpoint,p256dh,auth_key').eq('endpoint',endpoint).eq('owner_id',user).maybeSingle();if(result.error)throw result.error;if(!result.data)return Response.json({error:'Este dispositivo no tiene avisos activos.'},{status:404});
  const pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,priv=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT;if(!pub||!priv||!subject)throw new Error('Configuración incompleta');
  webpush.setVapidDetails(subject,pub,priv);await webpush.sendNotification({endpoint:result.data.endpoint,keys:{p256dh:result.data.p256dh,auth:result.data.auth_key}},JSON.stringify({title:'FINANZA',body:'¡Listo! Las notificaciones funcionan en este dispositivo.'}),{TTL:300,urgency:'high'});
  return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
 }catch(error){const code=(error as {statusCode?:number})?.statusCode;if(code===404||code===410)return Response.json({error:'La suscripción venció. Desactiva y vuelve a activar los recordatorios.'},{status:410});console.error('Push test failed',code||'configuration or database error');return Response.json({error:'No pudimos enviar la prueba. Revisa la configuración del servidor e inténtalo de nuevo.'},{status:503});}
}
