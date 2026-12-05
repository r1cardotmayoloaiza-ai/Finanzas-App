"use client";
import {MoneyInput} from "./money-input";
import {GoalContribution} from './goal-contribution';
import {ArrowUpRight,Bell,CalendarDays,Check,Flag,Gauge,Link2,Pencil,PiggyBank,Plus,Sparkles,Target,Trash2,Trophy,Unlink,X} from 'lucide-react';
import {createBrowserClient} from '@supabase/ssr';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {savingsByMonth} from '../../lib/savings-months.mjs';

type Item={id:string;title:string;target_cop:number|null;progress_cop:number|null;due_on:string|null;completed:boolean};
type Kind='goal'|'reminder';
type Account={id:string;name:string;kind:string;archived?:boolean};
type PocketRow={id:string;name:string;account_id:string;reserved_cop:number|string;archived?:boolean};
type PocketEvent={id:string;pocket_id:string;delta_cop:number|string;created_at:string};
type PotRow={id:string;name:string};
type PotTx={id:string;pot_id:string;amount_cop:number|string;created_at:string;kind:'deposit'|'withdrawal'};

type LinkablePocket={
 key:string;
 kind:'pot'|'pocket';
 name:string;
 subtitle:string;
 balance:number;
 monthlyPace:number;
};

const money=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
const linksStorageKey=(workspace:string)=>`finanza:goal-pockets:${workspace}`;
const paceStorageKey=(workspace:string)=>`finanza:goal-pace:${workspace}`;

function bogotaMonthKey(iso:string){
 const d=new Date(iso);
 if(!Number.isFinite(d.getTime()))return '';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit'}).formatToParts(d);
 const y=parts.find(p=>p.type==='year')?.value;
 const m=parts.find(p=>p.type==='month')?.value;
 return y&&m?`${y}-${m}`:'';
}

function estimatePocketMonthlyPace(deltas:{delta:number;created_at:string}[]):number{
 if(!deltas.length)return 0;
 const byMonth=new Map<string,number>();
 for(const entry of deltas){
  const k=bogotaMonthKey(entry.created_at);
  if(!k)continue;
  byMonth.set(k,(byMonth.get(k)||0)+entry.delta);
 }
 const recent=[...byMonth.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,3);
 if(!recent.length)return 0;
 const netSum=recent.reduce((acc,[,val])=>acc+val,0);
 if(netSum<=0)return 0;
 return Math.round(netSum/recent.length);
}

function estimateArrivalLabel(monthsNeeded:number):string{
 const now=new Date();
 const targetDate=new Date(now.getFullYear(),now.getMonth()+monthsNeeded,1);
 return new Intl.DateTimeFormat('es-CO',{month:'long',year:'numeric'}).format(targetDate);
}

function monthsUntilDate(dueOn:string):number|null{
 const parts=dueOn.split('-').map(Number);
 if(parts.length!==3||parts.some(n=>!Number.isFinite(n)))return null;
 const due=new Date(parts[0],parts[1]-1,parts[2]);
 const now=new Date();
 const diffDays=(due.getTime()-now.getTime())/(1000*60*60*24);
 if(diffDays<=0)return 0;
 return Math.max(0.25,diffDays/30.4375);
}

