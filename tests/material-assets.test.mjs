import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('bienes materiales: aislamiento, validación y archivo',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  await db.exec(await readFile('docs/sql/001_core.sql','utf8'));await db.exec(await readFile('docs/sql/028_bienes_patrimonio.sql','utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false)`);
  await db.query("insert into finanza_core.material_assets(workspace_id,kind,name,value_cop) values($1,'car','Carro',20000000)",[w]);
  await assert.rejects(db.query("insert into finanza_core.material_assets(workspace_id,kind,name,value_cop) values($1,'car','Moto',-1)",[w]));
  assert.equal((await db.query('select count(*)::int n from finanza_core.material_assets where not archived')).rows[0].n,1);
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);
  assert.equal((await db.query('select * from finanza_core.material_assets')).rows.length,0);
  await assert.rejects(db.query("insert into finanza_core.material_assets(workspace_id,kind,name,value_cop) values($1,'car','Otro',1)",[w]));
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false)`);
  await db.query('update finanza_core.material_assets set archived=true where workspace_id=$1',[w]);
  assert.equal((await db.query('select count(*)::int n from finanza_core.material_assets where not archived')).rows[0].n,0);
 }finally{await db.close()}
});
