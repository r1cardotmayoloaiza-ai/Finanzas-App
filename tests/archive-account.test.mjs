import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('archivar cuenta exige propietario, saldo cero y ausencia de bolsillos activos',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',acc='20000000-0000-4000-8000-000000000001',p='30000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  for(const file of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','015_bolsillos_candidata.sql','017_calendario_pagos.sql','019_pagos_programados_gastos.sql','021_instalacion_deudas_y_cuotas.sql','023_archivar_cuentas.sql'])await db.exec(await readFile(`docs/sql/${file}`,'utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values ('${w}','${a}','A'); insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values ('${acc}','${w}','${a}','Caja','cash'); set role authenticated; select set_config('request.jwt.claim.sub','${b}',false);`);
  await assert.rejects(db.query(`select finanza_core.archive_empty_account('${w}','${acc}')`),/No autorizado/);
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false)`);
  await db.query(`select finanza_core.post_operation('${w}',gen_random_uuid(),'income','${acc}',100,'2020-01-01','Ingreso')`);
  await assert.rejects(db.query(`select finanza_core.archive_empty_account('${w}','${acc}')`),/saldo cero/);
  await db.query(`select finanza_core.post_operation('${w}',gen_random_uuid(),'expense','${acc}',100,'2020-01-02','Gasto')`);
  await db.query(`select finanza_core.create_pocket('${p}','${w}','${acc}','Bolsillo')`);
  await assert.rejects(db.query(`select finanza_core.archive_empty_account('${w}','${acc}')`),/bolsillos vinculados/);
  await db.exec('reset role');await db.query(`update finanza_core.pockets set archived=true where id='${p}'`);await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false)`);
  await db.query(`select finanza_core.archive_empty_account('${w}','${acc}')`);
  assert.equal((await db.query(`select archived from finanza_core.accounts where id='${acc}'`)).rows[0].archived,true);
  assert.equal((await db.query(`select count(*)::int as n from finanza_core.entries where account_id='${acc}'`)).rows[0].n,2);
 }finally{await db.close()}
});

