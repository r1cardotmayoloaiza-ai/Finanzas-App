import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';
test('bolsillos limitan reservas, protegen el libro y aíslan usuarios',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',wa='10000000-0000-4000-8000-000000000001',wb='10000000-0000-4000-8000-000000000002',account='20000000-0000-4000-8000-000000000001',pocket='30000000-0000-4000-8000-000000000001',key='40000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  for(const file of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','015_bolsillos_candidata.sql'])await db.exec(await readFile(`docs/sql/${file}`,'utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values ('${wa}','${a}','A'),('${wb}','${b}','B'); insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values ('${account}','${wa}','${a}','Caja','cash'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
  await db.query(`select finanza_core.post_operation('${wa}','50000000-0000-4000-8000-000000000001','opening','${account}',1000,'2020-01-01','Saldo')`);
  await db.query(`select finanza_core.create_pocket('${pocket}','${wa}','${account}','Viaje')`);
  await db.query(`select finanza_core.set_pocket_reservation('${wa}','${pocket}',700,'${key}')`);
  await db.query(`select finanza_core.set_pocket_reservation('${wa}','${pocket}',700,'${key}')`);
  assert.equal((await db.query('select * from finanza_core.pocket_events')).rows.length,1);
  await assert.rejects(db.query(`select finanza_core.set_pocket_reservation('${wa}','${pocket}',701,'${key}')`));
  await assert.rejects(db.query(`select finanza_core.set_pocket_reservation('${wa}','${pocket}',1001,'40000000-0000-4000-8000-000000000002')`));
  await assert.rejects(db.query(`select finanza_core.post_operation('${wa}','50000000-0000-4000-8000-000000000002','expense','${account}',301,'2020-01-02','Gasto')`),/reservado/);
  await db.query(`select finanza_core.post_operation('${wa}','50000000-0000-4000-8000-000000000003','expense','${account}',300,'2020-01-02','Gasto')`);
  const opening=(await db.query(`select id from finanza_core.operations where kind='opening'`)).rows[0].id;
  await assert.rejects(db.query(`select finanza_core.post_operation('${wa}','50000000-0000-4000-8000-000000000004','reversal',null,null,'2020-01-03','Reversión',null,null,0,'${opening}')`),/reservado/);
  await db.query(`select finanza_core.set_pocket_reservation('${wa}','${pocket}',600,'40000000-0000-4000-8000-000000000004')`);
  await db.query(`select finanza_core.post_operation('${wa}','50000000-0000-4000-8000-000000000005','expense','${account}',100,'2020-01-03','Gasto adicional')`);
  await assert.rejects(db.query(`update finanza_core.pockets set reserved_cop=0`));
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);`);assert.equal((await db.query('select * from finanza_core.pockets')).rows.length,0);
  await assert.rejects(db.query(`select finanza_core.set_pocket_reservation('${wa}','${pocket}',0,'40000000-0000-4000-8000-000000000003')`));
  await db.exec('reset role; set role anon;');await assert.rejects(db.query('select * from finanza_core.pockets'));
 }finally{await db.close()}
});
