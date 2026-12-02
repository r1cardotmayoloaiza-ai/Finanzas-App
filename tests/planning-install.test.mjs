import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';

test('SQL de instalación completo crea las tablas y rechaza repetir la instalación',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  await db.exec(await readFile('docs/sql/001_core.sql','utf8'));
  const sql=await readFile('docs/sql/014_instalar_presupuestos_metas_recordatorios.sql','utf8');
  await db.exec(sql);
  const tables=await db.query(`select relname,relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='finanza_core' and c.relname in ('monthly_budgets','planning_items')`);
  assert.equal(tables.rows.length,2);assert.ok(tables.rows.every(row=>row.relrowsecurity));
  await assert.rejects(db.exec(sql),/Ya existen objetos/);
 }finally{await db.close()}
});
