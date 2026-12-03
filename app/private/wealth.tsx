"use client";
import {createBrowserClient} from '@supabase/ssr';
import {ArrowDownLeft,ArrowUpRight,CreditCard,Landmark,PiggyBank,RefreshCw,Scale,ShieldCheck,Wallet} from 'lucide-react';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {summarizeWealth} from '../../lib/wealth.mjs';
import {MaterialAssets} from './material-assets';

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
 const [materialTotal,setMaterialTotal]=useState<bigint|null>(null);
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

 const totalAssets=summary?liquidPositive+cardsPositive+summary.receivable+independentSavings+(materialTotal??zero):zero;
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
    ):summary&&materialTotal===null?(<p className="fin-wealth-loading">Carga tus bienes para calcular el patrimonio completo.</p>):summary&&(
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
        <span>Bienes materiales</span>
        <strong className="fin-money">{format.format(materialTotal??zero)}</strong>
       </div>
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

   <MaterialAssets url={url} publicKey={publicKey} onTotal={setMaterialTotal}/>

   <p className="fin-wealth-footnote">
    El patrimonio neto suma los bienes registrados, cuentas, ahorros y dinero por cobrar, y resta las deudas. Los bienes usan el último valor que ingresaste; aún no se actualizan automáticamente.
   </p>
  </div>
 );
}
