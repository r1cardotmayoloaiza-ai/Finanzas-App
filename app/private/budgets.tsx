"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {BudgetActual} from './budget-actual';

const money=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
const currentMonth=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit'}).format(new Date());

export function Budgets({url,publicKey}:{url:string;publicKey:string}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);
 const [month,setMonth]=useState(currentMonth),[workspace,setWorkspace]=useState(''),[amount,setAmount]=useState<number|null>(null),[status,setStatus]=useState(''),[available,setAvailable]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const loadVersion=useRef(0);
 const load=useCallback(async()=>{
  const version=++loadVersion.current;
  setLoading(true);setStatus('');setAmount(null);setAvailable(false);
  const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
  if(version!==loadVersion.current)return;
  if(spaces.error){setStatus('No se pudo cargar tu espacio.');setLoading(false);return}
  const id=spaces.data?.[0]?.id as string|undefined;setWorkspace(id||'');
  if(!id){setStatus('Primero crea tu espacio financiero desde Inicio.');setLoading(false);return}
  const result=await db.from('monthly_budgets').select('amount_cop').eq('workspace_id',id).eq('month',`${month}-01`).maybeSingle();
  if(version!==loadVersion.current)return;
  if(result.error)setStatus('Presupuestos aún no está habilitado en esta base de datos.');else {setAvailable(true);setAmount(result.data?Number(result.data.amount_cop):null)}
  setLoading(false);
 },[db,month]);
 useEffect(()=>{void load();return()=>{++loadVersion.current}},[load]);
 async function save(form:FormData){
  const value=Number(form.get('amount'));if(!workspace||!Number.isSafeInteger(value)||value<1||value>9000000000000){setStatus('Escribe un valor entero válido en pesos.');return}
  setBusy(true);setStatus('');try{const result=await db.rpc('set_monthly_budget',{p_workspace:workspace,p_month:`${month}-01`,p_amount:value});if(result.error){setStatus('No se pudo guardar el presupuesto. Inténtalo de nuevo.');return}setAmount(value);setStatus('Presupuesto guardado.')}catch{setStatus('No se pudo confirmar el guardado. Inténtalo de nuevo.')}finally{setBusy(false)}
 }
 return <section className="fin-panel fin-budget"><span className="fin-eyebrow">PLANIFICA TU MES</span><h2>Tu presupuesto mensual</h2><p>Define cuánto planeas gastar. Este valor es una meta; no modifica tus cuentas ni tus movimientos.</p><label>Mes<input type="month" value={month} onChange={e=>setMonth(e.target.value)} disabled={busy} required/></label>{loading?<p className="fin-inline-loading" role="status">Cargando presupuesto…</p>:available&&<><p>{amount===null?'Aún no tienes un presupuesto para este mes.':<>Presupuesto del mes: <strong className="fin-money">{money.format(amount)}</strong></>}</p><BudgetActual url={url} publicKey={publicKey} workspace={workspace} month={month} budget={amount}/><form action={save} className="fin-form"><label>Valor mensual (COP)<input name="amount" type="number" min="1" max="9000000000000" step="1" required defaultValue={amount??''} key={`${month}-${amount}`}/></label><button type="submit" disabled={busy||!workspace||!month}>{busy?'Guardando…':'Guardar presupuesto'}</button></form></>}{status&&<p role="status">{status}</p>}<p>Los presupuestos por categoría aún están pendientes.</p></section>;
}
