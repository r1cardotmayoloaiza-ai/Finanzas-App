import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('ahorros independientes: aislamiento, idempotencia, retiros y cuentas intactas',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',acc='20000000-0000-4000-8000-000000000001',pot='30000000-0000-4000-8000-000000000001',key='40000000-0000-4000-8000-000000000001';
 try{await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','024_ahorro_independiente.sql'])await db.exec(await readFile('docs/sql/'+f,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${acc}','${w}','${a}','Cuenta','cash');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false)`);
 await db.query(`select finanza_core.create_savings_pot($1,$2,'Viaje')`,[w,pot]);
 await db.query('select finanza_core.add_savings_deposit($1,$2,$3,50000)',[w,pot,key]);await db.query('select finanza_core.add_savings_deposit($1,$2,$3,50000)',[w,pot,key]);
 await assert.rejects(db.query('select finanza_core.add_savings_deposit($1,$2,$3,60000)',[w,pot,key]));
 await assert.rejects(db.query('select finanza_core.withdraw_savings($1,$2,gen_random_uuid(),50001)',[w,pot]));
 await db.query('select finanza_core.withdraw_savings($1,$2,gen_random_uuid(),20000)',[w,pot]);
 assert.equal((await db.query('select count(*)::int n from finanza_core.savings_deposits')).rows[0].n,1);
 assert.equal(Number((await db.query('select sum(amount_cop) n from finanza_core.savings_withdrawals')).rows[0].n),20000);
 assert.equal((await db.query('select count(*)::int n from finanza_core.entries')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from finanza_core.operations')).rows[0].n,0);
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);assert.equal((await db.query('select * from finanza_core.savings_pots')).rows.length,0);await assert.rejects(db.query('select finanza_core.add_savings_deposit($1,$2,gen_random_uuid(),100)',[w,pot]));
 }finally{await db.close()}
});
