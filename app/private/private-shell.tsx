"use client";
import {useEffect,useRef,useState} from 'react';
import {ArrowDownLeft,ArrowUpRight,CalendarDays,Eye,EyeOff,LayoutDashboard,LogOut,Menu,Moon,Plus,Sun,UserRound,WalletCards,X} from 'lucide-react';
import {DemoNavigation,SectionNavigation,sectionFor} from '../demo-modules';
import {DemoCalculators} from '../demo-calculators';
import {Budgets} from './budgets';
import {PrivateCalendar} from './calendar';
import {Planning} from './planning';
import {PrivateReports} from './reports';
import {PrivateGuides,PrivateSupport} from './guides';
import {PrivateWealth} from './wealth';
import {HelpAssistant} from './help-assistant';
import {Pockets} from './pockets';
import {CommercialInfo} from './commercial-info';
import {SalesGoals} from './sales-goals';
import {Onboarding,type ProfileConfig} from '../onboarding';
import {appConfig} from '../../lib/config';
import {experienceFor} from '../../lib/profile-experience';
import {ExperienceContext} from './experience-context';
import {MovementHistory} from './movement-history';
import {AccountsView} from './accounts-view';
import {Receivables} from './receivables';
import {ContactDetails} from './contact-details';
import {AppLockGate,AppLockSettings,LOCK_SESSION_KEY,readLockConfig} from './app-lock';
import {shouldLockAfterBackground} from '../../lib/lock-timeout.mjs';
import {QuickMovementModal} from './quick-movement-modal';
import {BrandedLoading} from './loading-indicator';
import {PushSettings} from './push-settings';
import './private.css';
type Theme='system'|'light'|'dark';
const dashboardViews=['Inicio','Mi dinero'];
const operationsViews=['Organización financiera','Deudas','Cuentas por cobrar','Cuentas por pagar','Clientes y proveedores','Transferencias'];
export function PrivateShell({dashboard,operations,logout,url,publicKey,production,displayName,avatarUrl}:{dashboard:React.ReactNode;operations:React.ReactNode;logout:()=>Promise<void>;url:string;publicKey:string;production:boolean;displayName:string;avatarUrl:string}){
 const [profile,setProfile]=useState<ProfileConfig|null>(null),[onboardingOpen,setOnboardingOpen]=useState(false),[profileUnavailable,setProfileUnavailable]=useState(false);
 const [active,setActive]=useState('Inicio'),[theme,setTheme]=useState<Theme>('system'),[simple,setSimple]=useState(false),[hidden,setHidden]=useState(false),[menu,setMenu]=useState(false),[collapsed,setCollapsed]=useState(false),[quick,setQuick]=useState(false);
 const [greeting,setGreeting]=useState('Hola'),[avatarFailed,setAvatarFailed]=useState(false);
 const [modalKind,setModalKind]=useState<'expense'|'income'|null>(null);
 const [expenseChoice,setExpenseChoice]=useState(false);
 const [modalAccountId,setModalAccountId]=useState('');
 const [openDebtId,setOpenDebtId]=useState('');
 useEffect(()=>{const handler=(event:Event)=>{const id=(event as CustomEvent<string>).detail;if(typeof id!=='string'||!id)return;setOpenDebtId(id);setActive('Deudas');setMenu(false);window.scrollTo({top:0,behavior:'auto'})};window.addEventListener('finanza:open-debt',handler);return()=>window.removeEventListener('finanza:open-debt',handler)},[]);
 useEffect(()=>{const handler=()=>{setActive('Cuentas');setMenu(false);setQuick(false);window.scrollTo({top:0,behavior:'auto'})};window.addEventListener('finanza:open-accounts',handler);return()=>window.removeEventListener('finanza:open-accounts',handler)},[]);
 useEffect(()=>{const handler=()=>{setActive('Movimientos');setMenu(false);setQuick(false);window.scrollTo({top:0,behavior:'auto'})};window.addEventListener('finanza:open-movements',handler);return()=>window.removeEventListener('finanza:open-movements',handler)},[]);
 const [lockConfig,setLockConfig]=useState<ReturnType<typeof readLockConfig>>(null);
 const [locked,setLocked]=useState(false);
 const [lockReady,setLockReady]=useState(false);
 const hiddenAt=useRef<number|null>(null);
 useEffect(()=>{const update=()=>{const hour=new Date().getHours();setGreeting(hour<12?'Buenos días':hour<18?'Buenas tardes':'Buenas noches');};update();const timer=window.setInterval(update,60000);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',update);};},[]);
 useEffect(()=>{try{const raw=localStorage.getItem('finanza:preferences');if(raw){const p=JSON.parse(raw);if(['system','light','dark'].includes(p.theme))setTheme(p.theme);setSimple(p.simple===true);setHidden(p.hidden===true);setCollapsed(p.collapsed===true)}}catch{}},[]);
 useEffect(()=>{
  const cfg=readLockConfig();
  setLockConfig(cfg);
  if(cfg?.enabled)setLocked(true);
  setLockReady(true);
  const onVis=()=>{
   const latest=readLockConfig();
   if(!latest?.enabled)return;
   if(document.visibilityState==='hidden'){hiddenAt.current=Date.now();}
   else if(hiddenAt.current){
    if(shouldLockAfterBackground(hiddenAt.current,Date.now())){
     try{sessionStorage.removeItem(LOCK_SESSION_KEY);}catch{}
     setLocked(true);
    }
    hiddenAt.current=null;
   }
  };
  document.addEventListener('visibilitychange',onVis);
  return()=>document.removeEventListener('visibilitychange',onVis);
 },[]);
 const unlock=()=>{try{sessionStorage.setItem(LOCK_SESSION_KEY,'1');}catch{}setLocked(false);};
 const lockNow=()=>{if(!lockConfig?.enabled){navigate('Configuración');return;}try{sessionStorage.removeItem(LOCK_SESSION_KEY);}catch{}setLocked(true);};
 const save=(p:{theme?:Theme;simple?:boolean;hidden?:boolean;collapsed?:boolean})=>{try{localStorage.setItem('finanza:preferences',JSON.stringify({theme,simple,hidden,collapsed,...p}))}catch{}};
 const navigate=(name:string)=>{setExpenseChoice(false);setActive(name==='Mi dinero'?'Movimientos':name==='Organización financiera'?'Cuentas por cobrar':name);setMenu(false);setQuick(false);window.scrollTo({top:0,behavior:'auto'});};
 const openMovementModal=(k:'expense'|'income',accountId='')=>{setExpenseChoice(false);setQuick(false);setMenu(false);setModalAccountId(accountId);setModalKind(k);};
 const choose=(kind:string)=>{if(kind==='income'||kind==='expense'){openMovementModal(kind);return;}setActive('Organización financiera');setQuick(false);setMenu(false);requestAnimationFrame(()=>{const details=document.getElementById('operaciones-obligaciones') as HTMLDetailsElement|null;if(details)details.open=true;window.dispatchEvent(new CustomEvent('finanza:operation',{detail:kind}));document.getElementById('organizar')?.scrollIntoView({behavior:'smooth',block:'start'});})};
 const showDashboard=dashboardViews.includes(active),showHistory=active==='Movimientos',showAccounts=active==='Cuentas',showOperations=operationsViews.includes(active),showPreferences=['Mi cuenta','Configuración'].includes(active);
 const showProfile=active==='Mi perfil'||onboardingOpen; const showTools=['Herramientas','Calculadoras financieras','Mi futuro financiero'].includes(active); const showBudgets=active==='Presupuestos'; const showCalendar=active==='Calendario'; const showReports=active==='Informes'; const showGuides=active==='Academia financiera'; const showSupport=active==='Ayuda y soporte'||active==='Solicitar mejoras'; const showWealth=active==='Mi patrimonio'; const showAssistant=active==='Asistente'; const showPockets=active==='Bolsillos de ahorro'; const showSales=active==='Metas de ventas'; const commercial=active==='Suscripción'?'subscription':active==='Referidos'?'referrals':null; const planningKind=active==='Ahorros'||active==='Mi crecimiento'?'goal':active==='Recordatorios'?'reminder':null; const pending=!showDashboard&&!showHistory&&!showAccounts&&!showOperations&&!showPreferences&&!showProfile&&!showTools&&!showBudgets&&!showCalendar&&!showReports&&!showGuides&&!showSupport&&!showWealth&&!showAssistant&&!showPockets&&!showSales&&!commercial&&!planningKind;
 const activeSection=sectionFor(active)?.title;
 if(!lockReady)return <BrandedLoading/>;
 return <div className={`fin-app ${simple?'fin-simple':''} ${profile?.text_size==='large'?'f3-large-text':''} ${hidden?'fin-hide-values':''} ${collapsed?'fin-collapsed':''}`} data-theme={theme} data-private-view={active}>
  <AppLockGate locked={locked} config={lockConfig} onUnlock={unlock} logout={logout}/>
  <QuickMovementModal open={modalKind!==null} initialKind={modalKind||'expense'} initialAccountId={modalAccountId||undefined} url={url} publicKey={publicKey} onClose={()=>setModalKind(null)} onSaved={()=>{setModalKind(null);if(!modalAccountId)navigate('Movimientos');}} onGoToAccounts={()=>{setModalKind(null);navigate('Cuentas');}}/>
  <a className="fin-skip" href="#contenido">Saltar al contenido</a>{(menu||quick)&&<button className="fin-backdrop" aria-label={menu?'Cerrar menú':'Cerrar registro rápido'} onClick={()=>{setMenu(false);setQuick(false);}}/>}
  <aside className={`fin-sidebar ${menu?'is-open':''}`} aria-label="Navegación principal"><div className="fin-brand"><button type="button" className="fin-brand-home" aria-label="Ir al inicio de FINANZA" onClick={()=>navigate('Inicio')}><img className="finanza-brand-image" src="/finanza-isotipo.png" alt="" width={48} height={48}/><strong>{appConfig.name}</strong></button><button className="fin-collapse" aria-label={collapsed?'Expandir menú':'Contraer menú'} onClick={()=>{setCollapsed(!collapsed);save({collapsed:!collapsed})}}><Menu size={19}/></button><button className="fin-close" aria-label="Cerrar menú" onClick={()=>setMenu(false)}><X size={20}/></button></div><DemoNavigation active={active} onNavigate={navigate}/><div className="fin-side-bottom">{production?'Tu espacio financiero':'Tu espacio de desarrollo'}</div></aside>
  <main className="fin-content" id="contenido"><header className="fin-header"><button className="fin-mobile-brand" type="button" aria-label="Ir al inicio de FINANZA" onClick={()=>navigate('Inicio')}><img src="/finanza-isotipo.png" alt="" width={38} height={38}/><span>FINANZA</span></button><div className="fin-header-copy"><span className="fin-eyebrow">TU ESPACIO FINANCIERO</span><h1>{active==='Inicio'?`${greeting}${displayName?`, ${displayName}`:''}.`:active==='Deudas'?'Deudas y préstamos':active}</h1><p>{production?'Consulta y organiza tu información financiera.':'Tu información autorizada en el entorno de desarrollo.'}</p></div><div className="fin-header-actions"><button className="fin-primary fin-register" onClick={()=>{setExpenseChoice(false);setQuick(!quick)}} aria-expanded={quick}><Plus size={18}/><span>Registrar</span></button><button className="fin-icon" onClick={()=>{setHidden(!hidden);save({hidden:!hidden})}} aria-label={hidden?'Mostrar valores':'Ocultar valores'} aria-pressed={hidden}>{hidden?<EyeOff size={19}/>:<Eye size={19}/>}</button><button className="fin-profile-avatar" type="button" onClick={()=>navigate('Mi cuenta')} aria-label="Abrir mi cuenta" title="Mi cuenta">{avatarUrl&&!avatarFailed?<img src={avatarUrl} alt="" referrerPolicy="no-referrer" onError={()=>setAvatarFailed(true)}/>:displayName?<span aria-hidden="true">{displayName.slice(0,1).toLocaleUpperCase('es')}</span>:<UserRound size={20} aria-hidden="true"/>}</button></div></header>
   <div className="fin-development" role="status"><span/> {production?'Versión de prueba · Usa solo datos ficticios mientras completamos la aplicación.':'Entorno de desarrollo · Usa solo datos de prueba.'}</div><SectionNavigation active={active} onNavigate={navigate} priorities={experienceFor(profile?.primary_profile,profile?.secondary_profiles).priorities} profile={profile?.primary_profile}/>
   {profileUnavailable&&!showProfile&&<p className="fin-alert" role="status">El perfil personalizado aún no está disponible en este entorno. Tus finanzas siguen accesibles.</p>}
   <div hidden={!showProfile}><Onboarding mode="private" url={url} publicKey={publicKey} onUnavailable={()=>setProfileUnavailable(true)} onProfile={value=>{setProfileUnavailable(false);setProfile(value);if(!value||!value.completed)setOnboardingOpen(true);if(value){setTheme(value.theme);setSimple(value.simple);setHidden(value.hide_values)}}} onDone={()=>{setOnboardingOpen(false);setActive('Inicio')}}/></div><ExperienceContext.Provider value={profile}><div hidden={!showDashboard||showProfile}>{dashboard}</div><div id="organizar" hidden={!showOperations||showProfile}>{active==='Deudas'&&!showProfile&&(hidden?<p>Activa «Mostrar valores» para consultar el detalle de obligaciones.</p>:<Receivables url={url} publicKey={publicKey} debt initialDebtId={openDebtId} onDebtOpened={()=>setOpenDebtId('')}/>)}{active==='Cuentas por cobrar'&&!showProfile&&(hidden?<p>Activa «Mostrar valores» para consultar tus cuentas por cobrar.</p>:<Receivables url={url} publicKey={publicKey}/>)}<details id="operaciones-obligaciones" hidden={active==='Deudas'}><summary>{active==='Cuentas por cobrar'||active==='Deudas'?'Registrar abono u otras operaciones':'Otras operaciones y registros'}</summary>{operations}</details></div></ExperienceContext.Provider>
   {active==='Clientes y proveedores'&&!showProfile&&<ContactDetails url={url} publicKey={publicKey}/>} {showHistory&&!showProfile&&<MovementHistory url={url} publicKey={publicKey}/>}{showAccounts&&!showProfile&&<AccountsView url={url} publicKey={publicKey} onRegister={openMovementModal}/>}{showTools&&!showProfile&&<div className="fin-calculators"><DemoCalculators/></div>}{showBudgets&&!showProfile&&<Budgets url={url} publicKey={publicKey}/>}{showCalendar&&!showProfile&&<PrivateCalendar url={url} publicKey={publicKey}/>}{showReports&&!showProfile&&<PrivateReports url={url} publicKey={publicKey} onNavigate={navigate}/>}{showGuides&&!showProfile&&<PrivateGuides/>}{showSupport&&!showProfile&&<PrivateSupport/>}{showWealth&&!showProfile&&<PrivateWealth url={url} publicKey={publicKey}/>}{showAssistant&&!showProfile&&<HelpAssistant onNavigate={navigate}/>}{showPockets&&!showProfile&&<Pockets url={url} publicKey={publicKey}/>}{showSales&&!showProfile&&<SalesGoals url={url} publicKey={publicKey}/>}{commercial&&!showProfile&&<CommercialInfo type={commercial}/>}{planningKind&&!showProfile&&<Planning url={url} publicKey={publicKey} kind={planningKind}/>}{pending&&<section className="fin-panel fin-pending"><h2>{active}</h2><p>Este módulo privado aún no está conectado. No se muestran datos ficticios ni se registran operaciones.</p><button className="fin-primary" onClick={()=>navigate('Inicio')}>Volver al inicio</button></section>}
   <div hidden={!showPreferences||showProfile} className="fin-prefs-stack"><section className="fin-preferences" id="preferencias"><div><span className="fin-eyebrow">A TU MANERA</span><h2>Preferencias de visualización</h2><p>Elige cómo quieres ver tu espacio en este dispositivo.</p></div><div className="fin-pref-controls"><label>Apariencia<select value={theme} onChange={e=>{const t=e.target.value as Theme;setTheme(t);save({theme:t})}}><option value="system">Como el dispositivo</option><option value="light">Claro</option><option value="dark">Oscuro</option></select></label><button aria-pressed={simple} onClick={()=>{setSimple(!simple);save({simple:!simple})}}>{simple?<Sun size={18}/>:<Moon size={18}/>} Modo sencillo: {simple?'activado':'desactivado'}</button></div></section><AppLockSettings config={lockConfig} onChange={next=>{setLockConfig(next);if(next?.enabled){try{sessionStorage.setItem(LOCK_SESSION_KEY,'1');}catch{}}}} onLockNow={lockNow}/><PushSettings/><section className="fin-panel fin-session-settings"><div><span className="fin-eyebrow">TU SESIÓN</span><h2>Cerrar sesión</h2><p>Sal de tu cuenta en este dispositivo.</p></div><form action={logout}><button className="fin-signout" type="submit"><LogOut size={17}/> Cerrar sesión</button></form></section></div><footer className="fin-footer">{appConfig.name} · Tu información de prueba, en tu espacio.</footer>
  </main>
  {quick&&<div className="fin-quick-menu" role="dialog" aria-label="Elegir operación"><div className="fin-quick-heading"><div><span className="fin-eyebrow">REGISTRO RÁPIDO</span><strong>{expenseChoice?'¿Qué vas a pagar?':'¿Qué quieres registrar?'}</strong></div><button aria-label="Cerrar registro rápido" onClick={()=>setQuick(false)}><X size={18}/></button></div>{expenseChoice?<><div className="fin-quick-primary-grid"><button type="button" className="fin-quick-choice is-expense" onClick={()=>openMovementModal('expense')}><span className="fin-quick-choice-icon"><WalletCards size={20}/></span><b>Un gasto</b><small>Regístralo desde una cuenta</small></button><button type="button" className="fin-quick-choice is-income" onClick={()=>navigate('Deudas')}><span className="fin-quick-choice-icon"><CalendarDays size={20}/></span><b>Una cuota</b><small>Elige tu deuda y registra el pago</small></button></div><button type="button" className="fin-quick-back" onClick={()=>setExpenseChoice(false)}>← Volver</button></>:<><div className="fin-quick-primary-grid"><button type="button" className="fin-quick-choice is-expense" onClick={()=>setExpenseChoice(true)}><span className="fin-quick-choice-icon"><ArrowUpRight size={20}/></span><b>Registrar gasto</b><small>Manual, foto o audio IA</small></button><button type="button" className="fin-quick-choice is-income" onClick={()=>openMovementModal('income')}><span className="fin-quick-choice-icon"><ArrowDownLeft size={20}/></span><b>Registrar ingreso</b><small>Manual, foto o audio IA</small></button></div><details className="fin-quick-more"><summary>Otras operaciones (transferencia, abono, préstamo…)</summary><div>{[['transfer','Transferencia'],['debt_payment','Abono a deuda'],['loan_received','Préstamo recibido'],['loan_given','Dinero prestado'],['loan_repayment','Recuperación de préstamo'],['adjustment_in','Ajuste positivo'],['adjustment_out','Ajuste negativo'],['reversal','Reversión']].map(([kind,label])=><button key={kind} type="button" onClick={()=>choose(kind)}>{label}<span aria-hidden="true">↗</span></button>)}</div></details></>}</div>}
  <nav className="fin-mobile" aria-label="Accesos principales"><button aria-current={activeSection==='Inicio'?'page':undefined} onClick={()=>navigate('Inicio')}><LayoutDashboard/><span>Inicio</span></button><button aria-current={activeSection==='Mi dinero'?'page':undefined} onClick={()=>navigate('Mi dinero')}><WalletCards/><span>Mi dinero</span></button><button className="fin-mobile-add" onClick={()=>{setExpenseChoice(false);setQuick(!quick)}} aria-expanded={quick}><Plus/><span>Registrar</span></button><button aria-current={activeSection==='Calendario'?'page':undefined} onClick={()=>navigate('Calendario')}><CalendarDays/><span>Calendario</span></button><button onClick={()=>setMenu(true)} aria-expanded={menu}><Menu/><span>Más</span></button></nav>
 </div>;
}
