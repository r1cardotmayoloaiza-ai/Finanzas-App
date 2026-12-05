import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('solo el administrador consulta la última actividad y cada usuario registra la propia',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema finanza_core; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; create function finanza_core.is_subscription_admin() returns boolean language sql as $$select auth.uid()='00000000-0000-0000-0000-000000000001'::uuid$$; grant usage on schema finanza_core,auth to authenticated;`);
  await db.exec(await readFile('docs/sql/037_actividad_usuarios.sql','utf8'));
  await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'); set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false); select finanza_core.touch_user_activity();`);
  await assert.rejects(db.query('select finanza_core.admin_user_activity()'));
  await assert.rejects(db.query('select * from finanza_core.user_activity'));
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false)");
  const result=await db.query('select finanza_core.admin_user_activity() as activity');
  assert.equal(result.rows[0].activity.length,1);
  assert.equal(result.rows[0].activity[0].user_id,'00000000-0000-0000-0000-000000000002');
 }finally{await db.close()}
});
