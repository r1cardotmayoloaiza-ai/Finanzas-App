import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('los datos de contacto son personales y solo administración puede consultar la lista',async()=>{
 const db=new PGlite();const admin='10000000-0000-4000-8000-000000000001', first='10000000-0000-4000-8000-000000000002', second='10000000-0000-4000-8000-000000000003';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema finanza_core;grant usage on schema finanza_core to authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;create function finanza_core.is_subscription_admin() returns boolean language sql security definer as $$select auth.uid()='${admin}'::uuid$$;`);
  await db.query('insert into auth.users values($1),($2),($3)',[admin,first,second]);
  await db.exec(await readFile('docs/sql/042_datos_contacto.sql','utf8'));
  await db.query("select set_config('test.uid',$1,false)",[first]);await db.exec('set role authenticated');
  await assert.rejects(db.query("select finanza_core.save_my_contact_details('A','123')"),/Revisa/);
  await db.query("select finanza_core.save_my_contact_details('Persona Uno','+57 300 123 4567')");
  assert.deepEqual((await db.query('select finanza_core.my_contact_details() as data')).rows[0].data,{name:'Persona Uno',phone:'+573001234567'});
  await assert.rejects(db.query('select * from finanza_core.account_contact_details'),/permission denied/);
  await assert.rejects(db.query('select finanza_core.admin_contact_details()'),/Acceso denegado/);
  await db.query("select set_config('test.uid',$1,false)",[second]);assert.equal((await db.query('select finanza_core.my_contact_details() as data')).rows[0].data,null);
  await db.query("select set_config('test.uid',$1,false)",[admin]);const list=(await db.query('select finanza_core.admin_contact_details() as data')).rows[0].data;
  assert.deepEqual(list,[{user_id:first,name:'Persona Uno',phone:'+573001234567'}]);
 }finally{await db.close()}
});
