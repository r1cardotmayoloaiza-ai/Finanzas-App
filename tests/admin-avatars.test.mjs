import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('las fotos de Google solo son accesibles al administrador',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema finanza_core; create table auth.users(id uuid primary key, email_confirmed_at timestamptz,raw_user_meta_data jsonb); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; create function finanza_core.is_subscription_admin() returns boolean language sql as $$select auth.uid()='00000000-0000-0000-0000-000000000001'::uuid$$; grant usage on schema finanza_core,auth to authenticated;`);
  await db.exec(await readFile('docs/sql/038_fotos_admin.sql','utf8'));
  await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-000000000001',now(),'{"avatar_url":"https://lh3.googleusercontent.com/example"}'),('00000000-0000-0000-0000-000000000002',now(),'{"avatar_url":"https://evil.example/photo"}'); set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);`);
  await assert.rejects(db.query('select finanza_core.admin_google_avatars()'));
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false)");
  const result=await db.query('select finanza_core.admin_google_avatars() as avatars');
  assert.equal(result.rows[0].avatars.length,1);
  assert.equal(result.rows[0].avatars[0].avatar_url,'https://lh3.googleusercontent.com/example');
 }finally{await db.close()}
});
