import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync, spawn } from 'node:child_process';

// Run only against the explicitly named disposable Docker container.
const container = process.env.FINANZA_TEST_POSTGRES_CONTAINER;
const args = ['exec', '-i', container || '', 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'];
function sql(text) { return execFileSync('docker', args, { input: text, encoding: 'utf8' }).trim(); }
function session(text) {
  const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  let readyResolve;
  const ready = new Promise(resolve => { readyResolve = resolve; });
  child.stdout.on('data', chunk => { out += chunk; if (out.includes('LOCK_ACQUIRED')) readyResolve(); });
  child.stderr.on('data', chunk => { err += chunk; });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', code => resolve({ code, out, err }));
  });
  child.stdin.end(text);
  return { ready, done };
}

test('reservas y gastos simultáneos conservan el saldo reservado', { skip: !container, timeout: 30000 }, async () => {
  if (container !== 'finanza-pockets-check') throw new Error('Se requiere el contenedor aislado finanza-pockets-check');
  const user = '00000000-0000-4000-8000-000000000001';
  sql(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${user}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  for (const file of ['001_core.sql', '002_operaciones.sql', '003_catalogos_auditoria.sql', '015_bolsillos_candidata.sql']) sql(await readFile(`docs/sql/${file}`, 'utf8'));
  for (const [n, first] of [[1, 'reserve'], [2, 'expense']]) {
    const w = `10000000-0000-4000-8000-00000000000${n}`, a = `20000000-0000-4000-8000-00000000000${n}`, p = `30000000-0000-4000-8000-00000000000${n}`;
    const init = `set role authenticated; select set_config('request.jwt.claim.sub','${user}',false);`;
    sql(`insert into finanza_core.workspaces(id,owner_id,name) values ('${w}','${user}','Test'); insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values ('${a}','${w}','${user}','Caja','cash'); ${init} select finanza_core.post_operation('${w}','50000000-0000-4000-8000-00000000000${n}','opening','${a}',1000,'2020-01-01','Saldo'); select finanza_core.create_pocket('${p}','${w}','${a}','Viaje');`);
    const reserve = `select finanza_core.set_pocket_reservation('${w}','${p}',700,'40000000-0000-4000-8000-00000000000${n}');`;
    const expense = `select finanza_core.post_operation('${w}','60000000-0000-4000-8000-00000000000${n}','expense','${a}',700,'2020-01-02','Gasto');`;
    const aSession = session(`${init}\nbegin;\n${first === 'reserve' ? reserve : expense}\n\\echo LOCK_ACQUIRED\nselect pg_sleep(2);\ncommit;\n`);
    const started = await Promise.race([aSession.ready.then(() => true), aSession.done.then(() => false)]);
    assert.ok(started, 'la primera transacción debe tomar el bloqueo');
    const bSession = session(`${init}\nbegin;\n${first === 'reserve' ? expense : reserve}\ncommit;\n`);
    const [firstResult, secondResult] = await Promise.all([aSession.done, bSession.done]);
    assert.equal(firstResult.code, 0, firstResult.err);
    assert.notEqual(secondResult.code, 0, 'la operación incompatible debe rechazarse');
    const totals = sql(`select (select coalesce(sum(amount_cop),0) from finanza_core.entries where account_id='${a}') || ',' || (select reserved_cop from finanza_core.pockets where id='${p}');`);
    assert.equal(totals, first === 'reserve' ? '1000,700' : '300,0');
  }
});