function GoalRunnerTrack({pct,title,target,accumulated,hideValues}:{pct:number;title:string;target:number;accumulated:number;hideValues:boolean}){
 const clamped=Math.min(100,Math.max(0,pct));
 const finished=clamped>=100;
 return (
  <div className={`fin-goal-track-card ${finished?'is-finished':''}`}>
   <div className="fin-goal-track-head">
    <div>
     <span className="fin-goal-kicker">TU CARRERA HACIA EL SUEÑO</span>
     <h3>{title}</h3>
    </div>
    <div className="fin-goal-pct-badge" aria-label={`Avance ${pct}%`}>
     {finished?<Trophy size={15}/>:<Gauge size={15}/>}
     <span>{pct}%</span>
    </div>
   </div>

   <div className="fin-goal-stage" aria-hidden={hideValues?true:undefined}>
    <div className="fin-goal-sky-glow"/>
    <div className="fin-goal-milestones">
     {[25,50,75].map(mark=>(
      <span key={mark} className={`fin-goal-mark ${clamped>=mark?'is-passed':''}`} style={{left:`${mark}%`}}>
       <i/>
       <small>{mark}%</small>
      </span>
     ))}
    </div>

    <div className="fin-goal-runner-slot" style={{left:`clamp(6%, ${clamped}%, 88%)`}}>
     <span className="fin-goal-runner-bubble fin-money">
      {finished?'¡Meta lograda!':`${pct}%`}
     </span>
     <div className={`fin-goal-runner ${finished?'is-celebrating':'is-running'}`}>
      <span className="fin-runner-wind"/>
      <svg viewBox="0 0 64 64" width="54" height="54" role="img" aria-label={finished?'Persona celebrando la meta':'Persona corriendo hacia la meta'}>
       <circle cx="34" cy="12" r="5.5" fill="#ffffff"/>
       <path className="fin-runner-torso" d="M29 19 L36 19 L33 34 L25 33 Z" fill="#52edb8" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round"/>
       <g className="fin-runner-arm-a">
        <path d="M33 21 L43 26 L48 21" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
       </g>
       <g className="fin-runner-arm-b">
        <path d="M29 21 L20 26 L16 22" fill="none" stroke="#a6d0ff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
       </g>
       <g className="fin-runner-leg-a">
        <path d="M31 33 L40 43 L47 41" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
       </g>
       <g className="fin-runner-leg-b">
        <path d="M27 33 L21 44 L14 48" fill="none" stroke="#a6d0ff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
       </g>
      </svg>
     </div>
    </div>

    <div className={`fin-goal-finish ${finished?'is-reached':''}`}>
     <span className="fin-goal-finish-flag">
      {finished?<Trophy size={19}/>:<Flag size={18}/>}
     </span>
     <small>META</small>
    </div>

    <div className="fin-goal-road">
     <div className="fin-goal-road-fill" style={{width:`${clamped}%`}}/>
     <div className="fin-goal-road-dashes"/>
    </div>
   </div>

   <div className="fin-goal-track-foot">
    <span>Inicio ($0)</span>
    <span className="fin-money">
     {money.format(accumulated)} / {money.format(target)}
    </span>
   </div>
  </div>
 );
}

