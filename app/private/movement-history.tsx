"use client";

import {createBrowserClient} from '@supabase/ssr';
import {Fragment, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDownLeft, ArrowUpRight, RotateCcw, Search, SlidersHorizontal, Trash2} from 'lucide-react';
import {appConfig} from '../../lib/config';

type Movement={id:string;kind:string;description:string;occurred_on:string;created_at:string;reverses_id:string|null};
type Entry={id:string;operation_id?:string;account_id:string;amount_cop:number};
type ReceiptLine={position:number;description:string;quantity:number;amount_cop:number};
type Option={id:string;name:string};
const labels:Record<string,string>={income:'Ingreso',expense:'Gasto',transfer:'Transferencia',opening:'Saldo inicial',adjustment_in:'Ajuste positivo',adjustment_out:'Ajuste negativo',loan_received:'Préstamo recibido',loan_given:'Dinero prestado',loan_repayment:'Cobro de préstamo',debt_payment:'Abono a deuda',reversal:'Reversión',card_purchase:'Compra con tarjeta',card_payment:'Pago de tarjeta'};
const money=new Intl.NumberFormat(appConfig.locale,{style:'currency',currency:appConfig.currency,maximumFractionDigits:0});
const pageSize=20;
function periodRange(period:'day'|'week'|'month'|'year'){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const [y,m,d]=today.split('-').map(Number);const now=new Date(Date.UTC(y,m-1,d));let start:Date,end:Date;
 if(period==='day'){start=now;end=now}else if(period==='week'){const dow=(now.getUTCDay()+6)%7;start=new Date(Date.UTC(y,m-1,d-dow));end=new Date(Date.UTC(y,m-1,d-dow+6))}else if(period==='month'){start=new Date(Date.UTC(y,m-1,1));end=new Date(Date.UTC(y,m,0))}else{start=new Date(Date.UTC(y,0,1));end=new Date(Date.UTC(y,11,31))}
 return [start.toISOString().slice(0,10),end.toISOString().slice(0,10)] as const;
}
function displayDate(value:string){const parts=value.split('-');return parts.length===3?`${parts[2]}/${parts[1]}/${parts[0]}`:value;}

function GoalExpenses({client,workspace,start,end,search,status}:{client:ReturnType<typeof createBrowserClient>;workspace:string;start:string;end:string;search:string;status:string}){
 const [rows,setRows]=useState<{id:string;description:string;amount_cop:number;occurred_on:string;reversed_at:string|null}[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[limit,setLimit]=useState(20);
 const key=useRef<{id:string;value:string}|null>(null);
 useEffect(()=>{const refresh=()=>setRevision(n=>n+1);window.addEventListener('finanza:refresh',refresh);return()=>window.removeEventListener('finanza:refresh',refresh)},[]);
 useEffect(()=>{let active=true;async function load(){if(!workspace)return;let q=client.schema('finanza_core').from('savings_goal_expenses').select('id,description,amount_cop,occurred_on,reversed_at').eq('workspace_id',workspace).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}).limit(limit+1);if(start)q=q.gte('occurred_on',start);if(end)q=q.lte('occurred_on',end);if(search)q=q.ilike('description',`%${search.replace(/[\\%_]/g,'\\$&')}%`);if(status==='active')q=q.is('reversed_at',null);if(status==='reversed')q=q.not('reversed_at','is',null);const result=await q;if(!active)return;if(result.error){setRows([]);setError(['42P01','PGRST205'].includes(result.error.code)?'':'No pudimos cargar los gastos desde metas.');return}setError('');setRows(result.data||[])}void load();return()=>{active=false}},[client,workspace,start,end,search,status,revision,limit]);
 async function reverse(row:{id:string;description:string}){if(busy||!window.confirm(`¿Revertir «${row.description}»? El dinero regresará al ahorro de la meta y el gasto se retirará del dashboard. No se modifican tus cuentas.`))return;if(key.current?.id!==row.id)key.current={id:row.id,value:crypto.randomUUID()};setBusy(true);setError('');try{const result=await client.schema('finanza_core').rpc('reverse_goal_savings_expense',{p_workspace:workspace,p_expense:row.id,p_key:key.current.value});if(result.error){setError('No se pudo revertir el gasto. Vuelve a intentarlo.');return}key.current=null;window.dispatchEvent(new Event('finanza:refresh'))}catch{setError('No se pudo confirmar la reversión. Vuelve a intentarlo.')}finally{setBusy(false)}}
 return <>{error&&<p className="fin-alert" role="alert">{error}</p>}{rows.length>0&&<section aria-label="Gastos desde metas"><h3>Gastos desde metas</h3><ul className="fin-list">{rows.slice(0,limit).map(row=><li key={row.id}><span className="fin-list-icon"><ArrowUpRight size={18}/></span><span><strong>{row.description}</strong><small>{displayDate(row.occurred_on)} · {row.reversed_at?'Revertido':'Retiro de ahorro'}</small></span><strong className="fin-amt-expense">−{money.format(Number(row.amount_cop))}</strong>{!row.reversed_at&&<button type="button" className="fin-movement-remove" aria-label={`Revertir ${row.description}`} title="Revertir gasto" disabled={busy} onClick={()=>void reverse(row)}><Trash2 size={17}/></button>}</li>)}</ul>{rows.length>limit&&<button type="button" className="fin-detail-btn" onClick={()=>setLimit(n=>n+20)}>Ver más gastos</button>}</section>}</>;
}

