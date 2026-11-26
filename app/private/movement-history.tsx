"use client";

import {createBrowserClient} from '@supabase/ssr';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {appConfig} from '../../lib/config';

type Movement={id:string;kind:string;description:string;occurred_on:string;reverses_id:string|null};
type Entry={id:string;account_id:string;amount_cop:number};
const labels:Record<string,string>={income:'Ingreso',expense:'Gasto',transfer:'Transferencia',opening:'Saldo inicial',adjustment_in:'Ajuste positivo',adjustment_out:'Ajuste negativo',loan_received:'Préstamo recibido',loan_given:'Dinero prestado',loan_repayment:'Cobro de préstamo',debt_payment:'Abono a deuda',reversal:'Reversión',card_purchase:'Compra con tarjeta',card_payment:'Pago de tarjeta'};
const money=new Intl.NumberFormat(appConfig.locale,{style:'currency',currency:appConfig.currency,maximumFractionDigits:0});
const pageSize=20;

export function MovementHistory({url,publicKey}:{url:string;publicKey:string}) {
 const client=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
 const [page,setPage]=useState(0),[kind,setKind]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[query,setQuery]=useState(''),[search,setSearch]=useState('');
 const [rows,setRows]=useState<Movement[]>([]),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [selected,setSelected]=useState<string|null>(null),[entries,setEntries]=useState<Entry[]|null>(null),[names,setNames]=useState<Record<string,string>>({});
 const [related,setRelated]=useState<{description:string;occurred_on:string}|null>(null);
 const request=useRef(0),detailRequest=useRef(0);
 const load=useCallback(async()=>{
  const version=++request.current;setLoading(true);setError('');setSelected(null);const db=client.schema('finanza_core');
  const workspace=await db.from('workspaces').select('id').order('created_at').limit(1);
  if(version!==request.current)return;
  if(workspace.error){setError('No fue posible cargar el espacio financiero.');setLoading(false);return;}
  if(!workspace.data?.length){setRows([]);setMore(false);setLoading(false);return;}
  let q=db.from('operations').select('id,kind,description,occurred_on,reverses_id').eq('workspace_id',workspace.data[0].id).order('occurred_on',{ascending:false}).order('id',{ascending:false}).range(page*pageSize,page*pageSize+pageSize);
  if(kind)q=q.eq('kind',kind);if(start)q=q.gte('occurred_on',start);if(end)q=q.lte('occurred_on',end);
  if(search)q=q.ilike('description',`%${search.replace(/[\\%_]/g,'\\$&')}%`);
  const result=await q;if(version!==request.current)return;
  if(result.error){setRows([]);setError('No fue posible cargar los movimientos. Inténtalo de nuevo.');}else{setRows((result.data||[]).slice(0,pageSize) as Movement[]);setMore((result.data||[]).length>pageSize)}setLoading(false);
 },[client,page,kind,start,end,search]);
 useEffect(()=>{void load();const refresh=()=>void load();window.addEventListener('finanza:refresh',refresh);return()=>{++request.current;++detailRequest.current;window.removeEventListener('finanza:refresh',refresh)}},[load]);
 async function showDetail(row:Movement){
  if(selected===row.id){++detailRequest.current;setSelected(null);return}const version=++detailRequest.current;setSelected(row.id);setEntries(null);setNames({});setRelated(null);setError('');
  const db=client.schema('finanza_core');const result=await db.from('entries').select('id,account_id,amount_cop').eq('operation_id',row.id).order('id');
  if(version!==detailRequest.current)return;if(result.error){setError('No fue posible cargar el detalle del movimiento.');return}
  const records=(result.data||[]) as Entry[];const ids=[...new Set(records.map(e=>e.account_id))];
  if(ids.length){const accounts=await db.from('accounts').select('id,name').in('id',ids);if(version!==detailRequest.current)return;if(accounts.error){setError('No fue posible cargar las cuentas del movimiento.');return}setNames(Object.fromEntries((accounts.data||[]).map(a=>[a.id,a.name])))}
  const linked=await (row.reverses_id?db.from('operations').select('description,occurred_on').eq('id',row.reverses_id):db.from('operations').select('description,occurred_on').eq('reverses_id',row.id)).maybeSingle();
  if(version!==detailRequest.current)return;if(linked.error){setError('No fue posible comprobar la reversión asociada.');return}setRelated(linked.data);setEntries(records);
 }
 function resetPage(fn:()=>void){setPage(0);fn()}
 return <section className="fin-panel" aria-label="Historial financiero"><span className="fin-eyebrow">MI DINERO</span><h2>Movimientos</h2><p>Consulta las operaciones guardadas en tu espacio.</p>
  <form className="fin-form" onSubmit={e=>{e.preventDefault();resetPage(()=>setSearch(query.trim()))}}><label>Buscar concepto<input value={query} onChange={e=>setQuery(e.target.value)} maxLength={120}/></label><button type="submit">Buscar</button></form>
  <div className="fin-two"><label>Tipo<select value={kind} onChange={e=>resetPage(()=>setKind(e.target.value))}><option value="">Todos</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Desde<input type="date" value={start} max={end||undefined} onChange={e=>resetPage(()=>setStart(e.target.value))}/></label><label>Hasta<input type="date" value={end} min={start||undefined} onChange={e=>resetPage(()=>setEnd(e.target.value))}/></label></div>
  <p><small>Los filtros por cuenta, categoría y contacto requieren integración adicional.</small></p>{error&&<p role="alert">{error}</p>}{loading?<p role="status">Cargando movimientos…</p>:rows.length===0?<p>No hay movimientos para esta búsqueda.</p>:<ul className="fin-list">{rows.map(row=><li key={row.id}><span><strong>{row.description}</strong><small>{labels[row.kind]||row.kind} · {row.occurred_on}{row.reverses_id?' · Reversión':''}</small>{selected===row.id&&(entries===null?<small>Cargando detalle…</small>:<span>{entries.map(entry=><small key={entry.id}>{names[entry.account_id]||'Cuenta'}: {money.format(Number(entry.amount_cop))}</small>)}{related&&<small>{row.reverses_id?'Operación original':'Revertida por'}: {related.description} · {related.occurred_on}</small>}</span>)}</span><button type="button" aria-expanded={selected===row.id} onClick={()=>void showDetail(row)}>{selected===row.id?'Cerrar detalle':'Ver detalle'}</button></li>)}</ul>}
  <div><button type="button" disabled={page===0||loading} onClick={()=>setPage(p=>p-1)}>Anterior</button> <span>Página {page+1}</span> <button type="button" disabled={!more||loading} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>
 </section>;
}
