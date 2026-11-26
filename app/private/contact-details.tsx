"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useEffect,useMemo,useState} from 'react';
import {appConfig} from '../../lib/config';

type Contact={id:string;name:string};
type Obligation={id:string;description:string;kind:string};
type DebtEntry={operation_id:string;obligation_id:string;principal_cop:number};
type Movement={id:string;description:string;kind:string;occurred_on:string};
const money=new Intl.NumberFormat(appConfig.locale,{style:'currency',currency:appConfig.currency,maximumFractionDigits:0});
export function ContactDetails({url,publicKey}:{url:string;publicKey:string}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);
 const [workspace,setWorkspace]=useState(''),[contacts,setContacts]=useState<Contact[]>([]),[id,setId]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(0);
 const [revision,setRevision]=useState(0);
 const [obligations,setObligations]=useState<Obligation[]>([]),[entries,setEntries]=useState<DebtEntry[]>([]),[movements,setMovements]=useState<Movement[]|null>(null),[more,setMore]=useState(false),[message,setMessage]=useState('');
 const [payments,setPayments]=useState<Movement[]|null>(null);
 useEffect(()=>{let alive=true;async function load(){const w=await db.from('workspaces').select('id').order('created_at').limit(1);if(!alive)return;if(w.error){setMessage('No se pudo cargar el espacio.');return}if(!w.data?.length)return;const wid=w.data[0].id;setWorkspace(wid);const all:Contact[]=[];for(let offset=0;;offset+=500){const c=await db.from('contacts').select('id,name').eq('workspace_id',wid).eq('archived',false).order('id').range(offset,offset+499);if(!alive)return;if(c.error){setMessage('No se pudieron cargar todos los contactos.');return}all.push(...(c.data as Contact[]));if(c.data.length<500)break}setContacts(all.sort((a,b)=>a.name.localeCompare(b.name,'es')))}void load();const refresh=()=>{setRevision(n=>n+1);void load()};window.addEventListener('finanza:refresh',refresh);return()=>{alive=false;window.removeEventListener('finanza:refresh',refresh)}},[db]);
 useEffect(()=>{if(!id||!workspace)return;let alive=true;async function load(){setMessage('');setMovements(null);setPayments(null);setObligations([]);setEntries([]);
  const obligations:Obligation[]=[];const all:DebtEntry[]=[];
  for(let offset=0;;offset+=500){const o=await db.from('obligations').select('id,description,kind').eq('workspace_id',workspace).eq('contact_id',id).order('id').range(offset,offset+499);if(!alive)return;if(o.error){setMessage('No fue posible cargar todas las obligaciones del contacto.');return}obligations.push(...(o.data as Obligation[]));if(o.data.length<500)break}
  for(let batch=0;batch<obligations.length;batch+=100){const group=obligations.slice(batch,batch+100).map(x=>x.id);for(let offset=0;;offset+=500){const r=await db.from('obligation_entries').select('operation_id,obligation_id,principal_cop').eq('workspace_id',workspace).in('obligation_id',group).order('id').range(offset,offset+499);if(!alive)return;if(r.error){setMessage('No fue posible calcular todos los saldos.');return}all.push(...(r.data as DebtEntry[]));if(r.data.length<500)break}}
  setObligations(obligations);setEntries(all);
  const ids=[...new Set(all.map(x=>x.operation_id))],paid:Movement[]=[];
  for(let offset=0;offset<ids.length;offset+=100){const r=await db.from('operations').select('id,description,kind,occurred_on').eq('workspace_id',workspace).in('id',ids.slice(offset,offset+100)).in('kind',['loan_repayment','debt_payment']);if(!alive)return;if(r.error){setMessage('No fue posible cargar los abonos del contacto.');return}paid.push(...(r.data as Movement[]))}
  setPayments(paid.sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)).slice(0,20));
  const r=await db.rpc('search_movements',{p_workspace:workspace,p_contact:id,p_limit:21,p_offset:page*20});if(!alive)return;
  if(r.error){setMessage('El historial vinculado de ingresos y gastos aún no está disponible en este entorno.');return}setMovements((r.data||[]).slice(0,20) as Movement[]);setMore((r.data||[]).length>20);
 }void load();return()=>{alive=false}},[db,id,workspace,page,revision]);
 const selected=contacts.find(c=>c.id===id);const sum=(oid:string)=>entries.filter(x=>x.obligation_id===oid).reduce((s,x)=>s+BigInt(x.principal_cop),BigInt(0));
 return <section className="fin-panel" aria-label="Ficha de contactos"><span className="fin-eyebrow">MI DINERO</span><h2>Clientes, proveedores y contactos</h2><p>Consulta los registros guardados y sus obligaciones vinculadas.</p><label>Buscar contacto<input value={filter} onChange={e=>setFilter(e.target.value)}/></label><label>Contacto<select value={id} onChange={e=>{setId(e.target.value);setPage(0)}}><option value="">Selecciona un contacto</option>{contacts.filter(c=>c.name.toLocaleLowerCase('es').includes(filter.toLocaleLowerCase('es'))).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 {message&&<p role="status">{message}</p>}{selected&&<div><h3>{selected.name}</h3><p>La clasificación de cliente o proveedor y los datos de contacto adicionales aún no están disponibles.</p><h4>Obligaciones vinculadas</h4>{obligations.length===0?<p>{message?'No se pudo comprobar el saldo.':'Sin obligaciones vinculadas.'}</p>:<ul>{obligations.map(o=><li key={o.id}>{o.description} · {o.kind==='receivable'?'Por cobrar':'Por pagar'} · {money.format(sum(o.id))}</li>)}</ul>}<p>Los vencimientos todavía no están disponibles.</p><h4>Últimos abonos</h4><p>Consulta el historial para comprobar si alguno fue revertido.</p>{payments&&(payments.length===0?<p>No hay abonos registrados.</p>:<ul>{payments.map(p=><li key={p.id}>{p.occurred_on} · {p.description} · capital {money.format(entries.filter(e=>e.operation_id===p.id).reduce((s,e)=>s-BigInt(e.principal_cop),BigInt(0)))}</li>)}</ul>)}<h4>Ingresos y gastos relacionados</h4>{movements&&<>{movements.length===0?<p>No hay movimientos relacionados.</p>:<ul>{movements.map(m=><li key={m.id}>{m.occurred_on} · {m.description} · {m.kind}</li>)}</ul>}<button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</button> <span>Página {page+1}</span> <button disabled={!more} onClick={()=>setPage(p=>p+1)}>Siguiente</button></>}<p>Ventas, compras y documentos requieren integración adicional.</p></div>}</section>;
}
