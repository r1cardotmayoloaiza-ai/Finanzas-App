import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('pago programado registra gasto una sola vez, respeta propietario y sincroniza reversión',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',account='20000000-0000-4000-8000-000000000001',p='30000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  for(const file of ['001_core.sql','002_operaciones.sql','015_bolsillos_candidata.sql','017_calendario_pagos.sql','019_pagos_programados_gastos.sql'])await db.exec(await readFile(`docs/sql/${file}`,'utf8'));
  await db.exec(`grant execute on function finanza_core.post_operation(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,bigint,uuid) to authenticated;insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','Ejemplo');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${account}','${w}','${a}','Cuenta','bank');insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values('${p}','${w}','${a}','Servicio',300,(now() at time zone 'America/Bogota')::date,'monthly');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false);`);
  const today="(now() at time zone 'America/Bogota')::date";
  const payment=key=>`select finanza_core.pay_scheduled_payment('${w}','${p}',${today},'${account}',${today},'${key}') as id`;
  const first=(await db.query(payment('40000000-0000-4000-8000-000000000001'))).rows[0].id;
  assert.equal((await db.query(payment('40000000-0000-4000-8000-000000000001'))).rows[0].id,first);
  assert.equal((await db.query(payment('40000000-0000-4000-8000-000000000002'))).rows[0].id,first);
  await assert.rejects(db.query(`select finanza_core.pay_scheduled_payment('${w}','${p}',${today},'${account}',${today}-1,'40000000-0000-4000-8000-000000000007')`));
  assert.equal(Number((await db.query('select sum(amount_cop) as total from finanza_core.entries')).rows[0].total),-300);
  await assert.rejects(db.query(`select finanza_core.set_scheduled_payment_completed('${w}','${p}',${today},false)`));
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);
  await assert.rejects(db.query(payment('40000000-0000-4000-8000-000000000003')));
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false)`);
  await db.query(`select finanza_core.post_operation('${w}','50000000-0000-4000-8000-000000000001','reversal',null,null,${today},'Reversión',null,null,0,'${first}')`);
  assert.equal((await db.query('select completed from finanza_core.scheduled_payment_occurrences')).rows[0].completed,false);
  assert.equal(Number((await db.query('select sum(amount_cop) as total from finanza_core.entries')).rows[0].total),0);
  const second=(await db.query(payment('40000000-0000-4000-8000-000000000004'))).rows[0].id;assert.notEqual(second,first);
  // A previously ticked reminder must not silently create a second expense.
  await db.exec(`reset role;insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values('30000000-0000-4000-8000-000000000002','${w}','${a}','Anterior',50,${today},'once');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false);`);
  await db.query(`select finanza_core.set_scheduled_payment_completed('${w}','30000000-0000-4000-8000-000000000002',${today},true)`);
  await assert.rejects(db.query(`select finanza_core.pay_scheduled_payment('${w}','30000000-0000-4000-8000-000000000002',${today},'${account}',${today},'40000000-0000-4000-8000-000000000005')`));
  assert.equal(Number((await db.query('select sum(amount_cop) as total from finanza_core.entries')).rows[0].total),-300);
  // Deferred pocket constraints must roll back both the mark and the expense.
  await db.query(`select finanza_core.post_operation('${w}','60000000-0000-4000-8000-000000000001','income','${account}',1300,${today},'Ingreso',null,null,0,null)`);
  await db.exec(`reset role;insert into finanza_core.pockets(id,workspace_id,owner_id,account_id,name,reserved_cop) values('70000000-0000-4000-8000-000000000001','${w}','${a}','${account}','Reserva',800);insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values('30000000-0000-4000-8000-000000000003','${w}','${a}','Pago reservado',300,${today},'once');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false);`);
  await assert.rejects(db.query(`select finanza_core.pay_scheduled_payment('${w}','30000000-0000-4000-8000-000000000003',${today},'${account}',${today},'40000000-0000-4000-8000-000000000006')`));
  assert.equal((await db.query(`select * from finanza_core.scheduled_payment_occurrences where payment_id='30000000-0000-4000-8000-000000000003'`)).rows.length,0);
  assert.equal(Number((await db.query('select sum(amount_cop) as total from finanza_core.entries')).rows[0].total),1000);
 }finally{await db.close();}
});
