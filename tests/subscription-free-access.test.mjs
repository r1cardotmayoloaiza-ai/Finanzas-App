import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('solo el administrador otorga y retira acceso gratuito sin crear pagos ni recordatorios de cobro', async () => {
 const db = new PGlite();
 const admin='10000000-0000-4000-8000-000000000001', user='10000000-0000-4000-8000-000000000002', push='30000000-0000-4000-8000-000000000001';
 try {
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema finanza_core;grant usage on schema finanza_core to authenticated,service_role;create table auth.users(id uuid primary key,email text,created_at timestamptz,email_confirmed_at timestamptz,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;create table finanza_core.push_subscriptions(id uuid primary key,owner_id uuid,endpoint text,p256dh text,auth_key text);`);
  await db.query("insert into auth.users values($1,'ricardotamayoloaiza@gmail.com',now()-interval '2 months',now()-interval '2 months','{}'),($2,'cliente@example.test',now()-interval '2 months',now()-interval '2 months','{}')",[admin,user]);
  for (const file of ['034_suscripciones.sql','035_admin_suscripciones.sql','036_avisos_suscripcion.sql','041_acceso_gratuito.sql']) await db.exec(await readFile(`docs/sql/${file}`,'utf8'));
  await db.exec("update finanza_core.subscription_settings set launched_at=now()-interval '2 months'");
  await db.query("insert into finanza_core.push_subscriptions values($1,$2,'https://fcm.googleapis.com/test','key','auth')",[push,user]);
  await db.query("select set_config('test.uid',$1,false)",[user]);
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select finanza_core.admin_set_free_access($1,true)',[user]),/Acceso denegado/);
  await assert.rejects(db.query('update finanza_core.subscriptions set free_access=true'),/permission denied/);
  await db.exec('reset role');
  assert.equal((await db.query('select finanza_core.my_subscription() as x')).rows[0].x.status,'expired');
  assert.equal((await db.query('select * from finanza_core.subscription_reminder_candidates()')).rows.length,1);
  await db.query("select set_config('test.uid',$1,false)",[admin]);
  await db.query('select finanza_core.admin_set_subscription_suspended($1,true)',[user]);
  await db.query('select finanza_core.admin_set_free_access($1,true)',[user]);
  let account=(await db.query('select finanza_core.admin_subscription_list() as x')).rows[0].x.find(x=>x.id===user);
  assert.equal(account.status,'free');assert.equal(account.suspended,false);assert.equal(account.payment_count,0);
  await db.query("select set_config('test.uid',$1,false)",[user]);
  assert.equal((await db.query('select finanza_core.my_subscription() as x')).rows[0].x.status,'free');
  assert.equal((await db.query('select * from finanza_core.subscription_reminder_candidates()')).rows.length,0);
  await db.query("select set_config('test.uid',$1,false)",[admin]);
  await db.query('select finanza_core.admin_set_free_access($1,false)',[user]);
  account=(await db.query('select finanza_core.admin_subscription_list() as x')).rows[0].x.find(x=>x.id===user);
  assert.equal(account.status,'expired');assert.equal(account.payment_count,0);
  await db.query("select set_config('test.uid',$1,false)",[user]);
  assert.equal((await db.query('select finanza_core.my_subscription() as x')).rows[0].x.status,'expired');
  assert.equal((await db.query('select * from finanza_core.subscription_reminder_candidates()')).rows.length,1);
 } finally {await db.close()}
});
