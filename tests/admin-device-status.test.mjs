import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('solo administración consulta estados y cada persona registra su propia instalación',async()=>{
 const db=new PGlite();const admin='10000000-0000-4000-8000-000000000001',user='10000000-0000-4000-8000-000000000002';
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema finanza_core;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function finanza_core.is_subscription_admin() returns boolean language sql stable as $$select auth.uid()='${admin}'::uuid$$;
   create table finanza_core.push_subscriptions(owner_id uuid,daily_reminders boolean);
   insert into auth.users values('${admin}'),('${user}');
   insert into finanza_core.push_subscriptions values('${user}',true),('${user}',false);`);
  await db.exec(await readFile('docs/sql/043_estado_dispositivos.sql','utf8'));
  await db.exec(`select set_config('request.jwt.claim.sub','${user}',false); select finanza_core.record_installed_app_open();`);
  await assert.rejects(db.query('select finanza_core.admin_device_status($1)',[user]),/Acceso denegado/);
  await db.exec(`select set_config('request.jwt.claim.sub','${admin}',false)`);
  const data=(await db.query('select finanza_core.admin_device_status($1) as data',[user])).rows[0].data;
  assert.equal(data.push_devices,2);assert.equal(data.daily_devices,1);assert.ok(data.installed_last_opened_at);
  const empty=(await db.query('select finanza_core.admin_device_status($1) as data',[admin])).rows[0].data;
  assert.equal(empty.push_devices,0);assert.equal(empty.installed_last_opened_at,null);
 }finally{await db.close()}
});
