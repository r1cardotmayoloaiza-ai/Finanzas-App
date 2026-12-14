import {timingSafeEqual} from 'node:crypto';
import * as webpush from 'web-push';
import {pushServer} from '../../../../lib/push-server';
import {addDays,allowedPushEndpoint,remindersForDay} from '../../../../lib/payment-reminders.mjs';
import {paymentReminderMessage} from '../../../../lib/payment-reminder-copy.mjs';

export const dynamic='force-dynamic';
export const maxDuration=60;
function authorized(request:Request){const expected=process.env.CRON_SECRET;if(!expected)return false;const a=Buffer.from(request.headers.get('authorization')||''),b=Buffer.from(`Bearer ${expected}`);return a.length===b.length&&timingSafeEqual(a,b);}
type Payment={id:string;owner_id:string;starts_on:string;frequency:string;archived:boolean};
type Subscription={id:string;owner_id:string;endpoint:string;p256dh:string;auth_key:string};
type Occurrence={payment_id:string;due_on:string;completed:boolean};
export async function GET(request:Request){
 if(!authorized(request))return new Response('Unauthorized',{status:401});
 const pub=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,priv=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT;
 if(!pub||!priv||!subject)return new Response('Not configured',{status:503});
 try{
  webpush.setVapidDetails(subject,pub,priv);const db=pushServer();
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  async function all<T>(table:string,columns:string,order:string){const out:T[]=[];for(let offset=0;;offset+=500){let q=db.from(table).select(columns).order(order);if(table==='scheduled_payment_occurrences')q=q.gte('due_on',addDays(today,-1)).lte('due_on',addDays(today,5)).order('due_on');const r=await q.range(offset,offset+499);if(r.error)throw r.error;out.push(...r.data as T[]);if(r.data.length<500)return out;}}
  const [payments,subscriptions,occurrences]=await Promise.all([all<Payment>('scheduled_payments','id,owner_id,starts_on,frequency,archived','id'),all<Subscription>('push_subscriptions','id,owner_id,endpoint,p256dh,auth_key','id'),all<Occurrence>('scheduled_payment_occurrences','payment_id,due_on,completed','payment_id')]);
  const ownerIds=[...new Set(payments.map(payment=>payment.owner_id))];const profiles=new Map<string,string>();
  for(let offset=0;offset<ownerIds.length;offset+=500){const result=await db.from('profiles').select('id,display_name').in('id',ownerIds.slice(offset,offset+500));if(!result.error)for(const profile of result.data||[])if(typeof profile.display_name==='string')profiles.set(profile.id,profile.display_name)}
  const completed=new Set(occurrences.filter(o=>o.completed).map(o=>`${o.payment_id}/${o.due_on}`));const messageCache=new Map<string,string>();let sent=0,failed=0;
  for(const payment of payments){for(const reminder of remindersForDay(payment,today)){
   if(completed.has(`${payment.id}/${reminder.due}`))continue;
   for(const sub of subscriptions.filter(x=>x.owner_id===payment.owner_id)){
    if(!allowedPushEndpoint(sub.endpoint))continue;
    const claim=await db.rpc('claim_push_delivery',{p_subscription:sub.id,p_payment:payment.id,p_due:reminder.due,p_offset:reminder.offset});if(claim.error)throw claim.error;if(!claim.data)continue;
    const filters={subscription_id:sub.id,payment_id:payment.id,due_on:reminder.due,reminder_offset:reminder.offset};
    try{
     const [latestPayment,latestOccurrence]=await Promise.all([db.from('scheduled_payments').select('archived,title').eq('id',payment.id).eq('owner_id',sub.owner_id).maybeSingle(),db.from('scheduled_payment_occurrences').select('completed').eq('payment_id',payment.id).eq('due_on',reminder.due).maybeSingle()]);
     if(latestPayment.error||latestOccurrence.error)throw new Error('No se pudo comprobar el estado');
     if(!latestPayment.data||latestPayment.data.archived||latestOccurrence.data?.completed){const done=await db.from('push_delivery_attempts').update({status:'sent',updated_at:new Date().toISOString()}).match(filters);if(done.error)throw done.error;continue;}
     const name=typeof latestPayment.data.title==='string'?latestPayment.data.title.trim().replace(/\s+/g,' ').slice(0,100):'';
     const subject=name||'un pago programado';
     const messageKey=`${payment.id}/${reminder.due}/${reminder.offset}`;let body=messageCache.get(messageKey);if(!body){const name=reminder.offset===-5?profiles.get(payment.owner_id)||'':'';body=await paymentReminderMessage(subject,reminder.offset,name,messageKey);messageCache.set(messageKey,body)}
     const title=reminder.offset<0?`Pago próximo: ${subject}`:reminder.offset===0?`Pago para hoy: ${subject}`:`Pago pendiente: ${subject}`;
     await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth_key}},JSON.stringify({title,body}),{TTL:86400,urgency:'high'});
     const done=await db.from('push_delivery_attempts').update({status:'sent',updated_at:new Date().toISOString()}).match(filters);if(done.error)throw done.error;sent++;
    }catch(err){failed++;const code=(err as {statusCode?:number})?.statusCode;if(code===404||code===410){await db.from('push_subscriptions').delete().eq('id',sub.id);}else await db.from('push_delivery_attempts').update({status:'failed',locked_until:new Date().toISOString(),updated_at:new Date().toISOString()}).match(filters);}
   }
  }}
  console.info('Payment push job', {sent,failed});
  return Response.json({ok:failed===0,sent,failed},{status:failed?503:200,headers:{'Cache-Control':'no-store'}});
 }catch{console.error('Payment push job failed');return new Response('No se pudo completar el envío',{status:503});}
}
