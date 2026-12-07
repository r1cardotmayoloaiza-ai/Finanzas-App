import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';
test('pagos programados respetan propietario, idempotencia y fechas mensuales',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',p='30000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  await db.exec(await readFile('docs/sql/001_core.sql','utf8'));await db.exec(await readFile('docs/sql/017_calendario_pagos.sql','utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','Test');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false);`);
  const create=`select finanza_core.create_scheduled_payment('${p}','${w}','Arriendo',500,'2024-01-31','monthly')`;await db.query(create);await db.query(create);
  await assert.rejects(db.query(`select finanza_core.create_scheduled_payment('${p}','${w}','Otro',500,'2024-01-31','monthly')`));
  await db.query(`select finanza_core.set_scheduled_payment_completed('${w}','${p}','2024-02-29',true)`);
  await assert.rejects(db.query(`select finanza_core.set_scheduled_payment_completed('${w}','${p}','2024-02-28',true)`));
  await assert.rejects(db.query('update finanza_core.scheduled_payments set amount_cop=1'));
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);`);assert.equal((await db.query('select * from finanza_core.scheduled_payments')).rows.length,0);
  await assert.rejects(db.query(`select finanza_core.set_scheduled_payment_completed('${w}','${p}','2024-02-29',false)`));
  await db.exec('reset role;set role anon;');await assert.rejects(db.query('select * from finanza_core.scheduled_payments'));
 }finally{await db.close()}
});
