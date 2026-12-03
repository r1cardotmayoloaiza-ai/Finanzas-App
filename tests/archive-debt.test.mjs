import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('archivar deuda conserva pagos y detiene cuotas sin afectar a otros usuarios',async()=>{
 const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',w='10000000-0000-4000-8000-000000000001',acc='20000000-0000-4000-8000-000000000001';
 try{await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','015_bolsillos_candidata.sql','017_calendario_pagos.sql','019_pagos_programados_gastos.sql','021_instalacion_deudas_y_cuotas.sql','023_archivar_cuentas.sql'])await db.exec(await readFile('docs/sql/'+f,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','A');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${acc}','${w}','${a}','Cuenta','cash');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false)`);
 await db.query(`select finanza_core.post_operation($1,gen_random_uuid(),'income',$2,500,current_date,'Ingreso')`,[w,acc]);
 const debt=(await db.query(`select finanza_core.create_debt_plan($1,gen_random_uuid(),'Deuda',null,'Banco',300,300,current_date,current_date,3,100) id`,[w])).rows[0].id;
 const payment=(await db.query('select payment_id from finanza_core.debt_installments where obligation_id=$1 order by installment_no limit 1',[debt])).rows[0].payment_id;
 const op=(await db.query('select finanza_core.pay_debt_installment($1,$2,$3,current_date,0,gen_random_uuid()) id',[w,payment,acc])).rows[0].id;
 await assert.rejects(db.query('select finanza_core.archive_scheduled_payment($1,$2)',[w,payment]),/cuota individual/);
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);await assert.rejects(db.query('select finanza_core.archive_debt_plan($1,$2)',[w,debt]),/No autorizado/);
 await db.exec(`select set_config('request.jwt.claim.sub','${a}',false)`);await db.query('select finanza_core.archive_debt_plan($1,$2)',[w,debt]);
 assert.equal((await db.query('select * from finanza_core.obligations where id=$1',[debt])).rows.length,0);
 assert.equal((await db.query('select count(*)::int n from finanza_core.scheduled_payments where not archived')).rows[0].n,0);
 assert.equal(Number((await db.query('select sum(amount_cop) n from finanza_core.entries where account_id=$1',[acc])).rows[0].n),400);
 assert.equal((await db.query('select * from finanza_core.operations where id=$1',[op])).rows.length,1);
 await assert.rejects(db.query("select finanza_core.post_operation($1,gen_random_uuid(),'reversal',null,null,current_date,'Reversión',null,null,0,$2)",[w,op]),/deuda está archivada/);
 }finally{await db.close()}
});
