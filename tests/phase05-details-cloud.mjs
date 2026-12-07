// Solo tras verificar y aplicar 009 en finanza-dev. Conserva datos sintéticos.
import {createClient} from '@supabase/supabase-js';import {randomUUID} from 'node:crypto';import assert from 'node:assert/strict';
const e=process.env;if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const mk=()=>createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});const a=mk(),b=mk(),anon=mk();
try{for(const [c,s] of [[a,'A'],[b,'B']]){const r=await c.auth.signInWithPassword({email:e[`FINANZA_TEST_EMAIL_${s}`],password:e[`FINANZA_TEST_PASSWORD_${s}`]});if(r.error)throw Error(`No se pudo autenticar usuario ${s}`)}
 const db=a.schema('finanza_core');const pre=await db.from('operation_details').select('operation_id').limit(0);if(pre.error)throw Error(`009 no disponible (${pre.error.code}); no se crearon datos`);
 const invalid=await db.rpc('post_detailed_movement',{p_workspace:'00000000-0000-4000-8000-000000000000',p_key:randomUUID(),p_kind:'income',p_account:'00000000-0000-4000-8000-000000000000',p_amount:1,p_date:'2026-01-01',p_description:'prueba'});if(!invalid.error||!['42501','22023'].includes(invalid.error.code))throw Error('RPC no verificado; no se crearon datos');
 const probe=await db.rpc('search_movements',{p_workspace:'00000000-0000-4000-8000-000000000000'});if(probe.error||!Array.isArray(probe.data))throw Error('RPC de búsqueda no verificado; no se crearon datos');
 const w=await db.rpc('create_workspace',{p_name:'Prueba sintética detalles 05'});if(w.error)throw Error('Error en espacio sintético');
 const ac=await db.rpc('create_account',{p_workspace:w.data,p_name:'Cuenta sintética',p_kind:'cash'}),cat=await db.rpc('create_category',{p_workspace:w.data,p_name:'Categoría sintética',p_kind:'income'}),con=await db.rpc('create_contact',{p_workspace:w.data,p_name:'Contacto sintético'});if(ac.error||cat.error||con.error)throw Error('Error creando registros sintéticos');
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),key=randomUUID();
 const args={p_workspace:w.data,p_key:key,p_kind:'income',p_account:ac.data,p_amount:12345,p_date:date,p_description:'Ingreso sintético detalle',p_category:cat.data,p_contact:con.data,p_source:'Prueba',p_notes:'Observación sintética',p_receipt:null};
 const [first,retry]=await Promise.all([db.rpc('post_detailed_movement',args),db.rpc('post_detailed_movement',args)]);if(first.error||retry.error)throw Error('Falló registro detallado');assert.equal(first.data,retry.data);
 const entries=await db.from('entries').select('amount_cop').eq('workspace_id',w.data);assert.equal(entries.data?.length,1);assert.equal(Number(entries.data[0].amount_cop),12345);
 const filters={p_workspace:w.data,p_account:ac.data,p_category:cat.data,p_contact:con.data,p_kind:'income',p_from:date,p_to:date,p_text:'sintético',p_status:'active'};const rows=await db.rpc('search_movements',filters);if(rows.error)throw Error('Falló búsqueda combinada');assert.equal(rows.data.length,1);assert.equal(rows.data[0].id,first.data);
 const changed=await db.rpc('post_detailed_movement',{...args,p_notes:'Otro detalle'});assert.ok(changed.error);
 const reversal=await db.rpc('post_operation',{p_workspace:w.data,p_key:randomUUID(),p_kind:'reversal',p_account:null,p_amount:null,p_date:date,p_description:'Reversión sintética',p_reverses:first.data});if(reversal.error)throw Error('Falló reversión sintética');
 const reverted=await db.rpc('search_movements',{...filters,p_kind:null,p_text:null,p_status:'reversal'});if(reverted.error)throw Error('Falló búsqueda de reversión');assert.equal(reverted.data.length,1);assert.equal(reverted.data[0].id,reversal.data);
 const restored=await db.from('entries').select('amount_cop').eq('workspace_id',w.data);assert.equal(restored.data?.length,2);assert.equal(restored.data.reduce((s,x)=>s+Number(x.amount_cop),0),0);
 const hidden=await b.schema('finanza_core').from('operation_details').select('operation_id').eq('operation_id',first.data);assert.equal(hidden.data?.length,0);
 const cross=await b.schema('finanza_core').rpc('search_movements',filters);assert.equal(cross.data?.length,0);
 const noAnon=await anon.schema('finanza_core').rpc('post_detailed_movement',args);assert.ok(noAnon.error);
 const write=await db.from('operation_details').update({notes:'alterado'}).eq('operation_id',first.data);assert.ok(write.error);
 console.log('OK: relaciones, filtros combinados, concurrencia, idempotencia y aislamiento Cloud con datos sintéticos.');
}finally{await Promise.all([a.auth.signOut(),b.auth.signOut()])}
