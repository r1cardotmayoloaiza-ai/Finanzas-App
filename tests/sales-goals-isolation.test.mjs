import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';
test('metas de ventas validan valores y aíslan usuarios',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',wa='10000000-0000-4000-8000-000000000001',wb='10000000-0000-4000-8000-000000000002';
 try{await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
 for(const file of ['001_core.sql','016_metas_ventas_candidata.sql'])await db.exec(await readFile(`docs/sql/${file}`,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values ('${wa}','${a}','A'),('${wb}','${b}','B'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
 await db.query(`select finanza_core.set_sales_goal('${wa}','2026-12-01',1000,600,800)`);await db.query(`select finanza_core.set_sales_goal('${wa}','2026-12-01',1000,700,800)`);
 const row=await db.query('select * from finanza_core.sales_goals');assert.equal(row.rows.length,1);assert.equal(Number(row.rows[0].sold_cop),700);
 await assert.rejects(db.query(`select finanza_core.set_sales_goal('${wa}','2026-12-02',1000,0,0)`));await assert.rejects(db.query(`select finanza_core.set_sales_goal('${wa}','2026-12-01',0,0,0)`));await assert.rejects(db.query(`select finanza_core.set_sales_goal('${wa}','2026-12-01',1000,-1,0)`));await assert.rejects(db.query(`update finanza_core.sales_goals set sold_cop=0`));
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);`);assert.equal((await db.query('select * from finanza_core.sales_goals')).rows.length,0);await assert.rejects(db.query(`select finanza_core.set_sales_goal('${wa}','2026-12-01',1000,0,0)`));await db.exec('reset role; set role anon;');await assert.rejects(db.query('select * from finanza_core.sales_goals'));
 }finally{await db.close()}
});
