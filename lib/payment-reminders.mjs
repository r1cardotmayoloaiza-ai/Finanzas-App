import {scheduledDatesForMonth} from './payment-calendar.mjs';

export const REMINDER_OFFSETS = [-5,-2,-1,0,1];
export function addDays(date,days){const d=new Date(`${date}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function remindersForDay(payment,day){
 if(payment.archived)return [];
 return REMINDER_OFFSETS.flatMap(offset=>{
  const due=addDays(day,-offset);
  return scheduledDatesForMonth(payment.starts_on,payment.frequency,due.slice(0,7)).includes(due)?[{due,offset}]:[];
 });
}
export function allowedPushEndpoint(endpoint){
 try{const u=new URL(endpoint);const h=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h.endsWith('.push.apple.com')||h==='push.apple.com'||h.endsWith('.notify.windows.com'));}catch{return false;}
}
