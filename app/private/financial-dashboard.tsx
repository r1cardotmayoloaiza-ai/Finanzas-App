"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Account = { id: string; name: string; kind: string };
type Entry = { account_id: string; amount_cop: number };
type Operation = { id: string; kind: string; description: string; occurred_on: string };
const format = new Intl.NumberFormat("es-CO", {style:"currency",currency:"COP",maximumFractionDigits:0});

export function FinancialDashboard({url, publicKey}: {url:string; publicKey:string}) {
  const supabase=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
  const [workspace,setWorkspace]=useState<string>(""); const [accounts,setAccounts]=useState<Account[]>([]); const [entries,setEntries]=useState<Entry[]>([]); const [operations,setOperations]=useState<Operation[]>([]);
  const [message,setMessage]=useState(""); const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false);
  const pendingMovement=useRef<{signature:string;key:string}|null>(null);
  const load=useCallback(async()=>{setLoading(true);setMessage("");const db=supabase.schema('finanza_core');
    const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
    if(spaces.error){setMessage('No fue posible cargar tu espacio. Inténtalo nuevamente.');setLoading(false);return;}
    const id=spaces.data?.[0]?.id as string|undefined; if(!id){setWorkspace('');setLoading(false);return;} setWorkspace(id);
    const [ac,op]=await Promise.all([db.from('accounts').select('id,name,kind').eq('workspace_id',id).eq('archived',false).order('name'),db.from('operations').select('id,kind,description,occurred_on').eq('workspace_id',id).order('created_at',{ascending:false}).limit(20)]);
    if(ac.error||op.error){setMessage('No fue posible cargar tus cuentas o movimientos.');setLoading(false);return;}
    const all:Entry[]=[]; let offset=0; let readError=false;
    while(true){const page=await db.from('entries').select('account_id,amount_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(page.error){readError=true;break;}all.push(...(page.data as Entry[]));if(page.data.length<500)break;offset+=500;}
    if(readError){setMessage('No fue posible calcular los saldos completos.');setLoading(false);return;}
    setAccounts(ac.data as Account[]);setOperations(op.data as Operation[]);setEntries(all);setLoading(false);
  },[supabase]);
  useEffect(()=>{void load();const handler=()=>void load();window.addEventListener('finanza:refresh',handler);return()=>window.removeEventListener('finanza:refresh',handler)},[load]);
  async function createWorkspace(){setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_workspace',{p_name:'Mis finanzas'});if(r.error)setMessage('No fue posible crear el espacio.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}
  async function createAccount(form:FormData){const name=String(form.get('name')||'').trim();if(!name)return;setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_account',{p_workspace:workspace,p_name:name,p_kind:'cash'});if(r.error)setMessage('No fue posible crear la cuenta.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}
  async function addMovement(form:FormData){const amount=Number(form.get('amount'));const description=String(form.get('description')||'').trim();const account=String(form.get('account')||'');const kind=String(form.get('kind')||'');if(!Number.isSafeInteger(amount)||amount<=0||!description||!account||!['income','expense'].includes(kind)){setMessage('Completa los datos con un valor entero positivo.');return;}setBusy(true);const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const signature=JSON.stringify([workspace,kind,account,amount,date,description]);if(pendingMovement.current?.signature!==signature)pendingMovement.current={signature,key:crypto.randomUUID()};const r=await supabase.schema('finanza_core').rpc('post_operation',{p_workspace:workspace,p_key:pendingMovement.current.key,p_kind:kind,p_account:account,p_amount:amount,p_date:date,p_description:description});if(r.error)setMessage('No se pudo registrar el movimiento. Comprueba tu conexión antes de reintentar.');else{pendingMovement.current=null;await load();}setBusy(false);}
  if(loading)return <p role="status">Cargando tus finanzas…</p>;
  return <div style={{display:'grid',gap:24}}>{message&&<p role="alert">{message}</p>}{!workspace?<section><h2>Comienza con tu espacio</h2><p>Crea un espacio para organizar tus cuentas.</p><button disabled={busy} onClick={createWorkspace}>Crear espacio</button></section>:<><section><h2>Mis cuentas</h2>{accounts.length===0?<p>Aún no tienes cuentas. Crea una para empezar.</p>:<ul>{accounts.map(a=><li key={a.id}>{a.name}: {format.format(entries.filter(e=>e.account_id===a.id).reduce((sum,e)=>sum+Number(e.amount_cop),0))}</li>)}</ul>}<form action={createAccount}><label>Nombre de cuenta <input name="name" required maxLength={120}/></label> <button disabled={busy}>Crear cuenta</button></form></section><section><h2>Registrar movimiento</h2><form action={addMovement} style={{display:'grid',gap:10,maxWidth:380}}><label>Tipo <select name="kind"><option value="expense">Gasto</option><option value="income">Ingreso</option></select></label><label>Descripción <input name="description" required maxLength={500}/></label><label>Valor en pesos <input name="amount" type="number" min="1" step="1" required/></label><label>Cuenta <select name="account" required defaultValue=""><option value="" disabled>Selecciona una cuenta</option>{accounts.filter(a=>a.kind!=='credit_card').map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label><button disabled={busy||accounts.length===0}>Guardar movimiento</button></form></section><section><h2>Últimos movimientos</h2>{operations.length===0?<p>No hay movimientos registrados.</p>:<ul>{operations.map(o=><li key={o.id}>{o.occurred_on} · {o.description} · {o.kind}</li>)}</ul>}</section></>}</div>;
}
