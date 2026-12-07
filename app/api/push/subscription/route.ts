import {createSupabaseServer} from '../../../../lib/supabase/server';
import {authCallbackOrigin} from '../../../../lib/auth-environment';
import {allowedPushEndpoint} from '../../../../lib/payment-reminders.mjs';
import {pushServer} from '../../../../lib/push-server';

export const dynamic='force-dynamic';
function sameOrigin(request:Request){try{return request.headers.get('origin')===authCallbackOrigin();}catch{return false;}}
async function owner(){try{const client=await createSupabaseServer();const {data,error}=await client.auth.getClaims();return !error&&typeof data?.claims?.sub==='string'?data.claims.sub:null;}catch{return null;}}
export async function POST(request:Request){
 if(!sameOrigin(request))return Response.json({error:'No autorizado'},{status:403});
 const user=await owner();if(!user)return Response.json({error:'Inicia sesión'},{status:401});
 try{
  if(Number(request.headers.get('content-length')||0)>8192)return Response.json({error:'Datos inválidos'},{status:400});
  const body=await request.json();const endpoint=body?.endpoint, p256dh=body?.keys?.p256dh,auth=body?.keys?.auth;
  if(typeof endpoint!=='string'||endpoint.length>2048||!allowedPushEndpoint(endpoint)||typeof p256dh!=='string'||!/^[A-Za-z0-9_-]{80,100}$/.test(p256dh)||typeof auth!=='string'||!/^[A-Za-z0-9_-]{20,30}$/.test(auth))return Response.json({error:'Suscripción inválida'},{status:400});
  const db=pushServer();const existing=await db.from('push_subscriptions').select('id,owner_id').eq('endpoint',endpoint).maybeSingle();
  if(existing.error)throw existing.error;
  if(existing.data&&existing.data.owner_id!==user)return Response.json({error:'Este dispositivo ya tiene avisos de otra cuenta. Desactívalos en esa cuenta primero.'},{status:409});
  const write=existing.data?await db.from('push_subscriptions').update({p256dh,auth_key:auth}).eq('id',existing.data.id).eq('owner_id',user):await db.from('push_subscriptions').insert({owner_id:user,endpoint,p256dh,auth_key:auth});
  if(write.error)throw write.error;return Response.json({ok:true});
 }catch{return Response.json({error:'No fue posible activar los avisos.'},{status:503});}
}
export async function DELETE(request:Request){
 if(!sameOrigin(request))return Response.json({error:'No autorizado'},{status:403});
 const user=await owner();if(!user)return Response.json({error:'Inicia sesión'},{status:401});
 try{const {endpoint}=await request.json();if(typeof endpoint!=='string'||!allowedPushEndpoint(endpoint))return Response.json({error:'Datos inválidos'},{status:400});const result=await pushServer().from('push_subscriptions').delete().eq('endpoint',endpoint).eq('owner_id',user);if(result.error)throw result.error;return Response.json({ok:true});}catch{return Response.json({error:'No fue posible desactivar los avisos.'},{status:503});}
}
export async function PUT(request:Request){
 if(!sameOrigin(request))return Response.json({error:'No autorizado'},{status:403});
 const user=await owner();if(!user)return Response.json({error:'Inicia sesión'},{status:401});
 try{const {endpoint}=await request.json();if(typeof endpoint!=='string'||!allowedPushEndpoint(endpoint))return Response.json({error:'Datos inválidos'},{status:400});const result=await pushServer().from('push_subscriptions').select('id,daily_reminders').eq('endpoint',endpoint).eq('owner_id',user).maybeSingle();if(result.error)throw result.error;return Response.json({active:Boolean(result.data),daily:result.data?.daily_reminders===true},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'No fue posible consultar los avisos.'},{status:503});}
}
export async function PATCH(request:Request){
 if(!sameOrigin(request))return Response.json({error:'No autorizado'},{status:403});
 const user=await owner();if(!user)return Response.json({error:'Inicia sesión'},{status:401});
 try{const {endpoint,daily}=await request.json();if(typeof endpoint!=='string'||!allowedPushEndpoint(endpoint)||typeof daily!=='boolean')return Response.json({error:'Datos inválidos'},{status:400});const result=await pushServer().from('push_subscriptions').update({daily_reminders:daily}).eq('endpoint',endpoint).eq('owner_id',user).select('id').maybeSingle();if(result.error)throw result.error;if(!result.data)return Response.json({error:'Activa primero las notificaciones en este dispositivo.'},{status:404});return Response.json({ok:true});}catch{return Response.json({error:'No fue posible actualizar los avisos diarios.'},{status:503});}
}
