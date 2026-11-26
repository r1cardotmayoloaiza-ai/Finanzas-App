import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const db=new PGlite();
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
const w='10000000-0000-4000-8000-000000000001',account='20000000-0000-4000-8000-000000000001',id='30000000-0000-4000-8000-000000000001',key='40000000-0000-4000-8000-000000000001';
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const file of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','008_ingresos_esperados_candidata.sql'])await db.exec(await readFile('docs/sql/'+file,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','Prueba');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${account}','${w}','${a}','Prueba','cash');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false);`);
 await db.query(`select finanza_core.create_expected_income($1,$2,$3,'Pago de prueba',1000,current_date+10)`,[id,w,account]);
 assert.equal((await db.query('select * from finanza_core.entries')).rows.length,0,'esperado no crea dinero');
 await db.query(`select finanza_core.create_expected_income($1,$2,$3,'Pago de prueba',1000,current_date+10)`,[id,w,account]);
 await assert.rejects(db.query(`select finanza_core.create_expected_income($1,$2,$3,'Diferente',1000,current_date+10)`,[id,w,account]));
 const first=await db.query(`select finanza_core.confirm_expected_income($1,$2,$3,current_date) as id`,[id,w,key]);
 const again=await db.query(`select finanza_core.confirm_expected_income($1,$2,$3,current_date) as id`,[id,w,key]);
 assert.equal(first.rows[0].id,again.rows[0].id);assert.equal((await db.query('select * from finanza_core.entries')).rows.length,1);
 await assert.rejects(db.query(`select finanza_core.confirm_expected_income($1,$2,gen_random_uuid(),current_date)`,[id,w]));
 await db.query(`select finanza_core.post_operation($1,gen_random_uuid(),'reversal',null,null,current_date,'Reversión de prueba',null,null,0,$2)`,[w,first.rows[0].id]);
 assert.equal(Number((await db.query('select sum(amount_cop) as total from finanza_core.entries')).rows[0].total),0,'reversión conserva conciliación');
 assert.equal((await db.query(`select finanza_core.confirm_expected_income($1,$2,$3,current_date) as id`,[id,w,key])).rows[0].id,first.rows[0].id,'reintento no recrea el ingreso revertido');
 await assert.rejects(db.query(`update finanza_core.expected_incomes set amount_cop=1 where id=$1`,[id]));
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);
 assert.equal((await db.query('select * from finanza_core.expected_incomes')).rows.length,0);
 await assert.rejects(db.query(`select finanza_core.confirm_expected_income($1,$2,$3,current_date)`,[id,w,key]));
 await db.exec(`reset role;set role anon`);
 await assert.rejects(db.query(`select * from finanza_core.expected_incomes`));
 console.log('OK PostgreSQL embebido: ingreso esperado, idempotencia, libro, permisos y aislamiento con auth simulado.');
}finally{await db.close()}
