import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const db=new PGlite();const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',acc='20000000-0000-4000-8000-000000000001',key='50000000-0000-4000-8000-000000000001';
try{
 await db.exec(`set timezone='America/Bogota'; create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','017_calendario_pagos.sql','019_pagos_programados_gastos.sql','021_instalacion_deudas_y_cuotas.sql','022_editar_deudas.sql'])await db.exec(await readFile('docs/sql/'+f,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A'); insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${acc}','${w}','${a}','Cuenta','cash'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
 const sql=`select finanza_core.create_debt_plan($1,$2,'Préstamo',null,'Banco',300000,300000,current_date,current_date,3,110000) id`;
 const first=(await db.query(sql,[w,key])).rows[0].id;assert.equal((await db.query(sql,[w,key])).rows[0].id,first);assert.equal((await db.query('select * from finanza_core.debt_installments')).rows.length,3);
 await assert.rejects(db.query(sql.replace('110000','120000'),[w,key]));
 const due=(await db.query('select * from finanza_core.scheduled_payments order by starts_on limit 1')).rows[0];
 await assert.rejects(db.query('select finanza_core.pay_scheduled_payment($1,$2,$3,$4,current_date,gen_random_uuid())',[w,due.id,due.starts_on,acc]));
 await assert.rejects(db.query('select finanza_core.set_scheduled_payment_completed($1,$2,$3,true)',[w,due.id,due.starts_on]));
 const pay=`select finanza_core.pay_debt_installment($1,$2,$3,current_date,10000,$4) id`;const payKey=crypto.randomUUID();const op=(await db.query(pay,[w,due.id,acc,payKey])).rows[0].id;
 assert.equal(Number((await db.query('select sum(principal_cop) n from finanza_core.obligation_entries')).rows[0].n),200000);
 assert.equal(Number((await db.query('select sum(amount_cop) n from finanza_core.entries')).rows[0].n),-110000);
 await assert.rejects(db.query(pay.replace('10000','11000'),[w,due.id,acc,crypto.randomUUID()]));
 await db.query("select finanza_core.update_debt_identity($1,$2,'Préstamo editado','Otro banco',120000,'2100-01-31')",[w,first]);assert.equal((await db.query('select description from finanza_core.obligations where id=$1',[first])).rows[0].description,'Préstamo editado');assert.equal(Number((await db.query('select sum(principal_cop) n from finanza_core.obligation_entries where obligation_id=$1',[first])).rows[0].n),200000);assert.equal((await db.query('select title from finanza_core.scheduled_payments where id=$1',[due.id])).rows[0].title,due.title);const revised=await db.query('select title,amount_cop,starts_on::text from finanza_core.scheduled_payments where id<>$1 order by starts_on',[due.id]);assert.match(revised.rows[0].title,/Préstamo editado/);assert.equal(Number(revised.rows[0].amount_cop),120000);assert.deepEqual(revised.rows.map(x=>x.starts_on),['2100-01-31','2100-02-28']);
 await db.query("select finanza_core.post_operation($1,gen_random_uuid(),'reversal',null,null,current_date,'Reversión',null,null,0,$2)",[w,op]);
 assert.equal((await db.query('select completed from finanza_core.scheduled_payment_occurrences')).rows[0].completed,false);await assert.rejects(db.query(pay,[w,due.id,acc,payKey]));
 const future=await db.query("select finanza_core.create_debt_plan($1,gen_random_uuid(),'Mes final',null,'Banco',300,300,current_date,'2100-01-31',3,100) id",[w]);const dates=await db.query('select p.starts_on::text as d from finanza_core.scheduled_payments p join finanza_core.debt_installments d on d.payment_id=p.id where d.obligation_id=$1 order by p.starts_on',[future.rows[0].id]);assert.deepEqual(dates.rows.map(x=>x.d),['2100-01-31','2100-02-28','2100-03-31']);
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);assert.equal((await db.query('select * from finanza_core.debt_installments')).rows.length,0);await assert.rejects(db.query(pay,[w,due.id,acc,crypto.randomUUID()]));await assert.rejects(db.query("select finanza_core.update_debt_identity($1,$2,'Ataque','Tercero',120000,'2100-01-31')",[w,first]));
 console.log('OK: cuotas, aislamiento, idempotencia, pago, reversión y bloqueo de gasto duplicado');
}finally{await db.close()}


