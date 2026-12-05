"use client";
import {useEffect} from 'react';
import {createBrowserClient} from '@supabase/ssr';
export function ActivityTracker({url,publicKey,userId}:{url:string;publicKey:string;userId:string}){
 useEffect(()=>{const client=createBrowserClient(url,publicKey);let sending=false;const ping=async()=>{if(document.visibilityState!=='visible'||sending)return;sending=true;try{await client.schema('finanza_core').rpc('touch_user_activity')}catch{}finally{sending=false}};void ping();const timer=window.setInterval(()=>void ping(),60000);const visible=()=>{if(document.visibilityState==='visible')void ping()};document.addEventListener('visibilitychange',visible);return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',visible)}},[url,publicKey,userId]);
 return null;
}
