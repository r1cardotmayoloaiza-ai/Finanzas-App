import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('la prueba respeta el lanzamiento, el alta y las activaciones, sin permitir autoactivación',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema finanza_core;
   create table auth.users(id uuid primary key, created_at timestamptz, email_confirmed_at timestamptz);
   create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;`);
  await db.exec(await readFile('docs/sql/034_suscripciones.sql','utf8'));
  const old='10000000-0000-4000-8000-000000000001',fresh='10000000-0000-4000-8000-000000000002';
  await db.query("insert into auth.users values($1, now()-interval '2 years',now()-interval '2 years'),($2,now(),now())",[old,fresh]);
  await db.query("select set_config('test.uid',$1,false)",[old]);
  let state=(await db.query('select finanza_core.my_subscription() as value')).rows[0].value;
  assert.equal(state.status,'trial');assert.equal(state.days_remaining,31);
  await db.exec("update finanza_core.subscription_settings set launched_at=now()-interval '2 months'");
  state=(await db.query('select finanza_core.my_subscription() as value')).rows[0].value;assert.equal(state.status,'expired');
  await db.query("insert into finanza_core.subscriptions(user_id,paid_until,plan_months) values($1,now()+interval '6 months',6)",[old]);
  state=(await db.query('select finanza_core.my_subscription() as value')).rows[0].value;assert.equal(state.status,'active');assert.equal(state.plan_months,6);
  await db.query("select set_config('test.uid',$1,false)",[fresh]);
  state=(await db.query('select finanza_core.my_subscription() as value')).rows[0].value;assert.equal(state.status,'trial');assert.equal(state.plan_months,null);
  await db.exec('set role authenticated');
  await assert.rejects(db.query("update finanza_core.subscriptions set paid_until=now()+interval '12 months'"),/permission denied/);
 }finally{await db.close()}
});
