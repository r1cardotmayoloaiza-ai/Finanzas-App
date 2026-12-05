import {createSupabaseServer} from '../../../../lib/supabase/server';
import {authCallbackOrigin} from '../../../../lib/auth-environment';
import {allowedPushEndpoint} from '../../../../lib/payment-reminders.mjs';
import {pushServer} from '../../../../lib/push-server';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 try{
  if(request.headers.get('origin')!==authCallbackOrigin())return Response.json({error:'No autorizado'},{status:403});
  if(Number(request.headers.get('content-length')||0)>8192)return Response.json({error:'Datos inválidos'},{status:400});
  const client=await createSupabaseServer();const {data,error}=await client.auth.getClaims();const user=data?.claims?.sub;if(error||typeof user!=='string')return Response.json({error:'Inicia sesión.'},{status:401});
  const {endpoint}=await request.json();if(typeof endpoint!=='string'||endpoint.length>2048||!allowedPushEndpoint(endpoint))return Response.json({error:'Dispositivo inválido.'},{status:400});
  const db=pushServer();const sub=await db.from('push_subscriptions').select('id,daily_reminders').eq('endpoint',endpoint).eq('owner_id',user).maybeSingle();if(sub.error)throw sub.error;if(!sub.data)return Response.json({active:false,daily:false,attempts:[]},{headers:{'Cache-Control':'no-store'}});
  const attempts=await db.from('daily_push_attempts').select('reminder_date,slot,status,updated_at').eq('subscription_id',sub.data.id).order('updated_at',{ascending:false}).limit(7);if(attempts.error)throw attempts.error;
  return Response.json({active:true,daily:sub.data.daily_reminders===true,attempts:attempts.data||[]},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'No pudimos consultar el diagnóstico.'},{status:503});}
}
