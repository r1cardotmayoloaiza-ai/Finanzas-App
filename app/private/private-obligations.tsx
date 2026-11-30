"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {ObligationsView,type ObligationView} from '../obligations-view';
type Ob={id:string;description:string;kind:'payable'|'receivable';contact_id:string|null};
type Entry={id:string;obligation_id:string;operation_id:string;principal_cop:number};
type Op={id:string;kind:string;description:string;occurred_on:string;reverses_id:string|null};
type Opening={obligation_id:string;original_cop:number};
export function PrivateObligations({url,publicKey}:{url:string;publicKey:string}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);const [items,setItems]=useState<ObligationView[]|null>(null);const [error,setError]=useState('');
 const load=useCallback(async()=>{setError('');const w=await db.from('workspaces').select('id').order('created_at').limit(1);if(w.error){setError('No fue posible cargar el espacio financiero.');return}if(!w.data?.length){setItems([]);return}const id=w.data[0].id;
 async function all<T>(table:string,columns:string,order='id'):Promise<T[]>{const result:T[]=[];for(let offset=0;;offset+=500){const r=await db.from(table).select(columns).eq('workspace_id',id).order(order).range(offset,offset+499);if(r.error)throw r.error;result.push(...r.data as T[]);if(r.data.length<500)return result}}
 async function openings():Promise<Opening[]>{try{return await all<Opening>('obligation_openings','obligation_id,original_cop','obligation_id')}catch(e){const code=(e as {code?:string}).code;if(code==='PGRST205'||code==='42P01')return [];throw e}}
 try{const [obs,entries,ops,contacts,initial]=await Promise.all([all<Ob>('obligations','id,description,kind,contact_id'),all<Entry>('obligation_entries','id,obligation_id,operation_id,principal_cop'),all<Op>('operations','id,kind,description,occurred_on,reverses_id'),all<{id:string;name:string}>('contacts','id,name'),openings()]);const originals=new Map(initial.map(x=>[x.obligation_id,Number(x.original_cop)]));const operation=new Map(ops.map(x=>[x.id,x]));const names=new Map(contacts.map(x=>[x.id,x.name]));const mapped=obs.map(o=>{const relevant=entries.filter(e=>e.obligation_id===o.id);const balance=relevant.reduce((n,e)=>n+BigInt(e.principal_cop),BigInt(0));if(balance<BigInt(0)||balance>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Saldo fuera de rango');return {id:o.id,name:o.description,kind:o.kind,person:o.contact_id?names.get(o.contact_id):undefined,original:originals.get(o.id),pending:Number(balance),history:relevant.filter(e=>{const op=operation.get(e.operation_id);return op&&['debt_payment','loan_repayment','reversal'].includes(op.kind)}).map(e=>{const op=operation.get(e.operation_id)!;return {id:e.id,date:op.occurred_on,label:op.kind==='reversal'?'Reversión':op.description,principal:Math.abs(e.principal_cop)}}).sort((a,b)=>b.date.localeCompare(a.date))}});setItems(mapped)}catch{setItems(null);setError('No fue posible calcular todas las obligaciones; vuelve a intentarlo.')}
 },[db]);useEffect(()=>{void load();window.addEventListener('finanza:refresh',load);return()=>window.removeEventListener('finanza:refresh',load)},[load]);
 if(error)return <p role="alert">{error}</p>;if(!items)return <p role="status">Cargando obligaciones…</p>;
 return <><ObligationsView items={items} mode="private"/><p>Si declaraste una deuda anterior, la diferencia entre su valor original y el saldo registrado es información histórica declarada; no demuestra pagos guardados en FINANZA.</p></>;
}
