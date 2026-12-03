"use client";
import {createBrowserClient} from '@supabase/ssr';
import {useEffect,useMemo,useState} from 'react';
import {PrivateObligations} from './private-obligations';
import {ExistingObligation} from './existing-obligation';

type Contact={id:string;name:string};
export function Receivables({url,publicKey}:{url:string;publicKey:string}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);
 const [workspace,setWorkspace]=useState(''),[contacts,setContacts]=useState<Contact[]>([]),[error,setError]=useState(''),[adding,setAdding]=useState(false);
 useEffect(()=>{let active=true;async function load(){const w=await db.from('workspaces').select('id').order('created_at').limit(1);if(!active)return;if(w.error){setError('No se pudo cargar tu espacio.');return}const id=w.data?.[0]?.id;if(!id)return;setWorkspace(id);const c=await db.from('contacts').select('id,name').eq('workspace_id',id).eq('archived',false).order('name');if(!active)return;if(c.error)setError('No se pudieron cargar los contactos.');else setContacts(c.data||[])}void load();return()=>{active=false}},[db]);
 return <><PrivateObligations url={url} publicKey={publicKey} scope="receivable" onAdd={()=>setAdding(true)}/>{error&&<p role="alert">{error}</p>}{adding&&workspace&&<section className="fin-panel fin-receivable-form"><button type="button" className="fin-receivable-close" onClick={()=>setAdding(false)}>Cerrar</button><ExistingObligation url={url} publicKey={publicKey} workspace={workspace} contacts={contacts} fixedKind="receivable"/></section>}</>;
}
