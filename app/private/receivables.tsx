"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useEffect,useMemo,useRef,useState} from 'react';
import {PrivateObligations} from './private-obligations';
import {ExistingObligation} from './existing-obligation';
import {DebtInstallments} from './debt-installments';

type Contact={id:string;name:string};
export function Receivables({url,publicKey,debt=false}:{url:string;publicKey:string;debt?:boolean}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);
 const formRef=useRef<HTMLElement>(null);
 const [workspace,setWorkspace]=useState(''),[contacts,setContacts]=useState<Contact[]>([]),[error,setError]=useState(''),[adding,setAdding]=useState(false);
 useEffect(()=>{if(adding)formRef.current?.scrollIntoView({behavior:'smooth',block:'start'})},[adding]);
 useEffect(()=>{let active=true;async function load(){const w=await db.from('workspaces').select('id').order('created_at').limit(1);if(!active)return;if(w.error){setError('No se pudo cargar tu espacio.');return}const id=w.data?.[0]?.id;if(!id)return;setWorkspace(id);const c=await db.from('contacts').select('id,name').eq('workspace_id',id).eq('archived',false).order('name');if(!active)return;if(c.error)setError('No se pudieron cargar los contactos.');else setContacts(c.data||[])}void load();return()=>{active=false}},[db]);
 return <><PrivateObligations url={url} publicKey={publicKey} scope={debt?undefined:'receivable'} onAdd={()=>setAdding(true)}/>{debt&&workspace&&<DebtInstallments url={url} publicKey={publicKey} workspace={workspace}/>} {error&&<p role="alert">{error}</p>}{adding&&workspace&&<section className="fin-panel fin-receivable-form" ref={formRef}><button type="button" className="fin-receivable-close" onClick={()=>setAdding(false)}>Cerrar</button><ExistingObligation url={url} publicKey={publicKey} workspace={workspace} contacts={contacts} fixedKind={debt?"payable":"receivable"}/></section>}</>;
}
