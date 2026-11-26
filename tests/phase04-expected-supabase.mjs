// SOLO tras revisar y aplicar 008 en finanza-dev. Crea datos sintéticos persistentes.
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino distinto de finanza-dev');
const mk=()=>createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const a=mk(),b=mk(),anon=mk();
try{
 for(const [client,suffix] of [[a,'A'],[b,'B']]){const {error}=await client.auth.signInWithPassword({email:e[`FINANZA_TEST_EMAIL_${suffix}`],password:e[`FINANZA_TEST_PASSWORD_${suffix}`]});if(error)throw Error('No se pudo iniciar usuario sintético '+suffix)}
 const db=a.schema('finanza_core');
 const table=await db.from('expected_incomes').select('id,description,amount_cop,due_on,operation_id').limit(0);
 if(table.error)throw Error(`Tabla de ingresos esperados no disponible (${table.error.code}); no se creó ningún dato.`);
 const probe=await db.rpc('create_expected_income',{p_id:'00000000-0000-4000-8000-000000000000',p_workspace:'00000000-0000-4000-8000-000000000000',p_account:'00000000-0000-4000-8000-000000000000',p_description:'',p_amount:0,p_due:'2026-01-01'});
 if(!probe.error||!['22023','42501'].includes(probe.error.code))throw Error(`Función de creación no verificada (${probe.error?.code||'respuesta inesperada'}); no se creó ningún dato.`);
 const w=await db.rpc('create_workspace',{p_name:'Prueba sintética ingresos esperados'});if(w.error)throw Error('No se pudo crear espacio sintético');
 const account=await db.rpc('create_account',{p_workspace:w.data,p_name:'Cuenta sintética',p_kind:'cash'});if(account.error)throw Error('No se pudo crear cuenta sintética');
 const id=randomUUID(),key=randomUUID(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const payload={p_id:id,p_workspace:w.data,p_account:account.data,p_description:'Ingreso sintético',p_amount:12345,p_due:today};
 let result=await db.rpc('create_expected_income',payload);if(result.error)throw Error('No se pudo crear ingreso sintético');
 result=await db.from('entries').select('id').eq('workspace_id',w.data);if(result.error)throw Error('No se pudo leer libro');assert.equal(result.data.length,0);
 let denied=await b.schema('finanza_core').from('expected_incomes').select('id').eq('id',id);if(denied.error)throw Error('No se pudo verificar RLS');assert.equal(denied.data.length,0);
 denied=await anon.schema('finanza_core').from('expected_incomes').select('id');assert.ok(denied.error);
 denied=await db.from('expected_incomes').update({amount_cop:1}).eq('id',id);assert.ok(denied.error,'La escritura directa debe estar prohibida');
 const confirm={p_id:id,p_workspace:w.data,p_key:key,p_date:today};
 denied=await b.schema('finanza_core').rpc('confirm_expected_income',confirm);assert.ok(denied.error,'Otro usuario no puede confirmar el ingreso');
 denied=await anon.schema('finanza_core').rpc('confirm_expected_income',confirm);assert.ok(denied.error,'Un usuario anónimo no puede confirmar el ingreso');
 const [first,retry]=await Promise.all([db.rpc('confirm_expected_income',confirm),db.rpc('confirm_expected_income',confirm)]);if(first.error||retry.error)throw Error('No se pudo confirmar ingreso sintético');assert.equal(first.data,retry.data);
 const otherId=randomUUID();result=await db.rpc('create_expected_income',{...payload,p_id:otherId});if(result.error)throw Error('No se pudo crear segundo ingreso sintético');
 denied=await db.rpc('confirm_expected_income',{...confirm,p_id:otherId});assert.ok(denied.error,'No debe reutilizarse la clave para otro ingreso');
 const entries=await db.from('entries').select('amount_cop').eq('workspace_id',w.data);if(entries.error)throw Error('No se pudo verificar libro');assert.equal(entries.data.length,1);assert.equal(Number(entries.data[0].amount_cop),12345);
 console.log('OK: dos usuarios, RLS, escritura directa y acceso anónimo denegados, confirmaciones simultáneas e idempotencia en finanza-dev. Se conservan datos sintéticos creados.');
}finally{await Promise.all([a.auth.signOut(),b.auth.signOut()])}
