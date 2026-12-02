"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useEffect,useMemo,useRef,useState} from 'react';
import {summarizeWealth} from '../../lib/wealth.mjs';

type Account={id:string;kind:string};
type Entry={account_id:string;amount_cop:number|string};
type Obligation={id:string;kind:'receivable'|'payable'};
type ObligationEntry={obligation_id:string;principal_cop:number|string};
type Summary={liquid:bigint;cards:bigint;receivable:bigint;payable:bigint};
const format=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});

export function PrivateWealth({url,publicKey}:{url:string;publicKey:string}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]),request=useRef(0);
 const [summary,setSummary]=useState<Summary|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{const v=++request.current;async function load(){setLoading(true);setError('');setSummary(null);try{const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);if(spaces.error)throw spaces.error;if(v!==request.current)return;if(!spaces.data?.length){setError('Crea tu espacio financiero en Inicio para consultar tus cifras.');setLoading(false);return}const id=spaces.data[0].id;
 async function all<T>(table:string,columns:string):Promise<T[]>{const items:T[]=[];for(let offset=0;;offset+=500){const r=await db.from(table).select(columns).eq('workspace_id',id).order('id').range(offset,offset+499);if(r.error)throw r.error;items.push(...r.data as T[]);if(r.data.length<500)return items}}
 const [accounts,entries,obligations,obligationEntries]=await Promise.all([all<Account>('accounts','id,kind'),all<Entry>('entries','id,account_id,amount_cop'),all<Obligation>('obligations','id,kind'),all<ObligationEntry>('obligation_entries','id,obligation_id,principal_cop')]);if(v!==request.current)return;
 setSummary(summarizeWealth(accounts,entries,obligations,obligationEntries));setLoading(false)}catch{if(v!==request.current)return;setError('No se pudieron obtener todos los saldos. Inténtalo de nuevo.');setLoading(false)}}void load();return()=>{++request.current}},[db]);
 return <section className="fin-panel fin-budget"><span className="fin-eyebrow">TUS CIFRAS REGISTRADAS</span><h2>Resumen patrimonial</h2><p>Esta suma considera las cuentas y obligaciones registradas en FINANZA. No incluye bienes, inversiones ni deudas externas que aún no hayas registrado.</p>{loading?<p role="status">Calculando saldos…</p>:error?<p role="alert">{error}</p>:summary&&<><ul className="fin-list"><li><span>Saldo de cuentas, sin tarjetas</span><strong className="fin-money">{format.format(summary.liquid)}</strong></li><li><span>Saldo de tarjetas</span><strong className="fin-money">{format.format(summary.cards)}</strong></li><li><span>Cuentas por cobrar</span><strong className="fin-money">{format.format(summary.receivable)}</strong></li><li><span>Cuentas por pagar</span><strong className="fin-money">{format.format(summary.payable)}</strong></li></ul><p>Resultado registrado: <strong className="fin-money">{format.format(summary.liquid+summary.cards+summary.receivable-summary.payable)}</strong></p><p>Los saldos de tarjetas se suman con su signo. Esta vista no sustituye un balance contable ni una valoración de patrimonio.</p></>}</section>;
}
