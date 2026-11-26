"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, Wallet } from "lucide-react";
import { appConfig } from "../../lib/config";
import {experienceFor} from '../../lib/profile-experience';
import {useExperience} from './experience-context';
import {ExpectedIncomes} from './expected-incomes';

type Account = { id: string; name: string; kind: string };
type Entry = { account_id: string; amount_cop: number };
type Obligation = {id:string;kind:'payable'|'receivable';description:string};
type ObligationEntry = {obligation_id:string;principal_cop:number};
type Operation = { id: string; kind: string; description: string; occurred_on: string };
const format = new Intl.NumberFormat(appConfig.locale, {style:"currency",currency:appConfig.currency,maximumFractionDigits:0});
const accountTypes:Record<string,string>={cash:'Efectivo',bank:'Cuenta bancaria',wallet:'Billetera digital',credit_card:'Tarjeta de crédito'};

export function FinancialDashboard({url, publicKey}: {url:string; publicKey:string}) {
  const profile=useExperience();
  const experience=experienceFor(profile?.primary_profile,profile?.secondary_profiles);
  const supabase=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
  const [workspace,setWorkspace]=useState<string>(""); const [accounts,setAccounts]=useState<Account[]>([]); const [entries,setEntries]=useState<Entry[]>([]); const [operations,setOperations]=useState<Operation[]>([]);
  const [obligations,setObligations]=useState<Obligation[]|null>(null); const [obligationEntries,setObligationEntries]=useState<ObligationEntry[]>([]);
  const [message,setMessage]=useState(""); const [loading,setLoading]=useState(true); const [loadError,setLoadError]=useState(false); const [busy,setBusy]=useState(false);
  const pendingMovement=useRef<{signature:string;key:string}|null>(null);
  const movementLock=useRef(false);
  const loadVersion=useRef(0);
  const load=useCallback(async()=>{const version=++loadVersion.current;setLoading(true);setLoadError(false);setMessage("");const db=supabase.schema('finanza_core');
    setObligations(null);const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
    if(version!==loadVersion.current)return;
    if(spaces.error){setMessage('No fue posible cargar tu espacio. Inténtalo nuevamente.');setLoadError(true);setLoading(false);return;}
    const id=spaces.data?.[0]?.id as string|undefined; if(!id){setWorkspace('');setLoading(false);return;} setWorkspace(id);
    const ac:Account[]=[];let accountsError=false;
    for(let offset=0;;offset+=500){const page=await db.from('accounts').select('id,name,kind').eq('workspace_id',id).eq('archived',false).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){accountsError=true;break}ac.push(...(page.data as Account[]));if(page.data.length<500)break}
    const op=await db.from('operations').select('id,kind,description,occurred_on').eq('workspace_id',id).order('created_at',{ascending:false}).limit(20);
    if(version!==loadVersion.current)return;
    if(accountsError||op.error){setMessage('No fue posible cargar tus cuentas o movimientos.');setLoadError(true);setLoading(false);return;}
    const all:Entry[]=[]; let offset=0; let readError=false;
    while(true){const page=await db.from('entries').select('account_id,amount_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){readError=true;break;}all.push(...(page.data as Entry[]));if(page.data.length<500)break;offset+=500;}
    if(readError){setMessage('No fue posible calcular los saldos completos.');setLoadError(true);setLoading(false);return;}
    setAccounts(ac);setOperations(op.data as Operation[]);setEntries(all);
    const debts:Obligation[]=[];const debtEntries:ObligationEntry[]=[];let debtError=false;
    for(let offset=0;;offset+=500){const page=await db.from('obligations').select('id,kind,description').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){debtError=true;break}debts.push(...(page.data as Obligation[]));if(page.data.length<500)break}
    if(!debtError)for(let offset=0;;offset+=500){const page=await db.from('obligation_entries').select('obligation_id,principal_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){debtError=true;break}debtEntries.push(...(page.data as ObligationEntry[]));if(page.data.length<500)break}
    if(!debtError){setObligations(debts);setObligationEntries(debtEntries)}setLoading(false);
  },[supabase]);
  useEffect(()=>{void load();const handler=()=>void load();window.addEventListener('finanza:refresh',handler);return()=>{++loadVersion.current;window.removeEventListener('finanza:refresh',handler)}},[load]);
  async function createWorkspace(){setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_workspace',{p_name:'Mis finanzas'});if(r.error)setMessage('No fue posible crear el espacio.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}
  async function createAccount(form:FormData){const name=String(form.get('name')||'').trim();const kind=String(form.get('account_kind')||'');if(!name||!['cash','bank','wallet','credit_card'].includes(kind))return;setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_account',{p_workspace:workspace,p_name:name,p_kind:kind});if(r.error)setMessage('No fue posible crear la cuenta.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}
  async function addMovement(form:FormData){
    if(movementLock.current)return;
    const amount=Number(form.get('amount'));const description=String(form.get('description')||'').trim();const account=String(form.get('account')||'');const kind=String(form.get('kind')||'');const date=String(form.get('date')||'');
    if(!Number.isSafeInteger(amount)||amount<=0||!description||!account||!date||!['income','expense'].includes(kind)){setMessage('Completa los datos con un valor entero positivo.');return;}
    movementLock.current=true;setBusy(true);
    try{const signature=JSON.stringify([workspace,kind,account,amount,date,description]);if(pendingMovement.current?.signature!==signature)pendingMovement.current={signature,key:crypto.randomUUID()};
      const r=await supabase.schema('finanza_core').rpc('post_operation',{p_workspace:workspace,p_key:pendingMovement.current.key,p_kind:kind,p_account:account,p_amount:amount,p_date:date,p_description:description});
      if(r.error)setMessage('No se pudo registrar el movimiento. Comprueba tus datos y reintenta.');else{pendingMovement.current=null;await load();window.dispatchEvent(new Event('finanza:refresh'));}
    }catch{setMessage('No se pudo confirmar el resultado. Reintenta con los mismos datos para evitar duplicados.');}finally{movementLock.current=false;setBusy(false);}
  }
  if(loading)return <div className="fin-loading" role="status">Preparando tu espacio financiero…</div>;
  if(loadError)return <div className="fin-panel" role="alert"><p>{message}</p><button className="fin-primary" onClick={()=>void load()}>Reintentar</button></div>;
  const liquidAccounts=accounts.filter(a=>a.kind!=="credit_card");
  const accountBalance=(id:string)=>entries.filter(e=>e.account_id===id).reduce((sum,e)=>sum+Number(e.amount_cop),0);
  const liquid=liquidAccounts.reduce((sum,a)=>sum+accountBalance(a.id),0);
  const obligationTotals=obligations?.map(o=>({...o,balance:obligationEntries.filter(e=>e.obligation_id===o.id).reduce((sum,e)=>sum+Number(e.principal_cop),0)}))||[];
  const names:Record<string,string>={income:"Ingreso",expense:"Gasto",transfer:"Transferencia",reversal:"Reversión",loan_received:"Préstamo recibido",loan_given:"Dinero prestado",loan_repayment:"Abono recibido",debt_payment:"Abono a deuda",adjustment_in:"Ajuste positivo",adjustment_out:"Ajuste negativo"};
  return <div className="fin-dashboard">{message&&<p className="fin-alert" role="alert">{message}</p>}{profile?.completed&&workspace&&<section className="fin-panel fin-context"><span className="fin-eyebrow">TUS PRIORIDADES</span><h2>{experience.title}</h2><p>{experience.description}</p><div className="fin-context-grid"><div><span>Saldo líquido</span><strong className="fin-money">{format.format(liquid)}</strong></div><div><span>Cuentas activas</span><strong>{accounts.length}</strong></div><div><span>Actividad reciente</span><strong>{operations.length}{operations.length===20?'+':''}</strong></div></div><p>Indicadores de {experience.metrics.join(', ').toLocaleLowerCase('es')}: disponibles según la integración de cada módulo.</p><small>Las cuentas por cobrar y los movimientos esperados no se suman al saldo líquido.</small></section>}{!workspace?<section className="fin-panel fin-empty"><span className="fin-eyebrow">EMPECEMOS</span><h2>Un espacio para tus finanzas</h2><p>Crea tu espacio para comenzar a organizar tus cuentas.</p><button className="fin-primary" disabled={busy} onClick={createWorkspace}>Crear mi espacio <Plus size={17}/></button></section>:<><div className="fin-overview"><section className="fin-balance"><div className="fin-balance-top"><span>Tu saldo líquido</span><Wallet size={22}/></div><strong className="fin-money">{format.format(liquid)}</strong><p>Suma de tus cuentas líquidas. Las reservas y compromisos aún no están incluidos.</p><a href="#cuentas">Ver mis cuentas <span aria-hidden="true">↗</span></a></section><section className="fin-quick" id="registrar"><span className="fin-eyebrow">REGISTRO RÁPIDO</span><h2>¿Qué pasó hoy?</h2><p>Registra un ingreso o gasto en unos pasos.</p><form action={addMovement} className="fin-form"><div className="fin-two"><label>Tipo<select name="kind"><option value="expense">Gasto</option><option value="income">Ingreso</option></select></label><label>Valor en pesos<input name="amount" type="number" inputMode="numeric" min="1" step="1" placeholder="0" required/></label></div><label>Concepto<input name="description" required maxLength={500} placeholder={`Ej. ${experience.categories[0]}`}/></label><label>Fecha<input name="date" type="date" required defaultValue={new Intl.DateTimeFormat("en-CA",{timeZone:appConfig.timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())} max={new Intl.DateTimeFormat("en-CA",{timeZone:appConfig.timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}/></label><label>Cuenta<select name="account" required defaultValue=""><option value="" disabled>Selecciona una cuenta</option>{liquidAccounts.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label><button className="fin-primary" disabled={busy||liquidAccounts.length===0}>{busy?"Guardando…":"Guardar movimiento"} <ArrowUpRight size={17}/></button>{liquidAccounts.length===0&&<small>Crea una cuenta para registrar movimientos.</small>}</form></section></div><ExpectedIncomes url={url} publicKey={publicKey} workspace={workspace} accounts={accounts}/><section className="fin-panel fin-obligations"><span className="fin-eyebrow">SALDOS DEL LIBRO</span><h2>Mis obligaciones</h2>{obligations===null?<p role="status">No fue posible cargar los saldos de obligaciones.</p>:<div className="fin-context-grid">{(['receivable','payable'] as const).map(kind=><div key={kind}><h3>{kind==='receivable'?'Cuentas por cobrar':'Cuentas por pagar'}</h3><strong className="fin-money">{format.format(obligationTotals.filter(o=>o.kind===kind).reduce((sum,o)=>sum+o.balance,0))}</strong><p>{obligationTotals.filter(o=>o.kind===kind&&o.balance>0).length} registros con saldo</p></div>)}</div>}<small>La fecha de pago y las reservas aún no están disponibles; estos saldos no se descuentan automáticamente del disponible.</small></section><div className="fin-columns"><section className="fin-panel" id="movimientos"><div className="fin-section-head"><div><span className="fin-eyebrow">TU ACTIVIDAD</span><h2>Últimos movimientos</h2></div><ArrowLeftRightIcon/></div>{operations.length===0?<div className="fin-empty"><p>Aún no hay movimientos. Los que registres aparecerán aquí.</p></div>:<ul className="fin-list">{operations.map(o=><li key={o.id}><span className="fin-list-icon">{o.kind==="income"?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</span><span><strong>{o.description}</strong><small>{names[o.kind]||o.kind}</small></span><time>{o.occurred_on}</time></li>)}</ul>}</section><section className="fin-panel" id="cuentas"><div className="fin-section-head"><div><span className="fin-eyebrow">TU DINERO</span><h2>Mis cuentas</h2></div><Wallet size={20}/></div>{accounts.length===0?<p className="fin-muted">Aún no tienes cuentas. Crea una para empezar.</p>:<ul className="fin-account-list">{accounts.map(a=><li key={a.id}><span className="fin-account-icon"><Wallet size={17}/></span><span><strong>{a.name}</strong><small>{accountTypes[a.kind]||"Cuenta"}</small></span><b className="fin-money">{format.format(accountBalance(a.id))}</b></li>)}</ul>}<form action={createAccount} className="fin-create-account"><label htmlFor="new-account">Nueva cuenta</label><label>Tipo de cuenta<select name="account_kind" defaultValue="cash"><option value="cash">Efectivo</option><option value="bank">Cuenta bancaria</option><option value="wallet">Billetera digital</option><option value="credit_card">Tarjeta de crédito</option></select></label><div><input id="new-account" name="name" required maxLength={120} placeholder="Nombre de la cuenta"/><button aria-label="Crear cuenta" disabled={busy}><Plus size={19}/></button></div></form></section></div></>}</div>;
}

function ArrowLeftRightIcon(){return <span className="fin-section-icon"><ArrowUpRight size={18}/></span>}