export function Planning({url,publicKey,kind,onNavigate}:{url:string;publicKey:string;kind:Kind;onNavigate?:(view:string)=>void}){
 const db=useMemo(()=>createBrowserClient(url,publicKey).schema('finanza_core'),[url,publicKey]);
 const [workspace,setWorkspace]=useState(''),[items,setItems]=useState<Item[]|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState<Item|null>(null);
 const [selectedId,setSelectedId]=useState(''),[linkable,setLinkable]=useState<LinkablePocket[]>([]),[linksByGoal,setLinksByGoal]=useState<Record<string,string[]>>({}),[paceByGoal,setPaceByGoal]=useState<Record<string,string>>({}),[formOpen,setFormOpen]=useState(false);
 const version=useRef(0),lock=useRef(false),pending=useRef<{signature:string;id:string}|null>(null),goalDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=goalDialog.current;if(!d||kind!=='goal')return;if(formOpen&&!d.open)d.showModal();else if(!formOpen&&d.open)d.close()},[formOpen,kind]);

 const load=useCallback(async()=>{
  const v=++version.current;
  setItems(null);
  setMessage('');
  const space=await db.from('workspaces').select('id').order('created_at').limit(1);
  if(v!==version.current)return false;
  if(space.error){setMessage('No se pudo cargar tu espacio.');return false;}
  const id=space.data?.[0]?.id as string|undefined;
  setWorkspace(id||'');
  if(!id){setMessage('Crea primero tu espacio financiero en Inicio.');return false;}
  const result=await db.from('planning_items').select('id,title,target_cop,progress_cop,due_on,completed').eq('workspace_id',id).eq('kind',kind).eq('archived',false).order('created_at',{ascending:false}).limit(501);
  if(v!==version.current)return false;
  if(result.error){setMessage('Esta sección todavía no está habilitada en la base de datos.');return false;}
  const loadedItems=result.data as Item[];
  setItems(loadedItems);

  if(kind==='goal'){
   try{
    const rawLinks=localStorage.getItem(linksStorageKey(id));
    if(rawLinks)setLinksByGoal(JSON.parse(rawLinks));
    const rawPace=localStorage.getItem(paceStorageKey(id));
    if(rawPace)setPaceByGoal(JSON.parse(rawPace));
   }catch{}

   const collected:LinkablePocket[]=[];
   try{
    const [potsRes,depRes,wdRes]=await Promise.all([
     db.from('savings_pots').select('id,name').eq('workspace_id',id).order('id').limit(200),
     db.from('savings_deposits').select('id,pot_id,amount_cop,created_at').eq('workspace_id',id).order('id').limit(1000),
     db.from('savings_withdrawals').select('id,pot_id,amount_cop,created_at').eq('workspace_id',id).order('id').limit(1000)
    ]);
    if(v!==version.current)return true;
    if(!potsRes.error&&!depRes.error&&!wdRes.error&&potsRes.data){
     const deps=((depRes.data||[]) as Omit<PotTx,'kind'>[]).map(x=>({...x,kind:'deposit' as const}));
     const wds=((wdRes.data||[]) as Omit<PotTx,'kind'>[]).map(x=>({...x,kind:'withdrawal' as const}));
     const allTx=[...deps,...wds];
     for(const pot of potsRes.data as PotRow[]){
      const tx=allTx.filter(t=>t.pot_id===pot.id);
      const balance=tx.reduce((sum,t)=>sum+(t.kind==='withdrawal'?-Number(t.amount_cop):Number(t.amount_cop)),0);
      const months=savingsByMonth(tx).slice(0,3);
      const monthlyPace=months.length?Math.max(0,Math.round(months.reduce((s,m)=>s+Number(m.deposited-m.withdrawn),0)/months.length)):0;
      collected.push({
       key:`pot:${pot.id}`,
       kind:'pot',
       name:pot.name,
       subtitle:'Ahorro independiente',
       balance:Math.max(0,balance),
       monthlyPace
      });
     }
    }
   }catch{}

   try{
    const [accRes,pockRes,evRes]=await Promise.all([
     db.from('accounts').select('id,name,kind,archived').eq('workspace_id',id).limit(200),
     db.from('pockets').select('id,name,account_id,reserved_cop,archived').eq('workspace_id',id).limit(200),
     db.from('pocket_events').select('id,pocket_id,delta_cop,created_at').eq('workspace_id',id).order('created_at',{ascending:false}).limit(1000)
    ]);
    if(v!==version.current)return true;
    if(!pockRes.error&&pockRes.data){
     const accounts=((accRes.data||[]) as Account[]).filter(a=>!a.archived);
     const activePockets=(pockRes.data as PocketRow[]).filter(p=>!p.archived);
     const evs=(evRes.data||[]) as PocketEvent[];
     for(const p of activePockets){
      const accName=accounts.find(a=>a.id===p.account_id)?.name||'Cuenta';
      const pEvents=evs.filter(e=>e.pocket_id===p.id).map(e=>({delta:Number(e.delta_cop),created_at:e.created_at}));
      collected.push({
       key:`pocket:${p.id}`,
       kind:'pocket',
       name:p.name,
       subtitle:`Bolsillo en ${accName}`,
       balance:Math.max(0,Number(p.reserved_cop)),
       monthlyPace:estimatePocketMonthlyPace(pEvents)
      });
     }
    }
   }catch{}

   if(v===version.current)setLinkable(collected);
  }
  return true;
 },[db,kind]);

 useEffect(()=>{
  setEditing(null);
  void load();
  const refresh=()=>void load();
  window.addEventListener('finanza:refresh',refresh);
  return()=>{++version.current;window.removeEventListener('finanza:refresh',refresh);};
 },[load]);

 useEffect(()=>{
  if(kind!=='goal'||!items)return;
  if(items.length===0){setSelectedId('');return;}
  if(!selectedId||!items.some(item=>item.id===selectedId)){
   setSelectedId(items[0].id);
  }
 },[items,kind,selectedId]);

 function togglePocketLink(goalId:string,pocketKey:string){
  if(!workspace)return;
  setLinksByGoal(prev=>{
   const current=prev[goalId]||[];
   const nextList=current.includes(pocketKey)?current.filter(k=>k!==pocketKey):[...current,pocketKey];
   const next={...prev,[goalId]:nextList};
   try{localStorage.setItem(linksStorageKey(workspace),JSON.stringify(next));}catch{}
   return next;
  });
 }

 function updateGoalPace(goalId:string,rawValue:string){
  if(!workspace)return;
  const clean=rawValue.replace(/[^\d]/g,'');
  setPaceByGoal(prev=>{
   const next={...prev};
   if(!clean)delete next[goalId];
   else next[goalId]=clean;
   try{localStorage.setItem(paceStorageKey(workspace),JSON.stringify(next));}catch{}
   return next;
  });
 }

 async function save(form:FormData){
  if(lock.current)return;
  const title=String(form.get('title')||'').trim(),due=String(form.get('due')||'')||null,target=kind==='goal'?Number(form.get('target')):null,progress=kind==='goal'?Number(form.get('progress')):null;
  if(!workspace||!title||title.length>120||(kind==='reminder'&&!due)||(kind==='goal'&&(!Number.isSafeInteger(target)||!Number.isSafeInteger(progress)||target!<1||target!>9000000000000||progress!<0||progress!>9000000000000))){setMessage('Revisa el nombre, la fecha y los valores.');return;}
  const signature=JSON.stringify([workspace,kind,title,due,target,progress,editing?.id]);
  if(pending.current?.signature!==signature)pending.current={signature,id:editing?.id||crypto.randomUUID()};
  lock.current=true;setBusy(true);setMessage('');
  try{
   const r=await db.rpc('save_planning_item',{p_id:pending.current.id,p_workspace:workspace,p_kind:kind,p_title:title,p_target:target,p_progress:progress,p_due:due,p_completed:editing?.completed||false});
   if(r.error){setMessage('No se pudo guardar. Reintenta con los mismos datos.');return;}
   const savedId=pending.current.id;
   pending.current=null;
   setEditing(null);
   setFormOpen(false);
   if(await load()){
    if(kind==='goal')setSelectedId(savedId);
    setMessage('Guardado correctamente.');
   }
  }catch{setMessage('No se pudo confirmar el guardado. Reintenta con los mismos datos.');}
  finally{lock.current=false;setBusy(false);}
 }

 async function archive(item:Item){
  if(lock.current||!window.confirm(`¿Archivar «${item.title}»?`))return;
  lock.current=true;setBusy(true);
  try{
   const r=await db.rpc('archive_planning_item',{p_workspace:workspace,p_id:item.id});
   if(r.error){setMessage('No se pudo archivar.');return;}
   setEditing(null);
   if(await load())setMessage('Archivado.');
  }catch{setMessage('No se pudo confirmar el cambio.');}
  finally{lock.current=false;setBusy(false);}
 }

 async function toggle(item:Item){
  if(lock.current)return;
  lock.current=true;setBusy(true);
  try{
   const r=await db.rpc('save_planning_item',{p_id:item.id,p_workspace:workspace,p_kind:'reminder',p_title:item.title,p_target:null,p_progress:null,p_due:item.due_on,p_completed:!item.completed});
   if(r.error){setMessage('No se pudo actualizar.');return;}
   await load();
  }catch{setMessage('No se pudo confirmar el cambio.');}
  finally{lock.current=false;setBusy(false);}
 }

 const activeGoal=kind==='goal'?(items?.find(item=>item.id===selectedId)||items?.[0]||null):null;

 const activeStats=useMemo(()=>{
  if(!activeGoal)return null;
  const target=Math.max(1,Number(activeGoal.target_cop||0));
  const manual=Math.max(0,Number(activeGoal.progress_cop||0));
  const linkedKeys=linksByGoal[activeGoal.id]||[];
  const linkedPockets=linkable.filter(p=>linkedKeys.includes(p.key));
  const linkedTotal=linkedPockets.reduce((sum,p)=>sum+p.balance,0);
  const accumulated=manual+linkedTotal;
  const remaining=Math.max(0,target-accumulated);
  const pct=Math.round((accumulated/target)*100);
  const detectedPace=linkedPockets.reduce((sum,p)=>sum+p.monthlyPace,0);
  const customPaceStr=paceByGoal[activeGoal.id];
  const hasCustomPace=customPaceStr!==undefined&&customPaceStr!=='';
  const effectivePace=hasCustomPace?Number(customPaceStr):detectedPace;
  const monthsNeeded=remaining>0&&effectivePace>0?Math.ceil(remaining/effectivePace):0;
  const dueMonths=activeGoal.due_on?monthsUntilDate(activeGoal.due_on):null;
  const requiredMonthly=dueMonths&&dueMonths>0&&remaining>0?Math.ceil(remaining/dueMonths):0;
  const projectedAtDue=dueMonths!==null?accumulated+Math.round(effectivePace*dueMonths):null;
  const missingAtDue=projectedAtDue!==null?Math.max(0,target-projectedAtDue):null;
  return {target,manual,linkedKeys,linkedPockets,linkedTotal,accumulated,remaining,pct,detectedPace,hasCustomPace,customPaceStr:customPaceStr||'',effectivePace,monthsNeeded,dueMonths,requiredMonthly,missingAtDue};
 },[activeGoal,linkable,linksByGoal,paceByGoal]);

 const sharedPocketKeys=useMemo(()=>{
  const counts=new Map<string,number>();
  for(const keys of Object.values(linksByGoal)){
   for(const k of keys)counts.set(k,(counts.get(k)||0)+1);
  }
  return counts;
 },[linksByGoal]);

 if(kind==='reminder'){
  return <section className="fin-panel fin-reminders"><div className="fin-reminders-head"><div><span className="fin-eyebrow">TU PLANIFICACIÓN</span><h2>Recordatorios</h2><p>Tus fechas importantes, siempre a la vista.</p></div><span className="fin-reminders-icon"><Bell size={23}/></span></div>{items===null?message?<p role="status">{message}</p>:<p className="fin-inline-loading" role="status">Cargando recordatorios…</p>:<>{items.length>500&&<p>Se muestran los primeros 500 registros.</p>}{items.length===0?<div className="fin-reminders-empty"><CalendarDays size={24}/><strong>Tu agenda está lista</strong><span>Añade una fecha para tenerla presente.</span></div>:<ul className="fin-reminders-list">{items.slice(0,500).map(item=><li key={item.id}><span className="fin-reminder-date"><CalendarDays size={19}/></span><div className="fin-reminder-info"><strong>{item.title}</strong><small>{item.due_on?item.due_on.split('-').reverse().join('/'):''} · {item.completed?'Completado':'Pendiente'}</small></div><div className="fin-reminder-actions"><button type="button" disabled={busy} onClick={()=>void toggle(item)}>{item.completed?'Reabrir':<><Check size={15}/> Completar</>}</button><button type="button" disabled={busy} onClick={()=>{pending.current=null;setEditing(item)}}>Editar</button><button type="button" disabled={busy} onClick={()=>void archive(item)}>Archivar</button></div></li>)}</ul>}<details className="fin-reminder-add" open={editing?true:undefined}><summary><Plus size={18}/> {editing?'Editar recordatorio':'Añadir recordatorio'}</summary><form action={save} className="fin-form" key={`reminder-${editing?.id||'new'}`}><label>Nombre<input name="title" required maxLength={120} defaultValue={editing?.title||''}/></label><label>Fecha<input type="date" name="due" required defaultValue={editing?.due_on||''}/></label><button className="fin-primary" disabled={busy}>{busy?'Guardando…':'Guardar recordatorio'}</button>{editing&&<button type="button" onClick={()=>{pending.current=null;setEditing(null)}} disabled={busy}>Cancelar edición</button>}</form></details>{message&&<p role="status">{message}</p>}<small className="fin-reminders-note">Estos recordatorios son para consultar aquí; no envían avisos automáticos ni registran pagos.</small></>}</section>;
 }

 return (
  <div className="fin-goals-wrap">
   <section className="fin-panel fin-goals-hero">
    <div className="fin-goals-top">
     <div>
      <span className="fin-eyebrow">TUS SUEÑOS Y METAS</span>
      <h2>Corre hacia tu próximo objetivo</h2>
      <p>Sigue tu avance en vivo, vincula tus bolsillos de ahorro y calcula cuánto te falta al ritmo actual.</p>
     </div>
     <button type="button" className="fin-primary" data-tour-new-goal onClick={()=>{pending.current=null;setEditing(null);setFormOpen(true);}}>
      <Plus size={17}/> Nuevo sueño
     </button>
    </div>

    {items===null?(
     message?<p className="fin-alert" role="status">{message}</p>:<p className="fin-inline-loading" role="status">Cargando tus sueños y metas…</p>
    ):items.length===0?(
     <div className="fin-goals-empty-stage">
      <GoalRunnerTrack pct={0} title="Tu primer sueño te espera" target={1000000} accumulated={0} hideValues={false}/>
      <div className="fin-goals-empty-note">
       <Sparkles size={18}/>
       <div>
        <strong>Crea tu primer sueño</strong>
        <p>Luego podrás vincular tus bolsillos de ahorro para ver al corredor avanzar y proyectar cuánto te falta.</p>
       </div>
      </div>
     </div>
    ):(
     <>

      {activeGoal&&activeStats&&(
       <>
        <GoalRunnerTrack pct={activeStats.pct} title={activeGoal.title} target={activeStats.target} accumulated={activeStats.accumulated} hideValues={false}/>
        <GoalContribution url={url} publicKey={publicKey} workspace={workspace} goalId={activeGoal.id} pots={activeStats.linkedPockets.filter(p=>p.kind==='pot').map(p=>({id:p.key.slice(4),name:p.name}))} onNavigate={onNavigate}/>
              {items.length>1&&(
       <div className="fin-goal-selector" role="tablist" aria-label="Elige un sueño">
        {items.slice(0,500).map(item=>{
         const itemTarget=Math.max(1,Number(item.target_cop||0));
         const itemLinked=(linksByGoal[item.id]||[]).reduce((sum,k)=>sum+(linkable.find(p=>p.key===k)?.balance||0),0);
         const itemPct=Math.min(100,Math.round(((Number(item.progress_cop||0)+itemLinked)/itemTarget)*100));
         return (
          <button key={item.id} type="button" role="tab" aria-selected={activeGoal?.id===item.id} className={activeGoal?.id===item.id?'is-active':''} onClick={()=>setSelectedId(item.id)}>
           <span>{item.title}</span>
           <b>{itemPct}%</b>
          </button>
         );
        })}
       </div>
      )}


        <div className="fin-goal-section">
         <div className="fin-goal-section-head">
          <div>
           <span className="fin-eyebrow">TU DIAGNÓSTICO</span>
           <h3>¿Cómo voy?</h3>
          </div>
          <div className="fin-goal-card-actions">
           <button type="button" className="fin-lock-btn-secondary" disabled={busy} onClick={()=>{pending.current=null;setEditing(activeGoal);setFormOpen(true);}}>
            <Pencil size={14}/> Editar
           </button>
           <button type="button" className="fin-lock-btn-danger" disabled={busy} onClick={()=>void archive(activeGoal)}>
            <Trash2 size={14}/> Archivar
           </button>
          </div>
         </div>

         <div className="fin-goal-stats-grid">
          <article className="fin-goal-stat">
           <span>Llevas reunido</span>
           <strong className="fin-money">{money.format(activeStats.accumulated)}</strong>
           <small>
            Manual: <span className="fin-money">{money.format(activeStats.manual)}</span> · Bolsillos: <span className="fin-money">{money.format(activeStats.linkedTotal)}</span>
           </small>
          </article>

          <article className="fin-goal-stat">
           <span>Meta del sueño</span>
           <strong className="fin-money">{money.format(activeStats.target)}</strong>
           <small>{activeGoal.due_on?`Objetivo: ${activeGoal.due_on.split('-').reverse().join('/')}`:'Sin fecha límite definida'}</small>
          </article>

          <article className={`fin-goal-stat ${activeStats.remaining===0?'is-done':''}`}>
           <span>Te falta por reunir</span>
           <strong className="fin-money">{activeStats.remaining===0?'¡Meta alcanzada!':money.format(activeStats.remaining)}</strong>
           <small>{activeStats.remaining===0?'Ya cubriste el 100% de este sueño.':`Equivale al ${Math.max(0,100-activeStats.pct)}% restante`}</small>
          </article>

          <article className="fin-goal-stat is-pace">
           <span>Si sigues como vas</span>
           {activeStats.remaining===0?(
            <>
             <strong>Objetivo cumplido</strong>
             <small>Puedes ajustar la meta o empezar un nuevo sueño.</small>
            </>
           ):activeStats.effectivePace>0?(
            <>
             <strong>~{activeStats.monthsNeeded} {activeStats.monthsNeeded===1?'mes':'meses'}</strong>
             <small>
              Ritmo: <span className="fin-money">{money.format(activeStats.effectivePace)}</span>/mes · Llegarías en {estimateArrivalLabel(activeStats.monthsNeeded)}
             </small>
            </>
           ):(
            <>
             <strong>Sin ritmo medido</strong>
             <small>Vincula un bolsillo con aportes o escribe tu ritmo mensual abajo.</small>
            </>
           )}
          </article>
         </div>

         {activeStats.remaining>0&&(
          <div className="fin-goal-projection-box">
           <div className="fin-goal-pace-row">
            <div>
             <strong>Proyección con ritmo mensual</strong>
             <p>
              {activeStats.hasCustomPace
               ?'Usando el aporte mensual que escribiste para simular tu meta.'
               :activeStats.detectedPace>0
               ?`Calculado automáticamente según el promedio mensual de tus bolsillos vinculados (${money.format(activeStats.detectedPace)}/mes).`
               :'Simula cuánto puedes apartar cada mes para ver cuánto te faltaría.'}
             </p>
            </div>
            <label className="fin-goal-pace-input">
             Aporte mensual (COP)
             <div className="fin-goal-pace-field">
              <input
               type="text"
               inputMode="numeric"
               placeholder={activeStats.detectedPace>0?String(activeStats.detectedPace):'Ej. 300000'}
               value={activeStats.customPaceStr}
               onChange={e=>updateGoalPace(activeGoal.id,e.target.value)}
              />
              {activeStats.hasCustomPace&&(
               <button type="button" onClick={()=>updateGoalPace(activeGoal.id,'')}>Auto</button>
              )}
             </div>
            </label>
           </div>

           {activeGoal.due_on&&activeStats.dueMonths!==null&&(
            <div className={`fin-goal-deadline-alert ${activeStats.missingAtDue===0?'is-on-track':'is-behind'}`}>
             <Target size={17}/>
             <div>
              {activeStats.dueMonths===0?(
               <span>La fecha objetivo ya pasó y aún faltan <strong className="fin-money">{money.format(activeStats.remaining)}</strong>.</span>
              ):activeStats.missingAtDue===0?(
               <span>¡Vas a tiempo! A este ritmo superarás o completarás tu meta antes del <b>{activeGoal.due_on.split('-').reverse().join('/')}</b>.</span>
              ):(
               <span>
                Si sigues a <strong className="fin-money">{money.format(activeStats.effectivePace)}/mes</strong>, para tu fecha objetivo todavía te faltarían{' '}
                <strong className="fin-money">{money.format(activeStats.missingAtDue??activeStats.remaining)}</strong>. Necesitarías apartar{' '}
                <strong className="fin-money">{money.format(activeStats.requiredMonthly)}/mes</strong>.
               </span>
              )}
             </div>
            </div>
           )}
          </div>
         )}
        </div>

        <div className="fin-goal-section">
         <div className="fin-goal-section-head">
          <div>
           <span className="fin-eyebrow">CONECTA TU AHORRO REAL</span>
           <h3>Bolsillos de ahorro vinculados</h3>
           <p>Vincula tus ahorros independientes o bolsillos en cuentas para mostrar su saldo en esta meta. Los vínculos se guardan solo en este navegador.</p>
          </div>
          {onNavigate&&(
           <button type="button" className="fin-lock-btn-secondary" onClick={()=>onNavigate('Bolsillos de ahorro')}>
            <PiggyBank size={15}/> Ir a bolsillos <ArrowUpRight size={14}/>
           </button>
          )}
         </div>

         {linkable.length===0?(
          <div className="fin-goal-no-pockets">
           <PiggyBank size={22}/>
           <div>
            <strong>Todavía no tienes bolsillos ni ahorros independientes</strong>
            <p>Crea uno en «Bolsillos de ahorro» y vuelve aquí para vincularlo con «{activeGoal.title}».</p>
           </div>
           {onNavigate&&(
            <button type="button" className="fin-primary" onClick={()=>onNavigate('Bolsillos de ahorro')}>
             Crear bolsillo <ArrowUpRight size={15}/>
            </button>
           )}
          </div>
         ):(
          <div className="fin-goal-pockets-grid">
           {linkable.map(pocket=>{
            const linked=activeStats.linkedKeys.includes(pocket.key);
            const sharedCount=sharedPocketKeys.get(pocket.key)||0;
            return (
             <button
              key={pocket.key}
              type="button"
              className={`fin-goal-pocket-card ${linked?'is-linked':''}`}
              onClick={()=>togglePocketLink(activeGoal.id,pocket.key)}
              aria-pressed={linked}
             >
              <div className="fin-goal-pocket-top">
               <span className="fin-goal-pocket-icon">
                <PiggyBank size={18}/>
               </span>
               <span className={`fin-goal-pocket-pill ${linked?'is-linked':''}`}>
                {linked?<><Link2 size={13}/> Vinculado</>:<><Unlink size={13}/> Vincular</>}
               </span>
              </div>
              <strong>{pocket.name}</strong>
              <small>{pocket.subtitle}</small>
              <b className="fin-money">{money.format(pocket.balance)}</b>
              {pocket.monthlyPace>0&&(
               <em className="fin-goal-pocket-pace">Ritmo: +{money.format(pocket.monthlyPace)}/mes</em>
              )}
              {linked&&sharedCount>1&&(
               <em className="fin-goal-pocket-shared">También vinculado a otro sueño (no duplica saldo real)</em>
              )}
             </button>
            );
           })}
          </div>
         )}
        </div>
       </>
      )}
     </>
    )}
   </section>

   <dialog ref={goalDialog} className="fin-day-dialog fin-goal-form-dialog" aria-labelledby="fin-goal-form-title" onCancel={e=>{if(busy)e.preventDefault()}} onClose={()=>{if(!lock.current){setFormOpen(false);setEditing(null)}}}>
   {formOpen&&(
    <div className="fin-goal-form-panel">
     <div className="fin-goals-top">
      <div>
       <span className="fin-eyebrow">{editing?'ACTUALIZAR SUEÑO':'NUEVA META'}</span>
       <h2 id="fin-goal-form-title">{editing?`Editar «${editing.title}»`:'Añadir sueño o meta'}</h2>
       <p>El avance manual es opcional; puedes dejarlo en $0 y llevar el progreso con tus bolsillos vinculados.</p>
      </div>
      <button type="button" className="fin-modal-close" aria-label="Cerrar" disabled={busy} onClick={()=>{setFormOpen(false);setEditing(null)}}><X size={20}/></button>
     </div>
     <form action={save} className="fin-form fin-goal-form" key={`goal-${editing?.id||'new'}`}>
      <label>Nombre del sueño<input name="title" required maxLength={120} placeholder="Ej. Viaje, moto, fondo de emergencia" defaultValue={editing?.title||''}/></label>
      <div className="fin-two">
       <label>¿Cuánto quieres reunir? (COP)<MoneyInput name="target" inputMode="numeric" min="1" max="9000000000000" step="1" required defaultValue={editing?.target_cop??''}/></label>
       <label>¿Cuánto tienes ahorrado aparte? (COP)<MoneyInput name="progress" inputMode="numeric" min="0" max="9000000000000" step="1" required defaultValue={editing?.progress_cop??0}/></label>
      </div>
      <label>Fecha objetivo (opcional)<input type="date" name="due" defaultValue={editing?.due_on||''}/></label>
      <div className="fin-pay-form-actions">
       <button className="fin-primary" disabled={busy}>{busy?'Guardando…':editing?'Guardar cambios':'Crear sueño'}</button>
       {(editing||items&&items.length>0)&&(
        <button type="button" className="fin-lock-btn-secondary" onClick={()=>{pending.current=null;setEditing(null);setFormOpen(false);}} disabled={busy}>Cancelar</button>
       )}
      </div>
     </form>
     {message&&<p className="fin-pay-notice" role="status">{message}</p>}
    </div>
   )}
   </dialog>

   {message&&!formOpen&&!editing&&items&&items.length>0&&<p className="fin-pay-notice" role="status">{message}</p>}
  </div>
 );
}
