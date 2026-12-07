"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useEffect,useMemo,useRef,useState} from 'react';
import {PrivateObligations} from './private-obligations';
import {ExistingObligation} from './existing-obligation';
import {DebtInstallments} from './debt-installments';

type Contact={id:string;name:string};
export function Receivables({url,publicKey,debt=false,initialDebtId,onDebtOpened}:{url:string;publicKey:string;debt?:boolean;initialDebtId?:string;onDebtOpened?:()=>void}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);
 const formRef=useRef<HTMLElement>(null);
 const [workspace,setWorkspace]=useState(''),[contacts,setContacts]=useState<Contact[]>([]),[error,setError]=useState(''),[adding,setAdding]=useState(false),[saved,setSaved]=useState(false);
 useEffect(()=>{if(adding)formRef.current?.scrollIntoView({behavior:'smooth',block:'start'})},[adding]);
 useEffect(()=>{let active=true;async function load(){const w=await db.from('workspaces').select('id').order('created_at').limit(1);if(!active)return;if(w.error){setError('No se pudo cargar tu espacio.');return}const id=w.data?.[0]?.id;if(!id)return;setWorkspace(id);const c=await db.from('contacts').select('id,name').eq('workspace_id',id).eq('archived',false).order('name');if(!active)return;if(c.error)setError('No se pudieron cargar los contactos.');else setContacts(c.data||[])}void load();return()=>{active=false}},[db]);
 return <>{debt?<section className="fin-panel fin-debt-intro"><div><span className="fin-eyebrow">TUS COMPROMISOS</span><h2>Deudas y préstamos</h2><p>Organiza tus deudas y lleva el control de cada cuota.</p></div><button type="button" className="fin-primary" onClick={()=>{setSaved(false);setAdding(true)}}>+ Registrar deuda</button></section>:<PrivateObligations url={url} publicKey={publicKey} scope="receivable" onAdd={()=>setAdding(true)}/>} {error&&<p role="alert">{error}</p>}{saved&&<p role="status" className="fin-debt-success">Tu deuda se guardó y sus cuotas están en el calendario.</p>}{adding&&workspace&&<section className="fin-panel fin-receivable-form" ref={formRef}><button type="button" className="fin-receivable-close" onClick={()=>setAdding(false)}>Cerrar</button><ExistingObligation url={url} publicKey={publicKey} workspace={workspace} contacts={contacts} fixedKind={debt?"payable":"receivable"} onSaved={debt?()=>{setAdding(false);setSaved(true)}:undefined}/></section>}{debt&&workspace&&<DebtInstallments url={url} publicKey={publicKey} workspace={workspace} initialDebtId={initialDebtId} onDebtOpened={onDebtOpened}/>}</>;
}
