"use client";

import {createBrowserClient} from '@supabase/ssr';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDownLeft,ArrowLeft,ArrowUpRight,Plus,Wallet} from 'lucide-react';
import {appConfig} from '../../lib/config';
import {accountBalances,accountOperationAmounts,orderAccountOperations} from '../../lib/account-activity.mjs';
import {BankLogo,detectBankBrand} from './bank-logo';

type Account={id:string;name:string;kind:string};
type Entry={id:string;account_id:string;operation_id:string;amount_cop:number};
type Operation={id:string;kind:string;description:string;occurred_on:string;created_at:string};
const kinds:Record<string,string>={cash:'Efectivo',bank:'Cuenta bancaria',wallet:'Billetera digital',credit_card:'Tarjeta de crédito'};
const labels:Record<string,string>={income:'Ingreso',expense:'Gasto',transfer:'Transferencia',opening:'Saldo inicial',adjustment_in:'Ajuste positivo',adjustment_out:'Ajuste negativo',loan_received:'Préstamo recibido',loan_given:'Dinero prestado',loan_repayment:'Abono recibido',debt_payment:'Abono a deuda',reversal:'Reversión',card_purchase:'Compra con tarjeta',card_payment:'Pago de tarjeta'};
const money=new Intl.NumberFormat(appConfig.locale,{style:'currency',currency:appConfig.currency,maximumFractionDigits:0});

