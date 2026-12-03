import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('gasto de meta descuenta ahorro de forma atómica, idempotente y aislada',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',pot='30000000-0000-4000-8000-000000000001',goal='50000000-0000-4000-8000-000000000001',key='40000000-0000-4000-8000-000000000001';
 try{await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','013_planificacion_candidata.sql','024_ahorro_independiente.sql','027_gastos_desde_metas.sql'])await db.exec(await readFile('docs/sql/'+f,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false)`);
 await db.query(`select finanza_core.save_planning_item($1,$2,'goal','Viaje',100000,0,null,false)`,[goal,w]);await db.query(`select finanza_core.create_savings_pot($1,$2,'Ahorro')`,[w,pot]);await db.query(`select finanza_core.add_savings_deposit($1,$2,gen_random_uuid(),50000)`,[w,pot]);
 const q=`select finanza_core.spend_goal_savings($1,$2,$3,$4,30000,'Pasajes') id`;assert.equal((await db.query(q,[w,goal,pot,key])).rows[0].id,key);assert.equal((await db.query(q,[w,goal,pot,key])).rows[0].id,key);
 await assert.rejects(db.query(q.replace('30000','30001'),[w,goal,pot,key]));await assert.rejects(db.query(`select finanza_core.spend_goal_savings($1,$2,$3,gen_random_uuid(),20001,'Otro')`,[w,goal,pot]));
 assert.equal((await db.query('select count(*)::int n from finanza_core.savings_withdrawals')).rows[0].n,1);assert.equal((await db.query('select count(*)::int n from finanza_core.savings_goal_expenses')).rows[0].n,1);assert.equal((await db.query('select count(*)::int n from finanza_core.entries')).rows[0].n,0);
 const existing='60000000-0000-4000-8000-000000000001',rev='60000000-0000-4000-8000-000000000002';
 await db.query('select finanza_core.add_savings_deposit($1,$2,$3,30000)',[w,pot,existing]);
 await assert.rejects(db.query('select finanza_core.reverse_goal_savings_expense($1,$2,$3)',[w,key,existing]));
 await db.query('select finanza_core.reverse_goal_savings_expense($1,$2,$3)',[w,key,rev]);
 await db.query('select finanza_core.reverse_goal_savings_expense($1,$2,$3)',[w,key,rev]);
 assert.equal((await db.query('select count(*)::int n from finanza_core.savings_goal_expense_reversals')).rows[0].n,1);
 assert.equal((await db.query('select sum(amount_cop)::int n from finanza_core.savings_deposits')).rows[0].n,110000);
 assert.ok((await db.query('select reversed_at from finanza_core.savings_goal_expenses')).rows[0].reversed_at);
 await assert.rejects(db.query('select finanza_core.reverse_goal_savings_expense($1,$2,gen_random_uuid())',[w,key]));
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);assert.equal((await db.query('select * from finanza_core.savings_goal_expenses')).rows.length,0);await assert.rejects(db.query(q,[w,goal,pot,key]));
 }finally{await db.close()}
});
