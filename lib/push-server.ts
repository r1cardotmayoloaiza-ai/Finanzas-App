import {createClient} from '@supabase/supabase-js';
import {authEnvironment} from './auth-environment';

export function pushServer(){
 const {url}=authEnvironment();
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret)throw new Error('Servicio de notificaciones no configurado');
 return createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}}).schema('finanza_core');
}
