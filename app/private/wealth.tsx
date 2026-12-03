"use client";
import {createBrowserClient} from '@supabase/ssr';
import {ArrowDownLeft,ArrowUpRight,CreditCard,Landmark,PiggyBank,RefreshCw,Scale,ShieldCheck,Wallet} from 'lucide-react';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {summarizeWealth} from '../../lib/wealth.mjs';

type Account={id:string;name?:string;kind:string;archived?:boolean};
type Entry={account_id:string;amount_cop:number|string};
type Obligation={id:string;kind:'receivable'|'payable'};
type ObligationEntry={obligation_id:string;principal_cop:number|string};
type PotDeposit={amount_cop:number|string};
type Summary={liquid:bigint;cards:bigint;receivable:bigint;payable:bigint};
type AccountItem={id:string;name:string;kind:string;balance:bigint};

const format=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
const kindLabel:Record<string,string>={cash:'Efectivo',bank:'Cuenta bancaria',wallet:'Billetera digital',credit_card:'Tarjeta de crédito'};

export function PrivateWealth({url,publicKey,onNavigate}:{url:string;publicKey:string;onNavigate?:(view:string)=>void}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]),request=useRef(0);
 const [summary,setSummary]=useState<Summary|null>(null),[independentSavings,setIndependentSavings]=useState<bigint>(BigInt(0)),[accountItems,setAccountItems]=useState<AccountItem[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);

 const load=useCallback(async()=>{
  const v=++request.current;
  setLoading(true);
  setError('');
  try{
   const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
   if(spaces.error)throw spaces.error;
   if(v!==request.current)return;
   if(!spaces.data?.length){
    setSummary(null);
    setError('Crea tu espacio financiero en Inicio para consultar tus cifras.');
    setLoading(false);
    return;
   }
   const id=spaces.data[0].id as string;
   async function all<T>(table:string,columns:string):Promise<T[]>{
    const items:T[]=[];
    for(let offset=0;;offset+=500){
     const r=await db.from(table).select(columns).eq('workspace_id',id).order('id').range(offset,offset+499);
     if(r.error)throw r.error;
     items.push(...r.data as T[]);
     if(r.data.length<500)return items;
    }
   }
   const [accounts,entries,obligations,obligationEntries]=await Promise.all([
    all<Account>('accounts','id,name,kind,archived'),
    all<Entry>('entries','id,account_id,amount_cop'),
    all<Obligation>('obligations','id,kind'),
    all<ObligationEntry>('obligation_entries','id,obligation_id,principal_cop')
   ]);
   if(v!==request.current)return;

   let savingsTotal=BigInt(0);
   try{
    const [depRes,wdRes]=await Promise.all([
     all<PotDeposit>('savings_deposits','id,amount_cop'),
     all<PotDeposit>('savings_withdrawals','id,amount_cop')
    ]);
    if(v!==request.current)return;
    const dep=depRes.reduce((s,x)=>s+BigInt(x.amount_cop),BigInt(0));
    const wd=wdRes.reduce((s,x)=>s+BigInt(x.amount_cop),BigInt(0));
    savingsTotal=dep-wd>BigInt(0)?dep-wd:BigInt(0);
   }catch{}

   const byAcc=new Map<string,bigint>();
   for(const e of entries){
    byAcc.set(e.account_id,(byAcc.get(e.account_id)||BigInt(0))+BigInt(e.amount_cop));
   }
   const activeAccounts:AccountItem[]=accounts
    .filter(a=>!a.archived)
    .map(a=>({id:a.id,name:a.name||'Cuenta',kind:a.kind,balance:byAcc.get(a.id)||BigInt(0)}))
    .sort((a,b)=>(a.balance===b.balance?0:a.balance>b.balance?-1:1));

   setIndependentSavings(savingsTotal);
   setAccountItems(activeAccounts);
   setSummary(summarizeWealth(accounts,entries,obligations,obligationEntries));
   setLoading(false);
  }catch{
   if(v!==request.current)return;
   setSummary(null);
   setError('No se pudieron obtener todos los saldos. Inténtalo de nuevo.');
   setLoading(false);
  }
 },[db]);

 useEffect(()=>{
  void load();
  const refresh=()=>void load();
  window.addEventListener('finanza:refresh',refresh);
  return()=>{++request.current;window.removeEventListener('finanza:refresh',refresh);};
 },[load]);

 const zero=BigInt(0);
 const liquidPositive=summary&&summary.liquid>zero?summary.liquid:zero;
 const liquidOverdraft=summary&&summary.liquid<zero?-summary.liquid:zero;
 const cardsPositive=summary&&summary.cards>zero?summary.cards:zero;
 const cardsDebt=summary&&summary.cards<zero?-summary.cards:zero;

 const totalAssets=summary?liquidPositive+cardsPositive+summary.receivable+independentSavings:zero;
 const totalLiabilities=summary?cardsDebt+summary.payable+liquidOverdraft:zero;
 const netWorth=totalAssets-totalLiabilities;

 const assetsNum=Number(totalAssets);
 const liabNum=Number(totalLiabilities);
 const barTotal=assetsNum+liabNum;
 const assetsShare=barTotal>0?Math.round((assetsNum/barTotal)*100):100;
 const liabShare=barTotal>0?100-assetsShare:0;

 const liquidAccounts=accountItems.filter(a=>a.kind!=='credit_card');
 const cardAccounts=accountItems.filter(a=>a.kind==='credit_card');

 return (
  <div className="fin-wealth-wrap">
   <section className="fin-wealth-hero">
    <div className="fin-wealth-hero-top">
     <div>
      <span className="fin-wealth-kicker">MI PATRIMONIO TOTAL</span>
      <h2>Tu fotografía financiera</h2>
     </div>
     <button type="button" className="fin-wealth-refresh" onClick={()=>void load()} disabled={loading} aria-label="Actualizar saldos de patrimonio">
      <RefreshCw size={15} className={loading?'fin-spin':''}/>
      <span>{loading?'Calculando…':'Actualizar'}</span>
     </button>
    </div>

    {loading?(
     <p className="fin-wealth-loading" role="status">Calculando tus activos, ahorros y pasivos…</p>
    ):error?(
     <p className="fin-alert" role="alert">{error}</p>
    ):summary&&(
     <>
      <div className="fin-wealth-total-row">
       <div>
        <small>Patrimonio neto registrado</small>
        <strong className="fin-money">{format.format(netWorth)}</strong>
       </div>
       <span className={`fin-wealth-status ${netWorth>zero?'is-positive':netWorth<zero?'is-negative':'is-neutral'}`}>
        <ShieldCheck size={15}/>
        {netWorth>zero?'Patrimonio positivo':netWorth<zero?'Más deudas que activos':'Equilibrado en $0'}
       </span>
      </div>

      <div className="fin-wealth-ratio-card">
       <div className="fin-wealth-ratio-head">
        <span>Activos vs. pasivos</span>
        <span>{assetsShare}% activos · {liabShare}% pasivos</span>
       </div>
       <div className="fin-wealth-ratio-track" aria-hidden="true">
        <span className="is-assets" style={{width:`${assetsShare}%`}}/>
        {liabShare>0&&<span className="is-liabilities" style={{width:`${liabShare}%`}}/>}
       </div>
       <div className="fin-wealth-ratio-legend">
        <span><i className="is-assets"/> Lo que tienes: <b className="fin-money">{format.format(totalAssets)}</b></span>
        <span><i className="is-liabilities"/> Lo que debes: <b className="fin-money">{format.format(totalLiabilities)}</b></span>
       </div>
      </div>

      <div className="fin-wealth-mini-grid">
       <div>
        <span>Cuentas líquidas</span>
        <strong className="fin-money">{format.format(summary.liquid)}</strong>
       </div>
       <div>
        <span>Ahorros aparte</span>
        <strong className="fin-money">{format.format(independentSavings)}</strong>
       </div>
       <div>
        <span>Por cobrar − por pagar</span>
        <strong className="fin-money">{format.format(summary.receivable-summary.payable-cardsDebt)}</strong>
       </div>
      </div>
     </>
    )}
   </section>

   {!loading&&!error&&summary&&(
    <div className="fin-wealth-columns">
     <section className="fin-panel fin-wealth-col is-assets">
      <div className="fin-wealth-col-head">
       <div className="fin-wealth-col-icon is-assets"><ArrowUpRight size={20}/></div>
       <div>
        <span className="fin-eyebrow">LO QUE TIENES</span>
        <h3>Activos registrados</h3>
       </div>
       <strong className="fin-money fin-wealth-col-sum">{format.format(totalAssets)}</strong>
      </div>

      <ul className="fin-wealth-list">
       <li>
        <span className="fin-wealth-row-icon"><Wallet size={17}/></span>
        <div>
         <strong>Cuentas líquidas</strong>
         <small>{liquidAccounts.length} {liquidAccounts.length===1?'cuenta activa':'cuentas activas'} (sin tarjetas)</small>
        </div>
        <b className="fin-money">{format.format(liquidPositive+cardsPositive)}</b>
       </li>

       <li>
        <span className="fin-wealth-row-icon"><PiggyBank size={17}/></span>
        <div>
         <strong>Ahorros independientes</strong>
         <small>Dinero nuevo separado de cuentas</small>
        </div>
        <b className="fin-money">{format.format(independentSavings)}</b>
       </li>

       <li>
        <span className="fin-wealth-row-icon"><Scale size={17}/></span>
        <div>
         <strong>Cuentas por cobrar</strong>
         <small>Dinero que te deben clientes o terceros</small>
        </div>
        <b className="fin-money">{format.format(summary.receivable)}</b>
       </li>
      </ul>

      {liquidAccounts.length>0&&(
       <details className="fin-wealth-details">
        <summary>Ver detalle por cuenta ({liquidAccounts.length})</summary>
        <ul>
         {liquidAccounts.map(acc=>(
          <li key={acc.id}>
           <span>
            <b>{acc.name}</b>
            <small>{kindLabel[acc.kind]||acc.kind}</small>
           </span>
           <strong className="fin-money">{format.format(acc.balance)}</strong>
          </li>
         ))}
        </ul>
       </details>
      )}

      {onNavigate&&(
       <div className="fin-wealth-links">
        <button type="button" onClick={()=>onNavigate('Cuentas')}>Ver cuentas <ArrowUpRight size={14}/></button>
        <button type="button" onClick={()=>onNavigate('Bolsillos de ahorro')}>Ver ahorros <ArrowUpRight size={14}/></button>
       </div>
      )}
     </section>

     <section className="fin-panel fin-wealth-col is-liabilities">
      <div className="fin-wealth-col-head">
       <div className="fin-wealth-col-icon is-liabilities"><ArrowDownLeft size={20}/></div>
       <div>
        <span className="fin-eyebrow">LO QUE DEBES</span>
        <h3>Pasivos y obligaciones</h3>
       </div>
       <strong className="fin-money fin-wealth-col-sum">{format.format(totalLiabilities)}</strong>
      </div>

      <ul className="fin-wealth-list">
       <li>
        <span className="fin-wealth-row-icon is-warn"><CreditCard size={17}/></span>
        <div>
         <strong>Tarjetas de crédito</strong>
         <small>{cardAccounts.length} {cardAccounts.length===1?'tarjeta registrada':'tarjetas registradas'}</small>
        </div>
        <b className="fin-money">{format.format(cardsDebt)}</b>
       </li>

       <li>
        <span className="fin-wealth-row-icon is-warn"><Landmark size={17}/></span>
        <div>
         <strong>Deudas y cuentas por pagar</strong>
         <small>Saldo pendiente de obligaciones</small>
        </div>
        <b className="fin-money">{format.format(summary.payable)}</b>
       </li>

       {liquidOverdraft>zero&&(
        <li>
         <span className="fin-wealth-row-icon is-warn"><Wallet size={17}/></span>
         <div>
          <strong>Sobregiro en cuentas</strong>
          <small>Saldo negativo en cuentas líquidas</small>
         </div>
         <b className="fin-money">{format.format(liquidOverdraft)}</b>
        </li>
       )}
      </ul>

      {cardAccounts.length>0&&(
       <details className="fin-wealth-details">
        <summary>Ver detalle por tarjeta ({cardAccounts.length})</summary>
        <ul>
         {cardAccounts.map(acc=>(
          <li key={acc.id}>
           <span>
            <b>{acc.name}</b>
            <small>{acc.balance<zero?'Saldo por pagar':'Sin deuda pendiente'}</small>
           </span>
           <strong className="fin-money">{format.format(acc.balance)}</strong>
          </li>
         ))}
        </ul>
       </details>
      )}

      {onNavigate&&(
       <div className="fin-wealth-links">
        <button type="button" onClick={()=>onNavigate('Deudas')}>Ver deudas <ArrowUpRight size={14}/></button>
        <button type="button" onClick={()=>onNavigate('Cuentas por cobrar')}>Por cobrar <ArrowUpRight size={14}/></button>
       </div>
      )}
     </section>
    </div>
   )}

   <p className="fin-wealth-footnote">
    Esta suma consolida las cuentas, ahorros independientes y obligaciones registradas en FINANZA. No incluye bienes físicos, inversiones externas ni deudas que no hayas registrado todavía.
   </p>
  </div>
 );
}
