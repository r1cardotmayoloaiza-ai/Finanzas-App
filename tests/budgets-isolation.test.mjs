import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';

test('presupuestos: validación, aislamiento y ausencia de escritura directa',async()=>{
 const db=new PGlite();
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
 const wa='10000000-0000-4000-8000-000000000001',wb='10000000-0000-4000-8000-000000000002';
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  await db.exec(await readFile('docs/sql/001_core.sql','utf8'));
  await db.exec(await readFile('docs/sql/012_presupuestos_candidata.sql','utf8'));
  await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values ('${wa}','${a}','A'),('${wb}','${b}','B'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
  await db.query(`select finanza_core.set_monthly_budget('${wa}','2026-12-01',500000)`);
  await db.query(`select finanza_core.set_monthly_budget('${wa}','2026-12-01',600000)`);
  const read=await db.query('select amount_cop from finanza_core.monthly_budgets');
  assert.equal(read.rows.length,1);assert.equal(Number(read.rows[0].amount_cop),600000);
  await assert.rejects(db.query(`select finanza_core.set_monthly_budget('${wb}','2026-12-01',100)`));
  await assert.rejects(db.query(`select finanza_core.set_monthly_budget('${wa}','2026-12-02',100)`));
  await assert.rejects(db.query(`select finanza_core.set_monthly_budget('${wa}','2026-12-01',0)`));
  await assert.rejects(db.query(`insert into finanza_core.monthly_budgets(workspace_id,owner_id,month,amount_cop) values ('${wa}','${a}','2027-01-01',1)`));
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);`);
  assert.equal((await db.query('select * from finanza_core.monthly_budgets')).rows.length,0);
  await assert.rejects(db.query(`select finanza_core.set_monthly_budget('${wa}','2026-12-01',1)`));
  await db.exec('reset role; set role anon;');
  await assert.rejects(db.query('select * from finanza_core.monthly_budgets'));
  await assert.rejects(db.query(`select finanza_core.set_monthly_budget('${wa}','2026-12-01',1)`));
 }finally{await db.close()}
});
