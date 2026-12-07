import {redirect} from 'next/navigation';
import {createSupabaseServer} from '../../lib/supabase/server';
import {AdminSubscriptions} from './subscriptions';
import '../private/private.css';
export const dynamic='force-dynamic';
export default async function AdminPage(){
 const client=await createSupabaseServer();const auth=await client.auth.getClaims();if(auth.error||!auth.data?.claims?.sub)redirect('/auth?error=acceso');
 const allowed=await client.schema('finanza_core').rpc('is_subscription_admin');
 if(allowed.error)return <main className="fin-admin-error"><h1>No pudimos verificar el acceso</h1><p>Comprueba que el SQL del panel administrativo esté instalado y vuelve a intentarlo.</p><a href="/private">Volver a FINANZA</a></main>;
 if(allowed.data!==true)return <main className="fin-admin-error"><h1>Acceso restringido</h1><p>Esta sección está reservada para administración.</p><a href="/private">Volver a FINANZA</a></main>;
 const [result,reports]=await Promise.all([client.schema('finanza_core').rpc('admin_subscription_list'),client.schema('finanza_core').rpc('admin_pending_payment_reports')]);
 if(result.error||!Array.isArray(result.data)||reports.error||!Array.isArray(reports.data))return <main className="fin-admin-error"><h1>No pudimos cargar las suscripciones</h1><p>Inténtalo nuevamente.</p><a href="/private">Volver a FINANZA</a></main>;
 return <AdminSubscriptions initial={result.data} initialReports={reports.data} url={process.env.NEXT_PUBLIC_SUPABASE_URL!} publicKey={(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!}/>;
}
