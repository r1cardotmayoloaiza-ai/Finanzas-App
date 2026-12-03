"use client";
import { createBrowserClient } from "@supabase/ssr";
import { useEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "../../lib/config";

type Contact = {id:string;name:string};
export function ExistingObligation({url,publicKey,workspace,contacts,fixedKind}:{url:string;publicKey:string;workspace:string;contacts:Contact[];fixedKind?:'receivable'|'payable'}) {
 const client=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
 const [available,setAvailable]=useState(false); const [notice,setNotice]=useState(''); const [busy,setBusy]=useState(false);
 const lock=useRef(false); const pending=useRef<{signature:string;key:string}|null>(null);
 useEffect(()=>{let active=true;void client.schema('finanza_core').from('obligation_openings').select('obligation_id').limit(1).then(({error})=>{if(active)setAvailable(!error)});return()=>{active=false}},[client]);
 const save=async(form:FormData)=>{
  if(lock.current)return;
  const original=Number(form.get('original')), balance=Number(form.get('balance'));
  const params={p_workspace:workspace,p_kind:String(form.get('kind')),p_description:String(form.get('name')||'').trim(),p_contact:String(form.get('contact')||'')||null,p_original:original,p_pending:balance,p_date:String(form.get('date')||''),p_notes:String(form.get('notes')||'').trim()||null};
  if(!params.p_description||!params.p_date||!Number.isSafeInteger(original)||!Number.isSafeInteger(balance)||original<=0||balance<=0||balance>original){setNotice('Revisa el nombre, la fecha y los valores de capital. El saldo debe ser positivo y no superar el valor original.');return;}
  const signature=JSON.stringify(params);if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  lock.current=true;setBusy(true);setNotice('');
  try {const result=await client.schema('finanza_core').rpc('create_existing_obligation',{...params,p_key:pending.current.key});if(result.error){setNotice('No se pudo guardar la obligación. Comprueba los datos y vuelve a intentarlo.');return}pending.current=null;setNotice('Obligación registrada. No se añadió dinero a tus cuentas.');window.dispatchEvent(new Event('finanza:refresh'));}
  catch {setNotice('No se pudo confirmar el resultado. Reintenta con los mismos datos para evitar duplicados.');}
  finally {lock.current=false;setBusy(false)}
 };
 if(!available)return <p>El registro de obligaciones anteriores aún no está habilitado en este entorno.</p>;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:appConfig.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return <section><h2>Registrar una obligación anterior</h2><p>Registra el capital pendiente sin crear un ingreso ni modificar el saldo de tus cuentas. Los pagos anteriores son información declarada.</p>{notice&&<p role="status">{notice}</p>}<form action={save} style={{display:'grid',gap:8,maxWidth:380}}>
 {fixedKind?<input type="hidden" name="kind" value={fixedKind}/>:<label>Tipo <select name="kind"><option value="payable">Dinero que debo</option><option value="receivable">Dinero que me deben</option></select></label>}
 <label>Nombre <input name="name" required maxLength={500}/></label>
 <label>Contacto (opcional) <select name="contact"><option value="">Sin contacto</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <label>Capital original en COP <input type="number" name="original" min="1" max="9007199254740991" step="1" required/></label>
 <label>Capital pendiente actual en COP <input type="number" name="balance" min="1" max="9007199254740991" step="1" required/></label>
 <label>Fecha del saldo declarado <input type="date" name="date" defaultValue={today} max={today} required/></label>
 <label>Observaciones (opcional) <textarea name="notes" maxLength={1000}/></label>
 <button disabled={busy}>Guardar obligación anterior</button></form></section>;
}
