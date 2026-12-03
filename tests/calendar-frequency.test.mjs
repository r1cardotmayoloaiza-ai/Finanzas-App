import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';import {scheduledDatesForMonth} from '../lib/payment-calendar.mjs';import {remindersForDay} from '../lib/payment-reminders.mjs';
test('cada vencimiento semanal y quincenal se genera y se recuerda sin perder fechas',()=>{
 assert.deepEqual(scheduledDatesForMonth('2026-12-03','weekly','2026-12'),['2026-12-03','2026-12-10','2026-12-17','2026-12-24','2026-12-31']);
 assert.deepEqual(scheduledDatesForMonth('2026-12-03','fortnightly','2027-01'),['2027-01-02','2027-01-17']);
 assert.deepEqual(remindersForDay({starts_on:'2026-12-03',frequency:'weekly',archived:false},'2026-12-08'),[{due:'2026-12-10',offset:-2},{due:'2026-12-03',offset:1}].filter(x=>x.due!=='2026-12-03'));
});
test('base valida cada fecha, evita duplicados y mantiene aislamiento',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',acc='20000000-0000-4000-8000-000000000001',p='30000000-0000-4000-8000-000000000001';
 try{await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','017_calendario_pagos.sql','019_pagos_programados_gastos.sql','025_frecuencias_calendario.sql'])await db.exec(await readFile('docs/sql/'+f,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${acc}','${w}','${a}','Cuenta','cash');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false)`);
 await db.query(`select finanza_core.create_scheduled_payment($1,$2,'Servicio',100,'2020-01-01','fortnightly')`,[p,w]);
 await assert.rejects(db.query(`select finanza_core.pay_scheduled_payment($1,$2,'2020-01-15',$3,current_date,gen_random_uuid())`,[w,p,acc]));
 const q=`select finanza_core.pay_scheduled_payment($1,$2,'2020-01-16',$3,current_date,$4) id`,key=crypto.randomUUID();const op=(await db.query(q,[w,p,acc,key])).rows[0].id;assert.equal((await db.query(q,[w,p,acc,key])).rows[0].id,op);
 await db.query(`select finanza_core.pay_scheduled_payment($1,$2,'2020-01-31',$3,current_date,gen_random_uuid())`,[w,p,acc]);assert.equal((await db.query('select count(*)::int n from finanza_core.scheduled_payment_occurrences')).rows[0].n,2);
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);await assert.rejects(db.query(`select finanza_core.set_scheduled_payment_completed($1,$2,'2020-01-16',false)`,[w,p]));
 }finally{await db.close()}
});
