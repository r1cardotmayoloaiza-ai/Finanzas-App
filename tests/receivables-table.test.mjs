import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('cuentas por cobrar preservan aislamiento, idempotencia y abonos reales',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',acc='20000000-0000-4000-8000-000000000001',key='40000000-0000-4000-8000-000000000001';
 try{await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','010_obligaciones_existentes_candidata.sql','026_cuentas_por_cobrar.sql'])await db.exec(await readFile('docs/sql/'+f,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${acc}','${w}','${a}','Cuenta','cash');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false)`);
 const q=`select finanza_core.create_receivable_contact($1,$2,'Andrea','3001234567',50000) id`,id=(await db.query(q,[w,key])).rows[0].id;assert.equal((await db.query(q,[w,key])).rows[0].id,id);await assert.rejects(db.query(q.replace('50000','60000'),[w,key]));
 assert.equal((await db.query('select count(*)::int n from finanza_core.receivable_contacts')).rows[0].n,1);assert.equal((await db.query('select count(*)::int n from finanza_core.entries')).rows[0].n,0);
 await db.query(`select finanza_core.post_operation($1,gen_random_uuid(),'loan_repayment',$2,20000,current_date,'Abono',null,$3)`,[w,acc,id]);
 assert.equal(Number((await db.query('select sum(principal_cop) n from finanza_core.obligation_entries where obligation_id=$1',[id])).rows[0].n),30000);assert.equal(Number((await db.query('select sum(amount_cop) n from finanza_core.entries where account_id=$1',[acc])).rows[0].n),20000);
 await assert.rejects(db.query(`select finanza_core.post_operation($1,gen_random_uuid(),'loan_repayment',$2,30001,current_date,'Abono',null,$3)`,[w,acc,id]));
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);assert.equal((await db.query('select * from finanza_core.receivable_contacts')).rows.length,0);await assert.rejects(db.query(q,[w,key]));
 }finally{await db.close()}
});
