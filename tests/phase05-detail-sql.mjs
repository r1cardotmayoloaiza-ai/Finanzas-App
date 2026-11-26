import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const db=new PGlite();
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
const w='10000000-0000-4000-8000-000000000001',w2='10000000-0000-4000-8000-000000000002',account='20000000-0000-4000-8000-000000000001',category='30000000-0000-4000-8000-000000000001',contact='40000000-0000-4000-8000-000000000001',foreignContact='40000000-0000-4000-8000-000000000002',key='50000000-0000-4000-8000-000000000001';
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const file of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','009_detalle_movimientos_candidata.sql'])await db.exec(await readFile('docs/sql/'+file,'utf8'));
 await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values('${w}','${a}','Prueba'),('${w2}','${b}','Otro');insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values('${account}','${w}','${a}','Cuenta','cash');insert into finanza_core.categories(id,workspace_id,owner_id,name,kind) values('${category}','${w}','${a}','Categoría','income');insert into finanza_core.contacts(id,workspace_id,owner_id,name) values('${contact}','${w}','${a}','Contacto'),('${foreignContact}','${w2}','${b}','Otro');set role authenticated;select set_config('request.jwt.claim.sub','${a}',false);`);
 const sql=`select finanza_core.post_detailed_movement($1,$2,'income',$3,1000,current_date,'Ingreso',$4,$5,'Honorarios','Nota','Ref') as id`;
 const args=[w,key,account,category,contact];const first=await db.query(sql,args),retry=await db.query(sql,args);assert.equal(first.rows[0].id,retry.rows[0].id);
 assert.equal((await db.query('select * from finanza_core.entries')).rows.length,1);assert.equal((await db.query('select * from finanza_core.operation_details')).rows.length,1);
 await assert.rejects(db.query(sql,[w,key,account,category,foreignContact]));
 await assert.rejects(db.query(sql,[w,key,account,null,contact]));
 await assert.rejects(db.query(`select finanza_core.post_detailed_movement($1,gen_random_uuid(),'expense',$2,1000,current_date,'Gasto',$3)`,[w,account,category]));
 const bareKey='50000000-0000-4000-8000-000000000002';
 await db.query(`select finanza_core.post_operation($1,$2,'income',$3,1000,current_date,'Ingreso')`,[w,bareKey,account]);
 await assert.rejects(db.query(sql,[w,bareKey,account,category,contact]),'una clave de movimiento sin detalle no puede reutilizarse');
 const another=await db.query(`select finanza_core.create_workspace('Otro espacio') as id`);
 await assert.rejects(db.query(`select finanza_core.post_detailed_movement($1,gen_random_uuid(),'income',$2,1000,current_date,'Ingreso',$3,$4)`,[another.rows[0].id,account,category,contact]),'las referencias de otro espacio no son válidas');
 await assert.rejects(db.query(`update finanza_core.operation_details set notes='otro'`));
 await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);assert.equal((await db.query('select * from finanza_core.operation_details')).rows.length,0);await assert.rejects(db.query(sql,args));
 await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from finanza_core.operation_details'));await assert.rejects(db.query(sql,args));
 console.log('OK: detalle idempotente, referencias, RLS y escritura directa en PostgreSQL embebido con auth simulado.');
}finally{await db.close()}
