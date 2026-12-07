// Crea y conserva exclusivamente registros sintéticos en finanza-dev.
import {createClient} from '@supabase/supabase-js';
import assert from 'node:assert/strict';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const mk=()=>createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const a=mk(),b=mk();
try{
 for(const [client,suffix] of [[a,'A'],[b,'B']]){const r=await client.auth.signInWithPassword({email:e[`FINANZA_TEST_EMAIL_${suffix}`],password:e[`FINANZA_TEST_PASSWORD_${suffix}`]});if(r.error)throw Error(`No se pudo iniciar el usuario ${suffix}`)}
 const x=a.schema('finanza_core'),y=b.schema('finanza_core');
 const wa=await x.rpc('create_workspace',{p_name:'Prueba sintética Fase 05 A'}),wb=await y.rpc('create_workspace',{p_name:'Prueba sintética Fase 05 B'});
 if(wa.error||wb.error)throw Error('No se pudieron crear los espacios');
 const contact=await x.rpc('create_contact',{p_workspace:wa.data,p_name:'Contacto sintético'});if(contact.error)throw Error('No se pudo crear contacto');
 const category=await x.rpc('create_category',{p_workspace:wa.data,p_name:'Categoría sintética',p_kind:'expense'});if(category.error)throw Error('No se pudo crear categoría');
 const obligation=await x.rpc('create_obligation',{p_workspace:wa.data,p_kind:'receivable',p_description:'Cobro sintético',p_contact:contact.data});if(obligation.error)throw Error('No se pudo vincular contacto');
 const own=await x.from('obligations').select('contact_id').eq('id',obligation.data).single();assert.equal(own.data?.contact_id,contact.data);
 const cross=await y.rpc('create_obligation',{p_workspace:wb.data,p_kind:'payable',p_description:'Prueba cruzada',p_contact:contact.data});assert.ok(cross.error,'Se rechaza contacto de otro propietario');
 const hidden=await y.from('contacts').select('id').eq('id',contact.data);assert.equal(hidden.data?.length,0);
 const second=await x.rpc('create_workspace',{p_name:'Prueba sintética Fase 05 segundo espacio'});if(second.error)throw Error('No se pudo crear segundo espacio');
 const crossSpace=await x.rpc('create_obligation',{p_workspace:second.data,p_kind:'receivable',p_description:'Prueba entre espacios',p_contact:contact.data});assert.ok(crossSpace.error,'Se rechaza contacto de otro espacio');
 console.log('OK: creación de categoría y contacto, vínculo con obligación y aislamiento entre usuarios y espacios. Datos sintéticos conservados.');
}finally{await Promise.all([a.auth.signOut(),b.auth.signOut()])}