export function MovementHistory({url,publicKey}:{url:string;publicKey:string}) {
 const client=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
 const [page,setPage]=useState(0),[kind,setKind]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[query,setQuery]=useState(''),[search,setSearch]=useState('');
 const [account,setAccount]=useState(''),[category,setCategory]=useState(''),[contact,setContact]=useState(''),[status,setStatus]=useState('');
 const [accounts,setAccounts]=useState<Option[]>([]),[categories,setCategories]=useState<Option[]>([]),[contacts,setContacts]=useState<Option[]>([]),[advanced,setAdvanced]=useState(false),[lineItemsAvailable,setLineItemsAvailable]=useState(false);
 const [workspaceId,setWorkspaceId]=useState(''),[reversing,setReversing]=useState(false),[notice,setNotice]=useState('');
 const reverseKey=useRef<{id:string;key:string}|null>(null);
 const [rows,setRows]=useState<Movement[]>([]),[rowAmounts,setRowAmounts]=useState<Record<string,number>>({}),[rowAccounts,setRowAccounts]=useState<Record<string,string[]>>({}),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [selected,setSelected]=useState<string|null>(null),[entries,setEntries]=useState<Entry[]|null>(null),[names,setNames]=useState<Record<string,string>>({});
 const [related,setRelated]=useState<{description:string;occurred_on:string}|null>(null);
 const [lineItemOperationIds,setLineItemOperationIds]=useState<Set<string>>(new Set()),[receiptLines,setReceiptLines]=useState<ReceiptLine[]>([]);
 const [reversedIds,setReversedIds]=useState<Set<string>|null>(null);
 const request=useRef(0),detailRequest=useRef(0);
 const load=useCallback(async()=>{
  const version=++request.current;setLoading(true);setError('');setSelected(null);setReversedIds(null);const db=client.schema('finanza_core');
  const workspace=await db.from('workspaces').select('id').order('created_at').limit(1);
  if(version!==request.current)return;
  if(workspace.error){setError('No fue posible cargar el espacio financiero.');setLoading(false);return;}
  if(!workspace.data?.length){setRows([]);setRowAmounts({});setMore(false);setLineItemOperationIds(new Set());setLoading(false);return;}
  const wid=workspace.data[0].id;setWorkspaceId(wid);
  const [ac,ca,co,detail,lineSupport]=await Promise.all([db.from('accounts').select('id,name').eq('workspace_id',wid).order('name').limit(1000),db.from('categories').select('id,name').eq('workspace_id',wid).order('name').limit(1000),db.from('contacts').select('id,name').eq('workspace_id',wid).order('name').limit(1000),db.from('operation_details').select('operation_id').limit(0),db.from('operation_line_items').select('operation_id').limit(0)]);
  if(version!==request.current)return;const ready=!ac.error&&!ca.error&&!co.error&&!detail.error;setAdvanced(ready);setLineItemsAvailable(!lineSupport.error);setLineItemOperationIds(new Set());setAccounts(ac.data||[]);setCategories(ca.data||[]);setContacts(co.data||[]);
  if(!ready&&(account||category||contact||status)){setRows([]);setRowAmounts({});setError('No fue posible aplicar todos los filtros. Vuelve a cargar el historial.');setLoading(false);return;}

  let nextRows: Movement[] = [];
  let hasMore = false;
  if(ready){
   const result=await db.rpc('search_movements',{p_workspace:wid,p_kind:kind||null,p_from:start||null,p_to:end||null,p_text:search||null,p_account:account||null,p_category:category||null,p_contact:contact||null,p_status:status||null,p_limit:pageSize+1,p_offset:page*pageSize});
   if(version!==request.current)return;
   if(result.error){setRows([]);setRowAmounts({});setError('No fue posible cargar los filtros del historial.');setLoading(false);return;}
   nextRows=(result.data||[]).slice(0,pageSize) as Movement[];
   hasMore=(result.data||[]).length>pageSize;
  }else{
   let q=db.from('operations').select('id,kind,description,occurred_on,created_at,reverses_id,entries!inner(amount_cop)').eq('workspace_id',wid).neq('entries.amount_cop',0).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}).order('id',{ascending:false}).range(page*pageSize,page*pageSize+pageSize);
   if(kind)q=q.eq('kind',kind);if(start)q=q.gte('occurred_on',start);if(end)q=q.lte('occurred_on',end);
   if(search)q=q.ilike('description',`%${search.replace(/[\\%_]/g,'\\$&')}%`);
   const result=await q;if(version!==request.current)return;
   if(result.error){setRows([]);setRowAmounts({});setError('No fue posible cargar los movimientos. Inténtalo de nuevo.');setLoading(false);return;}
   nextRows=(result.data||[]).slice(0,pageSize) as Movement[];
   hasMore=(result.data||[]).length>pageSize;
  }

  const amountsMap: Record<string, number> = {};
  const accountMap: Record<string, string[]> = {};
  const accountNames=new Map((ac.data||[]).map(a=>[a.id,a.name]));
  if (nextRows.length > 0) {
    const ids = nextRows.map((r) => r.id);
    const ent = await db.from('entries').select('operation_id,account_id,amount_cop').in('operation_id', ids);
    if (version !== request.current) return;
    if (ent.error) {setRows([]);setRowAmounts({});setError('No fue posible cargar los valores de los movimientos. Inténtalo de nuevo.');setLoading(false);return;}
    if (ent.data) {
      for (const row of nextRows) {
        const list = (ent.data as { operation_id: string; account_id: string; amount_cop: number }[]).filter((e) => e.operation_id === row.id);
        accountMap[row.id]=[...new Set(list.map(e=>accountNames.get(e.account_id)||'Cuenta no disponible'))];
        if (row.kind === 'transfer' || row.kind === 'card_payment') {
          amountsMap[row.id] = list.reduce((max, e) => Math.max(max, Math.abs(Number(e.amount_cop))), 0);
        } else {
          amountsMap[row.id] = list.reduce((sum, e) => sum + Number(e.amount_cop), 0);
        }
      }
    }
  }
  const itemizableRows=nextRows.filter(row=>row.kind==='income'||row.kind==='expense').map(row=>row.id);
  if(!lineSupport.error&&itemizableRows.length){const lines=await db.from('operation_line_items').select('operation_id').in('operation_id',itemizableRows);if(version!==request.current)return;if(!lines.error)setLineItemOperationIds(new Set((lines.data||[]).map(line=>line.operation_id)));}
  const candidates=nextRows.filter(r=>r.kind!=='reversal'&&r.kind!=='opening').map(r=>r.id);
  if(candidates.length){const reversed=await db.from('operations').select('reverses_id').eq('workspace_id',wid).in('reverses_id',candidates);if(version!==request.current)return;if(reversed.error){setError('No pudimos comprobar qué movimientos se pueden revertir.');setReversedIds(null)}else setReversedIds(new Set((reversed.data||[]).map(x=>x.reverses_id).filter((id):id is string=>typeof id==='string')))}else setReversedIds(new Set());
  setRows(nextRows);setRowAmounts(amountsMap);setRowAccounts(accountMap);setMore(hasMore);setLoading(false);
 },[client,page,kind,start,end,search,account,category,contact,status]);
 useEffect(()=>{void load();const refresh=()=>void load();window.addEventListener('finanza:refresh',refresh);return()=>{++request.current;++detailRequest.current;window.removeEventListener('finanza:refresh',refresh)}},[load]);
 async function showDetail(row:Movement){
  if(selected===row.id){++detailRequest.current;setSelected(null);return}const version=++detailRequest.current;setSelected(row.id);setEntries(null);setNames({});setRelated(null);setReceiptLines([]);setError('');
  const db=client.schema('finanza_core');const result=await db.from('entries').select('id,account_id,amount_cop').eq('operation_id',row.id).order('id');
  if(version!==detailRequest.current)return;if(result.error){setError('No fue posible cargar el detalle del movimiento.');return}
  if(lineItemsAvailable&&lineItemOperationIds.has(row.id)){const lineResult=await db.from('operation_line_items').select('position,description,quantity,amount_cop').eq('operation_id',row.id).order('position');if(version!==detailRequest.current)return;if(lineResult.error){setError('No fue posible cargar los productos de esta factura.');return}setReceiptLines((lineResult.data||[]) as ReceiptLine[])}
  const records=(result.data||[]) as Entry[];const ids=[...new Set(records.map(e=>e.account_id))];
  if(ids.length){const accounts=await db.from('accounts').select('id,name').in('id',ids);if(version!==detailRequest.current)return;if(accounts.error){setError('No fue posible cargar las cuentas del movimiento.');return}setNames(Object.fromEntries((accounts.data||[]).map(a=>[a.id,a.name])))}
  const linked=await (row.reverses_id?db.from('operations').select('description,occurred_on').eq('id',row.reverses_id):db.from('operations').select('description,occurred_on').eq('reverses_id',row.id)).maybeSingle();
  if(version!==detailRequest.current)return;if(linked.error){setError('No fue posible comprobar la reversión asociada.');return}setRelated(linked.data);setEntries(records);
 }
 async function reverseMovement(row:Movement){
  if(reversing||!workspaceId||row.kind==='reversal'||row.kind==='opening'||!reversedIds||reversedIds.has(row.id))return;
  if(!window.confirm(`¿Revertir «${row.description}»? Se ajustarán los saldos y, si corresponde, el pago volverá a quedar pendiente. El movimiento y su reversión quedarán en el historial.`))return;
  if(reverseKey.current?.id!==row.id)reverseKey.current={id:row.id,key:crypto.randomUUID()};
  setReversing(true);setNotice('');setError('');
  try{const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const result=await client.schema('finanza_core').rpc('post_operation',{p_workspace:workspaceId,p_key:reverseKey.current.key,p_kind:'reversal',p_account:null,p_amount:null,p_date:date,p_description:`Reversión: ${row.description}`.slice(0,500),p_destination:null,p_obligation:null,p_interest:0,p_reverses:row.id});if(result.error){setError('No se pudo revertir el movimiento. Revisa los pagos posteriores o vuelve a intentar.');return}reverseKey.current=null;setNotice('Movimiento revertido; los saldos se actualizaron.');window.dispatchEvent(new Event('finanza:refresh'))}catch{setError('No se pudo confirmar la reversión. Reintenta para comprobar el resultado.')}finally{setReversing(false)}
 }
 function resetPage(fn:()=>void){setPage(0);fn()}
 const hasFilters=Boolean(kind||start||end||search||account||category||contact||status);
 const clearFilters=()=>{setPage(0);setKind('');setStart('');setEnd('');setQuery('');setSearch('');setAccount('');setCategory('');setContact('');setStatus('');};
 return <section className="fin-panel fin-history" aria-label="Historial financiero">
  <div className="fin-history-head">
   <div>
    <span className="fin-eyebrow">MI DINERO</span>
    <h2>Movimientos</h2>
    <p>Consulta las operaciones guardadas en tu espacio.</p>
   </div>
  </div>
  <div className="fin-history-periods" role="group" aria-label="Filtrar movimientos por período">{([['day','Hoy'],['week','Semana'],['month','Mes'],['year','Año']] as const).map(([period,label])=>{const [from,to]=periodRange(period);return <button type="button" key={period} aria-pressed={start===from&&end===to} onClick={()=>resetPage(()=>{setStart(from);setEnd(to)})}>{label}</button>})}<button type="button" aria-pressed={!start&&!end} onClick={()=>resetPage(()=>{setStart('');setEnd('')})}>Todos</button></div>
  <details className="fin-history-filters">
  <summary><SlidersHorizontal size={16}/><span>Buscar y filtrar</span>{hasFilters&&<span className="fin-filters-active">Filtros activos</span>}</summary>
  <form className="fin-search-row" onSubmit={e=>{e.preventDefault();resetPage(()=>setSearch(query.trim()))}}>
   <label className="fin-search-field">
    <span className="sr-only">Buscar concepto</span>
    <Search size={16}/>
    <input value={query} onChange={e=>setQuery(e.target.value)} maxLength={120} placeholder="Buscar concepto o descripción…"/>
   </label>
   <button type="submit" className="fin-primary">Buscar</button>
   {hasFilters&&<button type="button" className="fin-lock-btn-secondary" onClick={clearFilters}><RotateCcw size={15}/><span>Limpiar</span></button>}
  </form>

  <div className="fin-filters-grid">
   <label>Tipo<select value={kind} onChange={e=>resetPage(()=>setKind(e.target.value))}><option value="">Todos</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <label>Desde<input type="date" value={start} max={end||undefined} onChange={e=>resetPage(()=>setStart(e.target.value))}/></label>
   <label>Hasta<input type="date" value={end} min={start||undefined} onChange={e=>resetPage(()=>setEnd(e.target.value))}/></label>
   {advanced&&<>
    <label>Cuenta<select value={account} onChange={e=>resetPage(()=>setAccount(e.target.value))}><option value="">Todas</option>{accounts.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <label>Categoría<select value={category} onChange={e=>resetPage(()=>setCategory(e.target.value))}><option value="">Todas</option>{categories.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <label>Contacto<select value={contact} onChange={e=>resetPage(()=>setContact(e.target.value))}><option value="">Todos</option>{contacts.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <label>Estado<select value={status} onChange={e=>resetPage(()=>setStatus(e.target.value))}><option value="">Todos</option><option value="active">Vigente</option><option value="reversed">Revertido</option><option value="reversal">Reversión</option></select></label>
   </>}
  </div>
  {!advanced&&<p className="fin-muted"><small>Los filtros por cuenta, categoría, contacto y estado aún no están disponibles en este entorno.</small></p>}
  </details>

  {error&&<p className="fin-alert" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {loading?<p className="fin-loading" role="status">Cargando movimientos…</p>:rows.length===0?<div className="fin-empty"><p>No hay movimientos de cuentas para esta búsqueda.</p></div>:<div className="fin-table-wrap">
   <table className="fin-table">
    <thead>
     <tr>
      <th>Fecha</th>
      <th>Concepto</th>
      <th>Tipo</th>
      <th className="is-right">Valor</th>
      <th className="is-right">Acciones</th>
     </tr>
    </thead>
    <tbody>
     {rows.map(row=>{
      const amt=rowAmounts[row.id];
      const hasAmt=typeof amt==='number'&&!Number.isNaN(amt);
      const tone=row.kind==='income'?'income':row.kind==='expense'?'expense':'neutral';
      const accountLabel=rowAccounts[row.id]?.join(' · ')||'Cuenta no disponible';
      const showExtraDetail=['transfer','card_payment','reversal'].includes(row.kind)||Boolean(reversedIds?.has(row.id))||lineItemOperationIds.has(row.id);
      return <Fragment key={row.id}>
       <tr className={selected===row.id?'is-expanded':''}>
        <td data-label="Fecha" className="fin-table-date"><time dateTime={row.occurred_on}>{displayDate(row.occurred_on)}</time></td>
        <td data-label="Concepto">
         <div className="fin-table-concept">
          <span className={`fin-table-dot is-${tone}`}>{tone==='income'?<ArrowDownLeft size={14}/>:<ArrowUpRight size={14}/>}</span>
          <div>
           <strong>{row.description}</strong>
           <small className="fin-movement-account">{accountLabel}</small>
           {row.reverses_id&&<small className="fin-muted">Reversión</small>}
          </div>
         </div>
        </td>
        <td data-label="Tipo"><span className={`fin-tag is-${tone}`}>{labels[row.kind]||row.kind}</span></td>
        <td data-label="Valor" className={`is-right fin-money ${tone==='income'?'fin-amt-in':tone==='expense'?'fin-amt-expense':'fin-amt-out'}`}>{hasAmt?`${amt>0?'+':''}${money.format(amt)}`:'—'}</td>
        <td data-label="Detalle" className="is-right">
         <div className="fin-movement-actions">{showExtraDetail&&<button type="button" className="fin-detail-btn" aria-expanded={selected===row.id} onClick={()=>void showDetail(row)}>
          {selected===row.id?'Ocultar':'Ver detalle'}
         </button>}{row.kind!=='opening'&&row.kind!=='reversal'&&reversedIds&&!reversedIds.has(row.id)&&<button type="button" className="fin-movement-remove" aria-label={`Revertir ${row.description}`} title="Revertir movimiento" disabled={reversing} onClick={()=>void reverseMovement(row)}><Trash2 size={17}/></button>}</div>
        </td>
       </tr>
       {selected===row.id&&<tr className="fin-table-detail-row"><td colSpan={5}>
        {entries===null?<small>Cargando detalle…</small>:<div className="fin-detail-pills">
         {receiptLines.length>0&&<div className="fin-receipt-detail"><strong>Productos de la factura</strong><div className="fin-receipt-list">{receiptLines.map(line=>{const lineTotal=Number(line.amount_cop),unitPrice=Math.round(lineTotal/line.quantity);return <div className="fin-receipt-item" key={line.position}><span className="fin-receipt-quantity">{line.quantity}<small>un.</small></span><div className="fin-receipt-product"><b>{line.description}</b><small>Subtotal · {money.format(lineTotal)}</small></div><div className="fin-receipt-unit"><small>{lineTotal%line.quantity===0?'Unitario':'Unitario aprox.'}</small><b className="fin-money">{money.format(unitPrice)}</b></div></div>})}</div><footer><span>Total de la factura</span><b className="fin-money">{money.format(receiptLines.reduce((sum,line)=>sum+Number(line.amount_cop),0))}</b></footer></div>}
         {['transfer','card_payment'].includes(row.kind)&&entries.map(entry=><span key={entry.id}>{names[entry.account_id]||'Cuenta'}: <b className="fin-money">{money.format(Number(entry.amount_cop))}</b></span>)}
         {related&&<span>{row.reverses_id?'Operación original':'Revertida por'}: <b>{related.description} · {displayDate(related.occurred_on)}</b></span>}
        </div>}
       </td></tr>}
      </Fragment>;
     })}
    </tbody>
   </table>
  </div>}

  {page===0&&(!kind||kind==='expense')&&!account&&!category&&!contact&&status!=='reversal'&&<GoalExpenses client={client} workspace={workspaceId} start={start} end={end} search={search} status={status}/>}
  <div className="fin-pagination">
   <button type="button" className="fin-lock-btn-secondary" disabled={page===0||loading} onClick={()=>setPage(p=>p-1)}>Anterior</button>
   <span>Página {page+1}</span>
   <button type="button" className="fin-lock-btn-secondary" disabled={!more||loading} onClick={()=>setPage(p=>p+1)}>Siguiente</button>
  </div>
 </section>;
}
