import {timingSafeEqual} from 'node:crypto';
import * as webpush from 'web-push';
import {pushServer} from './push-server';
import {allowedPushEndpoint} from './payment-reminders.mjs';
import {dailyMessage} from './daily-reminders.mjs';

function authorized(request:Request){const secret=process.env.CRON_SECRET;if(!secret)return false;const a=Buffer.from(request.headers.get('authorization')||''),b=Buffer.from(`Bearer ${secret}`);return a.length===b.length&&timingSafeEqual(a,b)}
type Subscription={id:string;endpoint:string;p256dh:string;auth_key:string};
export async function sendDailyReminder(request:Request,slot:'morning'|'midmorning'|'midday'|'afternoon'|'lateafternoon'|'evening'|'night'){
 if(!authorized(request))return new Response('Unauthorized',{status:401});
 const pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,priv=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT;if(!pub||!priv||!subject)return new Response('Not configured',{status:503});
 try{webpush.setVapidDetails(subject,pub,priv);const db=pushServer();const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const all:Subscription[]=[];
  for(let offset=0;;offset+=500){const result=await db.from('push_subscriptions').select('id,endpoint,p256dh,auth_key').eq('daily_reminders',true).order('id').range(offset,offset+499);if(result.error)throw result.error;all.push(...result.data as Subscription[]);if(result.data.length<500)break}
  let sent=0,failed=0;for(const sub of all){if(!allowedPushEndpoint(sub.endpoint))continue;const claim=await db.rpc('claim_daily_push',{p_subscription:sub.id,p_date:date,p_slot:slot});if(claim.error)throw claim.error;if(!claim.data)continue;const filters={subscription_id:sub.id,reminder_date:date,slot};try{const current=await db.from('push_subscriptions').select('daily_reminders').eq('id',sub.id).maybeSingle();if(current.error)throw current.error;if(!current.data?.daily_reminders){const done=await db.from('daily_push_attempts').update({status:'sent',updated_at:new Date().toISOString()}).match(filters);if(done.error)throw done.error;continue}await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth_key}},JSON.stringify({title:'FINANZA',body:dailyMessage(date,slot)}),{TTL:3600,urgency:'high'});const done=await db.from('daily_push_attempts').update({status:'sent',updated_at:new Date().toISOString()}).match(filters);if(done.error)throw done.error;sent++}catch(err){failed++;const code=(err as {statusCode?:number})?.statusCode;if(code===404||code===410)await db.from('push_subscriptions').delete().eq('id',sub.id);else await db.from('daily_push_attempts').update({status:'failed',locked_until:new Date().toISOString(),updated_at:new Date().toISOString()}).match(filters)}}
  console.info('Daily push job', {slot,sent,failed});
  return Response.json({ok:failed===0,sent,failed},{status:failed?503:200,headers:{'Cache-Control':'no-store'}});
 }catch{console.error('Daily push job failed', {slot});return new Response('No se pudo completar el envío',{status:503})}
}
