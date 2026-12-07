import {timingSafeEqual} from 'node:crypto';
import * as webpush from 'web-push';
import {pushServer} from '../../../../lib/push-server';
import {allowedPushEndpoint} from '../../../../lib/payment-reminders.mjs';
export const dynamic='force-dynamic';
export const maxDuration=60;
type Candidate={id:string;endpoint:string;p256dh:string;auth_key:string;days_left:number};
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET;const actual=Buffer.from(request.headers.get('authorization')||''),expected=Buffer.from(`Bearer ${secret||''}`);if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return new Response('Unauthorized',{status:401});
 const pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,priv=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT;if(!pub||!priv||!subject)return new Response('Not configured',{status:503});
 try{webpush.setVapidDetails(subject,pub,priv);const db=pushServer();const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const all:Candidate[]=[];for(let offset=0;;offset+=500){const r=await db.rpc('subscription_reminder_candidates').order('id').range(offset,offset+499);if(r.error)throw r.error;all.push(...r.data as Candidate[]);if(r.data.length<500)break;}
 let sent=0,failed=0;for(const sub of all){if(!allowedPushEndpoint(sub.endpoint))continue;const claim=await db.rpc('claim_subscription_reminder',{p_subscription:sub.id,p_date:date});if(claim.error)throw claim.error;if(!claim.data)continue;const filters={subscription_id:sub.id,reminder_date:date};try{const current=await db.rpc('subscription_reminder_candidates').eq('id',sub.id).maybeSingle();if(current.error)throw current.error;if(!current.data){await db.from('subscription_reminder_attempts').update({status:'sent',updated_at:new Date().toISOString()}).match(filters);continue}const n=(current.data as Candidate).days_left;const body=n<0?'Tu suscripción está pendiente de renovación. Abre FINANZA para consultar las opciones.':n===0?'Tu suscripción vence hoy. Abre FINANZA para consultar las opciones.':`Tu suscripción vence en ${n} días. Abre FINANZA para consultar las opciones.`;await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth_key}},JSON.stringify({title:'FINANZA',body}),{TTL:86400,urgency:'high'});const done=await db.from('subscription_reminder_attempts').update({status:'sent',updated_at:new Date().toISOString()}).match(filters);if(done.error)throw done.error;sent++}catch(error){failed++;const code=(error as {statusCode?:number})?.statusCode;if(code===404||code===410)await db.from('push_subscriptions').delete().eq('id',sub.id);else await db.from('subscription_reminder_attempts').update({status:'failed',locked_until:new Date().toISOString(),updated_at:new Date().toISOString()}).match(filters)}}
 console.info('Subscription push job', {sent,failed});
 return Response.json({ok:failed===0,sent,failed},{status:failed?503:200,headers:{'Cache-Control':'no-store'}});
 }catch{console.error('Subscription reminder job failed');return new Response('No se pudo completar el envío',{status:503})}
}
