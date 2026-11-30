// Ejecutar únicamente después de verificar 010 en finanza-dev. Crea datos sintéticos persistentes.
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const e=process.env, ref='nrxzcgdmvyrzhijcygdk';
if(e.SUPABASE_DEV_PROJECT_REF!==ref||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${ref}.supabase.co`) throw Error('Destino de desarrollo no verificado');
const client=()=>createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const a=client(),b=client(),anon=client();
try {
 for(const [c,s] of [[a,'A'],[b,'B']]) {const {error}=await c.auth.signInWithPassword({email:e[`FINANZA_TEST_EMAIL_${s}`],password:e[`FINANZA_TEST_PASSWORD_${s}`]});if(error) throw Error(`Autenticación fallida: usuario ${s}`)}
 const db=a.schema('finanza_core'), other=b.schema('finanza_core'), noauth=anon.schema('finanza_core');
 const check=await db.from('obligation_openings').select('obligation_id').limit(0);if(check.error) throw Error('010 no disponible; no se crearon datos');
 const w=await db.rpc('create_workspace',{p_name:`Prueba sintética 010 ${randomUUID()}`});if(w.error)throw Error('No se creó el espacio sintético');
 const acc=await db.rpc('create_account',{p_workspace:w.data,p_name:'Cuenta sintética 010',p_kind:'cash'});if(acc.error)throw Error('No se creó cuenta sintética');
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const args={p_workspace:w.data,p_key:randomUUID(),p_kind:'payable',p_description:'Deuda sintética existente',p_contact:null,p_original:100000,p_pending:60000,p_date:date,p_notes:'Prueba de desarrollo'};
 const [one,two]=await Promise.all([db.rpc('create_existing_obligation',args),db.rpc('create_existing_obligation',args)]);
 if(one.error||two.error) throw Error('Falló creación o reintento simultáneo');assert.equal(one.data,two.data);
 assert.ok((await db.rpc('create_existing_obligation',{...args,p_pending:50000})).error,'la clave no puede reutilizarse con otro importe');
 const money=await db.from('entries').select('amount_cop').eq('workspace_id',w.data);if(money.error)throw Error('No se pudo consultar caja');assert.equal(money.data.length,0,'la apertura no crea liquidez');
 const opening=await db.from('obligation_openings').select('operation_id,original_cop,initial_pending_cop').eq('obligation_id',one.data).single();if(opening.error)throw Error('No se pudo consultar apertura');assert.equal(Number(opening.data.initial_pending_cop),60000);
 const hidden=await other.from('obligation_openings').select('obligation_id').eq('obligation_id',one.data);if(hidden.error)throw Error('No se pudo comprobar aislamiento');assert.equal(hidden.data.length,0);
 assert.ok((await other.rpc('create_existing_obligation',{...args,p_key:randomUUID()})).error,'otro usuario no puede escribir en el espacio');
 assert.ok((await noauth.rpc('create_existing_obligation',{...args,p_key:randomUUID()})).error,'anon no puede ejecutar');
 assert.ok((await db.from('obligation_openings').update({original_cop:1}).eq('obligation_id',one.data)).error,'sin escritura directa');
 const pay=await db.rpc('post_operation',{p_workspace:w.data,p_key:randomUUID(),p_kind:'debt_payment',p_account:acc.data,p_amount:10000,p_date:date,p_description:'Abono sintético',p_obligation:one.data,p_interest:2000});if(pay.error)throw Error('Falló abono sintético');
 const sum=async()=>{const r=await db.from('obligation_entries').select('principal_cop').eq('obligation_id',one.data);if(r.error)throw Error('No se pudo conciliar capital');return r.data.reduce((n,x)=>n+Number(x.principal_cop),0)};
 assert.equal(await sum(),52000);
 const rev=await db.rpc('post_operation',{p_workspace:w.data,p_key:randomUUID(),p_kind:'reversal',p_account:null,p_amount:null,p_date:date,p_description:'Reversión sintética',p_reverses:pay.data});if(rev.error)throw Error('Falló reversión');assert.equal(await sum(),60000);
 const rows=await db.from('entries').select('amount_cop').eq('workspace_id',w.data);if(rows.error)throw Error('No se pudo conciliar caja');assert.equal(rows.data.reduce((n,x)=>n+Number(x.amount_cop),0),0);
 console.log('OK: dos usuarios, RLS, idempotencia concurrente, apertura sin caja, abono y reversión en finanza-dev.');
} finally {await Promise.all([a.auth.signOut(),b.auth.signOut()])}
