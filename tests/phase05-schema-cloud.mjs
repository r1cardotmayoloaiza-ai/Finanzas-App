// Comprobación de lectura en finanza-dev; no crea ni modifica registros.
import {createClient} from '@supabase/supabase-js';import assert from 'node:assert/strict';
const e=process.env;if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const c=createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
try{const login=await c.auth.signInWithPassword({email:e.FINANZA_TEST_EMAIL_A,password:e.FINANZA_TEST_PASSWORD_A});if(login.error)throw Error('Error de autenticación sintética');
 const result=await c.schema('finanza_internal05').rpc('post_detailed_movement',{});assert.equal(result.error?.code,'PGRST106','El esquema interno no debe estar expuesto a Data API');
 console.log('OK: Data API rechaza el esquema interno con PGRST106.');
}finally{await c.auth.signOut()}