export function AccountsView({url,publicKey,onRegister}:{url:string;publicKey:string;onRegister:(kind:'income'|'expense',accountId:string)=>void}){
 const client=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
 const [workspace,setWorkspace]=useState(''),[accounts,setAccounts]=useState<Account[]>([]),[entries,setEntries]=useState<Entry[]>([]);
 const [selected,setSelected]=useState(''),[history,setHistory]=useState<Operation[]>([]),[historyBusy,setHistoryBusy]=useState(false),[historyError,setHistoryError]=useState(''),[limit,setLimit]=useState(20);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const version=useRef(0),historyVersion=useRef(0),createLock=useRef(false);
 const load=useCallback(async()=>{
  const current=++version.current;setLoading(true);setError('');const db=client.schema('finanza_core');
  try{
   const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
   if(spaces.error)throw spaces.error;const wid=spaces.data?.[0]?.id as string|undefined;
   if(!wid){if(current===version.current){setWorkspace('');setAccounts([]);setEntries([]);}return;}
   const allAccounts:Account[]=[],allEntries:Entry[]=[];
   for(let offset=0;;offset+=500){const p=await db.from('accounts').select('id,name,kind').eq('workspace_id',wid).eq('archived',false).order('id').range(offset,offset+499);if(p.error)throw p.error;allAccounts.push(...p.data);if(p.data.length<500)break;}
   for(let offset=0;;offset+=500){const p=await db.from('entries').select('id,account_id,operation_id,amount_cop').eq('workspace_id',wid).order('id').range(offset,offset+499);if(p.error)throw p.error;allEntries.push(...p.data);if(p.data.length<500)break;}
   if(current!==version.current)return;setWorkspace(wid);setAccounts(allAccounts);setEntries(allEntries);setSelected(old=>allAccounts.some(a=>a.id===old)?old:'');
  }catch{if(current===version.current){setWorkspace('');setError('No pudimos cargar tus cuentas y saldos completos. Inténtalo de nuevo.');}}
  finally{if(current===version.current)setLoading(false);}
 },[client]);
 useEffect(()=>{void load();const refresh=()=>void load();window.addEventListener('finanza:refresh',refresh);return()=>{++version.current;window.removeEventListener('finanza:refresh',refresh)};},[load]);
 useEffect(()=>{
  const current=++historyVersion.current;if(!selected||!workspace){setHistory([]);return;}
  const ids=[...new Set(entries.filter(e=>e.account_id===selected).map(e=>e.operation_id))];setLimit(20);setHistoryBusy(true);setHistoryError('');
  (async()=>{try{const ops:Operation[]=[];for(let i=0;i<ids.length;i+=100){const result=await client.schema('finanza_core').from('operations').select('id,kind,description,occurred_on,created_at').eq('workspace_id',workspace).in('id',ids.slice(i,i+100));if(result.error)throw result.error;ops.push(...result.data);}if(current!==historyVersion.current)return;if(ops.length!==ids.length)throw new Error('incomplete');setHistory(orderAccountOperations(ops));}catch{if(current===historyVersion.current){setHistory([]);setHistoryError('No pudimos cargar el historial completo de esta cuenta.');}}finally{if(current===historyVersion.current)setHistoryBusy(false);}})();
  return()=>{++historyVersion.current;};
 },[selected,workspace,entries,client]);
 const sums=useMemo(()=>accountBalances(entries),[entries]);
 const amounts=useMemo(()=>accountOperationAmounts(entries,selected),[entries,selected]);
 const account=accounts.find(a=>a.id===selected);
 async function createAccount(form:FormData){if(createLock.current)return;const name=String(form.get('name')||'').trim(),kind=String(form.get('account_kind')||'');if(!workspace||!name||!['cash','bank','wallet','credit_card'].includes(kind))return;createLock.current=true;setBusy(true);try{const result=await client.schema('finanza_core').rpc('create_account',{p_workspace:workspace,p_name:name,p_kind:kind});if(result.error){setError('No pudimos crear la cuenta. Inténtalo nuevamente.');return;}window.dispatchEvent(new Event('finanza:refresh'));}catch{setError('No se pudo confirmar la creación. Revisa tus cuentas antes de reintentar.');}finally{createLock.current=false;setBusy(false);}}
 async function archiveAccount(){if(!account||busy)return;if(!window.confirm(`¿Quitar la cuenta «${account.name}»? Debe tener saldo cero y no tener bolsillos activos. Su historial se conservará.`))return;setBusy(true);setError('');try{const r=await client.schema('finanza_core').rpc('archive_empty_account',{p_workspace:workspace,p_account:account.id});if(r.error){setError(r.error.message?.includes('saldo cero')?'La cuenta debe tener saldo cero antes de quitarla.':r.error.message?.includes('bolsillos vinculados')?'Primero quita o archiva los bolsillos de esta cuenta.':'No se pudo quitar la cuenta. Comprueba que la actualización de cuentas esté instalada.');return}setSelected('');window.dispatchEvent(new Event('finanza:refresh'))}catch{setError('No se pudo confirmar si se quitó la cuenta. Actualiza la página antes de reintentar.')}finally{setBusy(false)}}
 if(loading)return <p className="fin-loading" role="status">Cargando tus cuentas…</p>;
 if(error&&!workspace)return <section className="fin-panel"><p className="fin-alert" role="alert">{error}</p><button className="fin-primary" onClick={()=>void load()}>Reintentar</button></section>;
 if(!workspace)return <section className="fin-panel fin-empty"><h2>Tu espacio financiero</h2><p>Primero crea tu espacio desde Inicio para organizar tus cuentas.</p></section>;
 return <section className="fin-accounts-view" aria-label="Mis cuentas">
  {error&&<p className="fin-alert" role="alert">{error}</p>}
  <div className="fin-accounts-heading"><div><span className="fin-eyebrow">TU DINERO, A TU MANERA</span><h2>Mis cuentas</h2><p>Elige una cuenta para ver su actividad.</p></div></div>
  <div className="fin-account-tiles">{accounts.map(a=>{const bank=detectBankBrand(a.name);return <button type="button" className={`fin-account-tile ${selected===a.id?'is-selected':''}`} key={a.id} aria-pressed={selected===a.id} onClick={()=>{if(selected!==a.id){setHistory([]);setSelected(a.id);}requestAnimationFrame(()=>document.getElementById('fin-account-detail')?.scrollIntoView({behavior:'smooth',block:'start'}));}}><span className={`fin-account-tile-icon ${bank?'has-bank-logo':''}`}>{bank?<BankLogo brand={bank} label={a.name}/>:<Wallet size={20}/>}</span><span className="fin-account-tile-type">{kinds[a.kind]||'Cuenta'}</span><strong>{a.name}</strong><span className="fin-account-tile-label">{a.kind==='credit_card'?'Saldo de la tarjeta':'Saldo de la cuenta'}</span><b className="fin-money">{money.format(sums.get(a.id)||BigInt(0))}</b><span className="fin-account-tile-link">Ver actividad <span aria-hidden="true">↗</span></span></button>})}</div>
  {accounts.length===0&&<p className="fin-muted">Aún no tienes cuentas. Crea una para comenzar.</p>}
  {account&&<section id="fin-account-detail" className="fin-panel fin-account-detail" aria-label={`Actividad de ${account.name}`}><div className="fin-account-detail-head"><div className="fin-account-detail-title">{(()=>{const bank=detectBankBrand(account.name);return bank?<span className="fin-account-tile-icon has-bank-logo"><BankLogo brand={bank} label={account.name}/></span>:null;})()}<div><span className="fin-eyebrow">ACTIVIDAD DE LA CUENTA</span><h2>{account.name}</h2><p>{kinds[account.kind]||'Cuenta'} · <span className="fin-money">{money.format(sums.get(account.id)||BigInt(0))}</span></p></div></div><button type="button" className="fin-account-close" onClick={()=>setSelected('')}><ArrowLeft size={16}/> Cerrar detalle</button></div>
   {account.kind!=='credit_card'?<div className="fin-account-detail-actions"><button className="fin-primary" type="button" onClick={()=>onRegister('income',account.id)}><Plus size={16}/> Registrar ingreso</button><button className="fin-lock-btn-secondary" type="button" onClick={()=>onRegister('expense',account.id)}><Plus size={16}/> Registrar gasto</button></div>:<p className="fin-muted">El registro de compras y pagos de tarjeta aún no está disponible desde esta sección.</p>}
   <button type="button" className="fin-lock-btn-secondary" disabled={busy} onClick={()=>void archiveAccount()}>Quitar cuenta</button><h3>Historial de movimientos</h3>{historyBusy?<p role="status" className="fin-inline-loading">Cargando movimientos…</p>:historyError?<p role="alert" className="fin-alert">{historyError}</p>:history.length===0?<p className="fin-muted">Esta cuenta aún no tiene movimientos.</p>:<><ul className="fin-account-history">{history.slice(0,limit).map(op=>{const amount=amounts.get(op.id)||BigInt(0);return <li key={op.id}><span className={`fin-account-history-icon ${amount>=BigInt(0)?'is-in':'is-out'}`}>{amount>=BigInt(0)?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</span><span className="fin-account-history-main"><strong>{op.description}</strong><small>{labels[op.kind]||op.kind} · {op.occurred_on}</small></span><b className="fin-money">{amount>BigInt(0)?'+':''}{money.format(amount)}</b></li>})}</ul>{history.length>limit&&<button type="button" className="fin-lock-btn-secondary" onClick={()=>setLimit(n=>n+20)}>Ver más movimientos</button>}</>}
  </section>}
  <details className="fin-panel fin-account-create"><summary><Plus size={18}/> Crear una cuenta</summary><form action={createAccount} className="fin-form"><label>Tipo de cuenta<select name="account_kind" defaultValue="cash"><option value="cash">Efectivo</option><option value="bank">Cuenta bancaria</option><option value="wallet">Billetera digital</option><option value="credit_card">Tarjeta de crédito</option></select></label><label>Nombre<input name="name" required maxLength={120} placeholder="Por ejemplo, mi cuenta de ahorros"/></label><button className="fin-primary" disabled={busy}>{busy?'Guardando…':'Crear cuenta'}</button></form></details>
 </section>;
}
