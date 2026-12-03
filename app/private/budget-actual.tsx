"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useEffect,useMemo,useRef,useState} from 'react';
import {budgetSpending} from '../../lib/budget-spending.mjs';

type Operation={id:string;kind:string;reverses_id:string|null};
type Original={id:string;kind:string};
type Entry={operation_id:string;amount_cop:number|string};
const format=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
function nextMonth(month:string){const [year,m]=month.split('-').map(Number);return `${m===12?year+1:year}-${String(m===12?1:m+1).padStart(2,'0')}-01`}

export function BudgetActual({url,publicKey,workspace,month,budget}:{url:string;publicKey:string;workspace:string;month:string;budget:number|null}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);const request=useRef(0);
 const [total,setTotal]=useState<bigint|null>(null),[error,setError]=useState('');
 useEffect(()=>{const v=++request.current;async function load(){setTotal(null);setError('');if(!workspace||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;try{
 const operations:Operation[]=[];for(let offset=0;;offset+=500){const r=await db.from('operations').select('id,kind,reverses_id').eq('workspace_id',workspace).in('kind',['expense','card_purchase','reversal']).gte('occurred_on',`${month}-01`).lt('occurred_on',nextMonth(month)).order('id').range(offset,offset+499);if(r.error)throw r.error;operations.push(...r.data as Operation[]);if(r.data.length<500)break}
 const originalIds=[...new Set(operations.map(x=>x.reverses_id).filter((x):x is string=>Boolean(x)))],originals:Original[]=[];
 for(let i=0;i<originalIds.length;i+=100){const r=await db.from('operations').select('id,kind').eq('workspace_id',workspace).in('id',originalIds.slice(i,i+100));if(r.error)throw r.error;originals.push(...r.data as Original[])}
 const ids=operations.map(x=>x.id),entries:Entry[]=[];for(let i=0;i<ids.length;i+=100){for(let offset=0;;offset+=500){const r=await db.from('entries').select('operation_id,amount_cop').eq('workspace_id',workspace).in('operation_id',ids.slice(i,i+100)).order('id').range(offset,offset+499);if(r.error)throw r.error;entries.push(...r.data as Entry[]);if(r.data.length<500)break}}
 const result=budgetSpending(operations,originals,entries);if(v===request.current)setTotal(result);
 }catch{if(v===request.current)setError('No se pudieron calcular todos los gastos de este mes.')}}void load();return()=>{++request.current}},[db,workspace,month]);
 if(error)return <p role="alert">{error}</p>;if(total===null)return <p role="status">Calculando gastos del mes…</p>;
 const limit=budget===null?null:BigInt(budget);const safeTotal=total<BigInt(0)?BigInt(0):total;const percent=limit?Number((safeTotal*BigInt(100))/limit):0;const progress=Math.min(100,percent);const remaining=limit===null?null:limit-total;
 return <div className="fin-budget-visual"><div className="fin-budget-visual-head"><div><span>GASTOS DEL MES</span><strong className="fin-money">{format.format(total)}</strong></div><span className="fin-budget-percent">{limit?`${percent}%`:'—'}</span></div>{limit!==null?<><div className="fin-budget-track" role="progressbar" aria-label="Presupuesto utilizado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={`${percent}% del presupuesto`}><span style={{width:`${progress}%`}}/></div><div className="fin-budget-meta"><span>Meta <b className="fin-money">{format.format(limit)}</b></span><span>{remaining!<BigInt(0)?'Excedido':'Disponible'} <b className="fin-money">{format.format(remaining!<BigInt(0)?-remaining!:remaining!)}</b></span></div></>:<p>Define una meta para ver tu avance.</p>}<small>Incluye gastos y compras con tarjeta, menos reversiones. No incluye transferencias ni pagos de tarjeta.{total<BigInt(0)?' Las reversiones superan los gastos registrados.':''}</small></div>;
}
