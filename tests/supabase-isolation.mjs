// Solo finanza-dev, con dos cuentas sintéticas ya confirmadas. Crea espacios de prueba persistentes.
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_DEV_PROJECT_REF: ref,
  FINANZA_TEST_EMAIL_A: emailA, FINANZA_TEST_PASSWORD_A: passwordA,
  FINANZA_TEST_EMAIL_B: emailB, FINANZA_TEST_PASSWORD_B: passwordB } = process.env;
if (!url || !key || !ref || url !== `https://${ref}.supabase.co` || !emailA || !emailB || !passwordA || !passwordB || emailA === emailB) {
  throw new Error('Configura el proyecto de desarrollo y dos usuarios sintéticos distintos mediante variables de entorno.');
}
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const a = createClient(url, key, options); const b = createClient(url, key, options);
try {
  const anonymous = createClient(url, key, options);
  const denied = await anonymous.schema('finanza_core').rpc('create_workspace', { p_name: 'Intento anónimo' });
  assert.ok(denied.error, 'El acceso anónimo debe ser rechazado.');
  const sa = await a.auth.signInWithPassword({ email: emailA, password: passwordA });
  const sb = await b.auth.signInWithPassword({ email: emailB, password: passwordB });
  if (sa.error || sb.error || !sa.data.user || !sb.data.user || sa.data.user.id === sb.data.user.id) throw new Error('No fue posible autenticar dos usuarios distintos.');
  const ca = a.schema('finanza_core'); const cb = b.schema('finanza_core');
  const wa = await ca.rpc('create_workspace', { p_name: 'Prueba sintética aislamiento A' });
  const wb = await cb.rpc('create_workspace', { p_name: 'Prueba sintética aislamiento B' });
  if (wa.error || wb.error) throw new Error('No se pudieron crear espacios de prueba. Verifica exposición y migraciones.');
  const aa = await ca.rpc('create_account', { p_workspace: wa.data, p_name: 'Prueba A', p_kind: 'cash' });
  const ab = await cb.rpc('create_account', { p_workspace: wb.data, p_name: 'Prueba B', p_kind: 'cash' });
  if (aa.error || ab.error) throw new Error('No se pudieron crear cuentas sintéticas.');
  const readA = await ca.from('accounts').select('id').eq('id', ab.data);
  const readB = await cb.from('accounts').select('id').eq('id', aa.data);
  if (readA.error || readB.error) throw new Error('La lectura de prueba falló antes de verificar RLS.');
  assert.equal(readA.data.length, 0); assert.equal(readB.data.length, 0);
  const direct = await ca.from('entries').insert({ operation_id: crypto.randomUUID(), account_id: aa.data, workspace_id: wa.data, owner_id: sa.data.user.id, amount_cop: 1 });
  assert.ok(direct.error, 'La escritura directa debería ser rechazada.');
  const cross = await ca.rpc('create_account', { p_workspace: wb.data, p_name: 'Acceso indebido', p_kind: 'cash' });
  assert.ok(cross.error, 'El acceso a otro espacio debería ser rechazado.');
  console.log('Pruebas sintéticas de acceso cruzado y escritura directa: correctas.');
} finally { await Promise.all([a.auth.signOut(), b.auth.signOut()]); }
