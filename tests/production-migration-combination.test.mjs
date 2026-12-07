// Isolated rehearsal only: no Cloud database or real users are touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';

test('candidate migrations coexist and keep private tables isolated in embedded PostgreSQL', async () => {
  const db = new PGlite();
  const a = '00000000-0000-4000-8000-000000000001';
  const b = '00000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
    for (const file of ['001_core.sql','002_operaciones.sql','003_catalogos_auditoria.sql','007_perfiles_onboarding_dev.sql','008_ingresos_esperados_candidata.sql','009_detalle_movimientos_candidata.sql','010_obligaciones_existentes_candidata.sql','011_intereses_obligaciones_candidata.sql','012_presupuestos_candidata.sql','013_planificacion_candidata.sql','015_bolsillos_candidata.sql','016_metas_ventas_candidata.sql']) {
      await db.exec(await readFile(`docs/sql/${file}`, 'utf8'));
    }
    const tables = await db.query(`select c.relname, c.relrowsecurity, has_table_privilege('anon', c.oid, 'select') as anon_select from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='finanza_core' and c.relkind='r' order by c.relname`);
    assert.ok(tables.rows.length >= 10);
    for (const row of tables.rows) { assert.equal(row.relrowsecurity, true, `${row.relname}: RLS`); assert.equal(row.anon_select, false, `${row.relname}: anonymous access`); }
    const funcs = await db.query(`select has_schema_privilege('anon','finanza_internal05','usage') as internal05, has_schema_privilege('anon','finanza_internal06','usage') as internal06`);
    assert.equal(funcs.rows[0].internal05, false); assert.equal(funcs.rows[0].internal06, false);
    const functions = await db.query(`select n.nspname, p.proname, has_function_privilege('anon',p.oid,'execute') as anon_execute from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('finanza_core','finanza_internal05','finanza_internal06')`);
    for (const row of functions.rows) assert.equal(row.anon_execute, false, `${row.nspname}.${row.proname}: anonymous execute`);
    await db.exec(`insert into finanza_core.workspaces(id,owner_id,name) values ('10000000-0000-4000-8000-000000000001','${a}','A'),('10000000-0000-4000-8000-000000000002','${b}','B'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
    const workspaces = await db.query('select owner_id from finanza_core.workspaces');
    assert.equal(workspaces.rows.length, 1); assert.equal(workspaces.rows[0].owner_id, a);
  } finally { await db.close(); }
});
