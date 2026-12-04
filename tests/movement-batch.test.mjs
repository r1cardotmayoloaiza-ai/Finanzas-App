import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveMovementBatch } from '../lib/movement-batch.mjs';

test('un fallo parcial conserva las claves y omite los movimientos ya guardados al reintentar', async () => {
  const items = [{key:'pan',saved:false},{key:'leche',saved:false},{key:'papas',saved:false}];
  const calls = [];
  let first = true;
  const post = async item => { calls.push(item.key); if (item.key === 'leche' && first) { first=false; return {error:'interrumpido'}; } return {error:null}; };
  await assert.rejects(saveMovementBatch(items, post, () => {}));
  assert.deepEqual(items.map(item => item.saved), [true,false,false]);
  await saveMovementBatch(items, post, () => {});
  assert.deepEqual(calls, ['pan','leche','leche','papas']);
  assert.ok(items.every(item => item.saved));
});

test('una respuesta interrumpida reintenta con la misma clave de operación', async () => {
  const items = [{key:'pan',saved:false},{key:'leche',saved:false}];
  const registered = new Set();
  let interrupted = true;
  const post = async item => { registered.add(item.key); if (interrupted) { interrupted=false; throw new Error('sin respuesta'); } return {error:null}; };
  await assert.rejects(saveMovementBatch(items, post, () => {}));
  assert.equal(items[0].saved, false);
  await saveMovementBatch(items, post, () => {});
  assert.deepEqual([...registered], ['pan','leche']);
});
