import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';

test('metas y recordatorios aíslan usuarios y validan las operaciones',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',wa='10000000-0000-4000-8000-000000000001',wb='10000000-0000-4000-8000-000000000002',goal='20000000-0000-4000-8000-000000000001',reminder='20000000-0000-4000-8000-000000000002';
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  await db.exec(await readFile('docs/sql/001_core.sql','utf8'));await db.exec(await readFile('docs/sql/013_planificacion_candidata.sql','utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values ('${wa}','${a}','A'),('${wb}','${b}','B'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
  await db.query(`select finanza_core.save_planning_item('${goal}','${wa}','goal','Meta',1000,100,null,false)`);
  await db.query(`select finanza_core.save_planning_item('${goal}','${wa}','goal','Meta',1000,200,null,false)`);
  await db.query(`select finanza_core.save_planning_item('${reminder}','${wa}','reminder','Pago',null,null,'2027-01-01',false)`);
  assert.equal((await db.query('select * from finanza_core.planning_items')).rows.length,2);
  await assert.rejects(db.query(`select finanza_core.save_planning_item('${goal}','${wa}','goal','Meta',0,100,null,false)`));
  await assert.rejects(db.query(`select finanza_core.save_planning_item('${reminder}','${wa}','reminder','Pago',null,null,null,false)`));
  await assert.rejects(db.query(`update finanza_core.planning_items set title='forzado'`));
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);`);
  assert.equal((await db.query('select * from finanza_core.planning_items')).rows.length,0);
  await assert.rejects(db.query(`select finanza_core.save_planning_item('${goal}','${wa}','goal','Ajena',1000,0,null,false)`));
  await assert.rejects(db.query(`select finanza_core.save_planning_item('${goal}','${wb}','goal','Ajena',1000,0,null,false)`));
  await assert.rejects(db.query(`select finanza_core.archive_planning_item('${wa}','${goal}')`));
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false);`);await db.query(`select finanza_core.archive_planning_item('${wa}','${goal}')`);
  await assert.rejects(db.query(`select finanza_core.save_planning_item('${goal}','${wa}','goal','Revive',1000,0,null,false)`));
  await db.exec('reset role; set role anon;');await assert.rejects(db.query('select * from finanza_core.planning_items'));
 }finally{await db.close()}
});
