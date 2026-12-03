import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {allowedPushEndpoint,remindersForDay} from '../lib/payment-reminders.mjs';

test('avisa 5, 2, 1, 0 y 1 días después, incluso a fin de mes',()=>{
 const p={starts_on:'2024-01-31',frequency:'monthly',archived:false};
 for(const [day,offset] of [['2024-02-24',-5],['2024-02-27',-2],['2024-02-28',-1],['2024-02-29',0],['2024-03-01',1]])assert.deepEqual(remindersForDay(p,day),[{due:'2024-02-29',offset}]);
 assert.deepEqual(remindersForDay(p,'2024-02-26'),[]);
 assert.deepEqual(remindersForDay({...p,archived:true},'2024-02-29'),[]);
 assert.deepEqual(remindersForDay({starts_on:'2024-03-20',frequency:'once',archived:false},'2024-03-15'),[{due:'2024-03-20',offset:-5}]);
});
test('solo permite destinos de proveedores de push conocidos por HTTPS',()=>{
 assert.equal(allowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'),true);
 assert.equal(allowedPushEndpoint('https://web.push.apple.com/abc'),true);
 for(const url of ['http://fcm.googleapis.com/a','https://fcm.googleapis.com.evil.test/a','https://127.0.0.1/a','https://web.push.apple.com:8443/a','https://u:p@fcm.googleapis.com/a'])assert.equal(allowedPushEndpoint(url),false);
});
test('suscripciones privadas y reserva de envío idempotente',async()=>{
 const db=new PGlite();const user='00000000-0000-4000-8000-000000000001',w='10000000-0000-4000-8000-000000000001',p='30000000-0000-4000-8000-000000000001',sub='40000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${user}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  await db.exec(await readFile('docs/sql/001_core.sql','utf8'));await db.exec(await readFile('docs/sql/017_calendario_pagos.sql','utf8'));await db.exec(await readFile('docs/sql/018_notificaciones.sql','utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${user}','Ejemplo');insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values('${p}','${w}','${user}','Pago',100,'2024-01-31','monthly');insert into finanza_core.push_subscriptions(id,owner_id,endpoint,p256dh,auth_key) values('${sub}','${user}','https://fcm.googleapis.com/test','key','auth');set role authenticated;`);
  await assert.rejects(db.query('select * from finanza_core.push_subscriptions'));
  await assert.rejects(db.query(`select finanza_core.claim_push_delivery('${sub}','${p}','2024-02-29',-5::smallint)`));
  await db.exec('reset role;set role service_role;');
  const q=`select finanza_core.claim_push_delivery('${sub}','${p}','2024-02-29',-5::smallint) as claimed`;
  assert.equal((await db.query(q)).rows[0].claimed,true);assert.equal((await db.query(q)).rows[0].claimed,false);
  await db.exec(`update finanza_core.push_delivery_attempts set status='sent' where subscription_id='${sub}'`);assert.equal((await db.query(q)).rows[0].claimed,false);
 }finally{await db.close();}
});
