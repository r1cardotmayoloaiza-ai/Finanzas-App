import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '../node_modules/.finanza-pg/node_modules/@electric-sql/pglite/dist/index.js';

async function stub(db) {
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
}

test('la propuesta instala la base con RLS y bloquea una segunda aplicación', async () => {
  const db = new PGlite();
  try {
    await stub(db);
    const sql = await readFile('docs/sql/100_produccion_base_propuesta.sql', 'utf8');
    await db.exec(sql);
    assert.ok((await db.query(`select to_regclass('finanza_core.operations') is not null as exists`)).rows[0].exists);
    await assert.rejects(db.exec(sql), /Un esquema de FINANZA ya existe/);
  } finally { await db.close(); }
});

test('un permiso anónimo incorrecto revierte toda la instalación', async () => {
  const db = new PGlite();
  try {
    await stub(db);
    const original = await readFile('docs/sql/100_produccion_base_propuesta.sql', 'utf8');
    const broken = original.replace('grant select on all tables in schema finanza_core to authenticated;', 'grant select on all tables in schema finanza_core to anon;');
    assert.notEqual(broken, original);
    await assert.rejects(db.exec(broken), /permisos o RLS inesperados/);
    await db.exec('rollback;');
    assert.equal((await db.query(`select to_regnamespace('finanza_core') is null as absent`)).rows[0].absent, true);
  } finally { await db.close(); }
});
