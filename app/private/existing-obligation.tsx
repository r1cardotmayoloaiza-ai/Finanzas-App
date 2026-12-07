"use client";
import {MoneyInput} from "./money-input";
import { createBrowserClient } from "@supabase/ssr";
import { useEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "../../lib/config";

type Contact = {id:string;name:string};
export function ExistingObligation({url,publicKey,workspace,contacts,fixedKind,onSaved}:{url:string;publicKey:string;workspace:string;contacts:Contact[];fixedKind?:'receivable'|'payable';onSaved?:()=>void}) {
 const client=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
 const [count,setCount]=useState('12'),[firstDue,setFirstDue]=useState('');
 const [available,setAvailable]=useState(false); const [notice,setNotice]=useState(''); const [busy,setBusy]=useState(false);
 const lock=useRef(false); const pending=useRef<{signature:string;key:string}|null>(null);
 useEffect(()=>{let active=true;void client.schema('finanza_core').from('obligation_openings').select('obligation_id').limit(1).then(({error})=>{if(active)setAvailable(!error)});return()=>{active=false}},[client]);
 const save=async(form:FormData)=>{
  if(lock.current)return;
  const balance=Number(form.get('balance')), original=fixedKind==='payable'?balance:Number(form.get('original'));
  const params={p_workspace:workspace,p_kind:String(form.get('kind')),p_description:String(form.get('name')||'').trim(),p_contact:String(form.get('contact')||'')||null,p_original:original,p_pending:balance,p_date:String(form.get('date')||''),p_notes:String(form.get('notes')||'').trim()||null};
  if(!params.p_description||!params.p_date||!Number.isSafeInteger(original)||!Number.isSafeInteger(balance)||original<=0||balance<=0||balance>original){setNotice('Revisa el nombre, la fecha y los valores de capital. El saldo debe ser positivo y no superar el valor original.');return;}
  const plan=fixedKind==='payable'?{p_creditor:String(form.get('creditor')||'').trim()||null,p_first_due:String(form.get('first_due')||''),p_count:Number(form.get('count')),p_amount:Number(form.get('monthly'))}:null;if(plan&&((!params.p_contact&&!plan.p_creditor)||!plan.p_first_due||!Number.isInteger(plan.p_count)||plan.p_count<1||plan.p_count>120||!Number.isSafeInteger(plan.p_amount)||plan.p_amount<1||plan.p_amount>9000000000000)){setNotice('Revisa la fecha, las cuotas y el valor mensual.');return;}
  const signature=JSON.stringify([params,plan]);if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  lock.current=true;setBusy(true);setNotice('');
  try {const result=plan?await client.schema('finanza_core').rpc('create_debt_plan',{p_workspace:workspace,p_key:pending.current.key,p_description:params.p_description,p_contact:params.p_contact,p_original:original,p_pending:balance,p_date:params.p_date,...plan}):await client.schema('finanza_core').rpc('create_existing_obligation',{...params,p_key:pending.current.key});if(result.error){setNotice(plan?'No se pudo guardar la deuda y sus cuotas. Verifica que la actualización de cuotas esté instalada en Supabase y revisa los datos.':'No se pudo guardar la obligación. Comprueba los datos y vuelve a intentarlo.');return}pending.current=null;setNotice(plan?'Deuda y cuotas guardadas. Ya aparecen en el calendario.':'Obligación registrada. No se añadió dinero a tus cuentas.');window.dispatchEvent(new Event('finanza:refresh'));onSaved?.();}
  catch {setNotice('No se pudo confirmar el resultado. Reintenta con los mismos datos para evitar duplicados.');}
  finally {lock.current=false;setBusy(false)}
 };
 if(!available&&fixedKind!=='payable')return <p>El registro de obligaciones anteriores aún no está habilitado en este entorno.</p>;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:appConfig.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const first=firstDue||today;const [y,m,day]=first.split('-').map(Number);const finalDate=new Date(Date.UTC(y,m-1+Number(count)-1,1));finalDate.setUTCDate(Math.min(day,new Date(Date.UTC(finalDate.getUTCFullYear(),finalDate.getUTCMonth()+1,0)).getUTCDate()));const endLabel=new Intl.DateTimeFormat('es-CO',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(finalDate);
 if(fixedKind==='payable')return <section className="fin-debt-form"><div className="fin-debt-form-heading"><span className="fin-eyebrow">NUEVA DEUDA</span><h2>Organiza tu deuda</h2><p>Cuéntanos los detalles y prepararemos tu calendario de pagos.</p></div>{notice&&<p role="alert" className="fin-alert">{notice}</p>}<form action={save} className="fin-form"><input type="hidden" name="kind" value="payable"/><input type="hidden" name="date" value={today}/><div className="fin-debt-form-group"><span className="fin-debt-step">01</span><div><h3>Identifica tu deuda</h3><label>Concepto<input name="name" required maxLength={100} placeholder="Ej. Crédito del carro"/></label><label>¿A quién le debes?<input name="creditor" required maxLength={120} placeholder="Nombre de la persona o entidad"/></label></div></div><div className="fin-debt-form-group"><span className="fin-debt-step">02</span><div><h3>Tu plan de pagos</h3><label>Saldo pendiente (COP)<MoneyInput name="balance" min="1" max="9000000000000" required/></label><label>Cuota mensual (COP)<MoneyInput name="monthly" min="1" max="9000000000000" required/></label><label>Cuotas pendientes<select name="count" value={count} onChange={e=>setCount(e.target.value)}>{Array.from({length:120},(_,i)=><option key={i+1} value={i+1}>{i+1} {i===0?'cuota':'cuotas'}</option>)}</select></label><label>Fecha de la próxima cuota<input type="date" name="first_due" required value={first} onChange={e=>setFirstDue(e.target.value)}/></label></div></div><div className="fin-debt-timeline"><span>FECHA ESTIMADA DE LA ÚLTIMA CUOTA</span><strong>{endLabel}</strong><small>Según las fechas que ingresaste. Puedes registrar los intereses al pagar.</small></div><button className="fin-primary" disabled={busy}>{busy?'Guardando…':'Guardar deuda'}</button></form></section>;
 return <section><h2>Registrar una obligación anterior</h2><p>Registra el capital pendiente sin crear un ingreso ni modificar el saldo de tus cuentas. Los pagos anteriores son información declarada.</p>{notice&&<p role="status">{notice}</p>}<form action={save} style={{display:'grid',gap:8,maxWidth:380}}>
 {fixedKind?<input type="hidden" name="kind" value={fixedKind}/>:<label>Tipo <select name="kind"><option value="payable">Dinero que debo</option><option value="receivable">Dinero que me deben</option></select></label>}
 <label>Nombre <input name="name" required maxLength={500}/></label>
 <label>Contacto (opcional) <select name="contact"><option value="">Sin contacto</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <label>Capital original en COP <MoneyInput  name="original" min="1" max="9007199254740991" step="1" required/></label>
 <label>Capital pendiente actual en COP <MoneyInput  name="balance" min="1" max="9007199254740991" step="1" required/></label>
 <label>Fecha del saldo declarado <input type="date" name="date" defaultValue={today} max={today} required/></label>
 <label>Observaciones (opcional) <textarea name="notes" maxLength={1000}/></label>
 <button disabled={busy}>Guardar obligación anterior</button></form></section>;
}
