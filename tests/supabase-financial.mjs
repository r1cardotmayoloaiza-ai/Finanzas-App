// Solo finanza-dev: crea registros sintéticos persistentes para pruebas de integración.
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const e = process.env;
if (e.SUPABASE_DEV_PROJECT_REF !== 'nrxzcgdmvyrzhijcygdk' || e.NEXT_PUBLIC_SUPABASE_URL !== `https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`) throw new Error('Destino de desarrollo incorrecto.');
const client = () => createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const a=client(), b=client();
const result = (value, label) => { if (value.error) throw new Error(`${label}: ${value.error.code || 'error'}`); return value.data; };
try {
  const loginA=await a.auth.signInWithPassword({email:e.FINANZA_TEST_EMAIL_A,password:e.FINANZA_TEST_PASSWORD_A});
  const loginB=await b.auth.signInWithPassword({email:e.FINANZA_TEST_EMAIL_B,password:e.FINANZA_TEST_PASSWORD_B});
  result(loginA,'Acceso A'); result(loginB,'Acceso B');
  assert.notEqual(loginA.data.user.id,loginB.data.user.id);
  const db=a.schema('finanza_core');
  const w=result(await db.rpc('create_workspace',{p_name:'Prueba sintética integridad financiera'}),'Espacio');
  const source=result(await db.rpc('create_account',{p_workspace:w,p_name:'Caja sintética',p_kind:'cash'}),'Cuenta origen');
  const dest=result(await db.rpc('create_account',{p_workspace:w,p_name:'Banco sintético',p_kind:'bank'}),'Cuenta destino');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const post=async (p)=>result(await db.rpc('post_operation',{p_workspace:w,p_key:randomUUID(),p_date:today,...p}),'Operación');
  await post({p_kind:'opening',p_account:source,p_amount:500000,p_description:'Saldo inicial sintético'});
  await post({p_kind:'income',p_account:source,p_amount:200000,p_description:'Ingreso sintético'});
  await post({p_kind:'expense',p_account:source,p_amount:50000,p_description:'Gasto sintético'});
  const key=randomUUID(); const params={p_workspace:w,p_key:key,p_date:today,p_kind:'transfer',p_account:source,p_amount:100000,p_description:'Transferencia sintética',p_destination:dest};
  const first=result(await db.rpc('post_operation',params),'Transferencia');
  assert.equal(result(await db.rpc('post_operation',params),'Reintento'),first);
  const altered=await db.rpc('post_operation',{...params,p_amount:100001}); assert.ok(altered.error,'Clave reutilizada con datos diferentes debe rechazarse');
  const entries=result(await db.from('entries').select('account_id,amount_cop').eq('workspace_id',w),'Asientos');
  const balance=(id)=>entries.filter(x=>x.account_id===id).reduce((s,x)=>s+Number(x.amount_cop),0);
  assert.equal(balance(source),550000); assert.equal(balance(dest),100000);
  await post({p_kind:'reversal',p_account:null,p_amount:null,p_description:'Reversión sintética',p_reverses:first});
  const obligation=result(await db.rpc('create_obligation',{p_workspace:w,p_kind:'payable',p_description:'Préstamo sintético'}),'Obligación');
  await post({p_kind:'loan_received',p_account:source,p_amount:8000000,p_description:'Préstamo sintético',p_obligation:obligation});
  await post({p_kind:'debt_payment',p_account:source,p_amount:500000,p_description:'Abono sintético',p_obligation:obligation,p_interest:100000});
  const debt=result(await db.from('obligation_entries').select('principal_cop').eq('obligation_id',obligation),'Capital');
  assert.equal(debt.reduce((s,x)=>s+Number(x.principal_cop),0),7600000);
  const cross=await b.schema('finanza_core').from('entries').select('id').eq('workspace_id',w); assert.ok(!cross.error && cross.data.length===0,'Aislamiento de asientos');
  await a.auth.signOut();
  result(await a.auth.signInWithPassword({email:e.FINANZA_TEST_EMAIL_A,password:e.FINANZA_TEST_PASSWORD_A}),'Reingreso');
  const persisted=result(await a.schema('finanza_core').from('accounts').select('id').eq('id',source),'Persistencia');
  assert.equal(persisted.length,1);
  console.log('Correcto: ingresos, gastos, transferencia, idempotencia, reversión, préstamo, abono, RLS y persistencia tras reinicio de sesión.');
} finally { await Promise.allSettled([a.auth.signOut(),b.auth.signOut()]); }
