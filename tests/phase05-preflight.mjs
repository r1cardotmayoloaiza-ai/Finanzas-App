// Comprobación de lectura; no muestra credenciales ni modifica datos.
import {createClient} from '@supabase/supabase-js';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino no autorizado');
const s=createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
try{const auth=await s.auth.signInWithPassword({email:e.FINANZA_TEST_EMAIL_A,password:e.FINANZA_TEST_PASSWORD_A});if(auth.error)throw Error('Falló el acceso sintético');
 for(const name of ['onboarding_preferences','operation_details']){const r=await s.schema('finanza_core').from(name).select('*').limit(0);console.log(`${name}: ${r.error?`no verificado (${r.error.code})`:'disponible mediante Data API'}`)}
}finally{await s.auth.signOut()}
