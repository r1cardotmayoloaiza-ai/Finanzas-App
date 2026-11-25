"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, CalendarDays, CircleHelp, Eye, EyeOff, Home, LayoutGrid, LogOut, Menu, Moon, Plus, Settings2, Sun, Wallet, X } from "lucide-react";
import { appConfig } from "../../lib/config";
import "./private.css";

type Theme = "system" | "light" | "dark";
export function PrivateShell({ children, logout }: {children: React.ReactNode; logout: () => Promise<void>}) {
  const [theme, setTheme] = useState<Theme>("system");
  const [simple, setSimple] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [quick, setQuick] = useState(false);
  useEffect(() => { try { const saved = localStorage.getItem("finanza:preferences"); if (saved) { const p = JSON.parse(saved); if (["system","light","dark"].includes(p.theme)) setTheme(p.theme); setSimple(p.simple === true); setHidden(p.hidden === true); setCollapsed(p.collapsed === true); } } catch {} }, []);
  const save = (p: {theme?: Theme; simple?: boolean; hidden?: boolean; collapsed?: boolean}) => { const next = {theme, simple, hidden, collapsed, ...p}; try {localStorage.setItem("finanza:preferences", JSON.stringify(next));} catch {} };
  return <div className={`fin-app ${simple ? "fin-simple" : ""} ${hidden ? "fin-hide-values" : ""} ${collapsed ? "fin-collapsed" : ""}`} data-theme={theme}>
    <a className="fin-skip" href="#contenido">Saltar al contenido</a>
    {menu && <button className="fin-backdrop" aria-label="Cerrar menú" onClick={() => setMenu(false)}/>}
    <aside className={`fin-sidebar ${menu ? "is-open" : ""}`} aria-label="Navegación principal">
      <div className="fin-brand"><span className="fin-mark">F</span><strong>{appConfig.name}</strong><button className="fin-collapse" aria-label={collapsed ? "Expandir menú" : "Contraer menú"} onClick={() => {setCollapsed(!collapsed);save({collapsed:!collapsed});}}><Menu size={19}/></button><button className="fin-close" aria-label="Cerrar menú" onClick={() => setMenu(false)}><X size={20}/></button></div>
      <nav className="fin-nav" aria-label="Secciones"><span className="fin-nav-label">MI DINERO</span><a href="#contenido" onClick={() => setMenu(false)}><Home size={19}/><span>Inicio</span></a><a href="#movimientos" onClick={() => setMenu(false)}><ArrowLeftRight size={19}/><span>Movimientos</span></a><a href="#cuentas" onClick={() => setMenu(false)}><Wallet size={19}/><span>Cuentas</span></a><span className="fin-nav-label">ORGANIZACIÓN</span><a href="#organizar" onClick={() => setMenu(false)}><LayoutGrid size={19}/><span>Operaciones y contactos</span></a><span className="fin-nav-label">MI CUENTA</span><a href="#preferencias" onClick={() => setMenu(false)}><Settings2 size={19}/><span>Preferencias</span></a></nav>
      <div className="fin-side-bottom"><CircleHelp size={18}/><span>Un paso a la vez.<br/><small>Tu espacio para organizarte.</small></span></div>
    </aside>
    <main className="fin-content" id="contenido"><header className="fin-header"><div><span className="fin-eyebrow">TU ESPACIO FINANCIERO</span><h1>Tu dinero, más claro.</h1><p>Un lugar para organizar lo que importa.</p></div><div className="fin-header-actions"><button className="fin-icon" onClick={() => {setHidden(!hidden);save({hidden:!hidden});}} aria-label={hidden ? "Mostrar valores" : "Ocultar valores"} aria-pressed={hidden}>{hidden ? <EyeOff size={19}/> : <Eye size={19}/>}</button><form action={logout}><button className="fin-signout"><LogOut size={17}/> <span>Salir</span></button></form></div></header>
      <div className="fin-development" role="status"><span/> Entorno de desarrollo · Usa solo datos de prueba.</div>
      {children}
      <section className="fin-preferences" id="preferencias"><div><span className="fin-eyebrow">A TU MANERA</span><h2>Preferencias de visualización</h2><p>Elige cómo quieres ver tu espacio en este dispositivo.</p></div><div className="fin-pref-controls"><label> Apariencia <select value={theme} onChange={e => {const t=e.target.value as Theme;setTheme(t);save({theme:t});}}><option value="system">Como el dispositivo</option><option value="light">Claro</option><option value="dark">Oscuro</option></select></label><button aria-pressed={simple} onClick={() => {setSimple(!simple);save({simple:!simple});}}>{simple ? <Sun size={18}/> : <Moon size={18}/>} Modo sencillo: {simple ? "activado" : "desactivado"}</button></div></section>
      <footer className="fin-footer">{appConfig.name} · Tu información de prueba, en tu espacio.</footer>
    </main>
    {quick && <div className="fin-quick-menu" aria-label="Elegir operación"><strong>¿Qué quieres registrar?</strong><a href="#registrar" onClick={() => {const el=document.querySelector<HTMLSelectElement>('#registrar select[name="kind"]');if(el)el.value="income";setQuick(false);}}>Ingreso <ArrowUpRightIcon/></a><a href="#registrar" onClick={() => {const el=document.querySelector<HTMLSelectElement>('#registrar select[name="kind"]');if(el)el.value="expense";setQuick(false);}}>Gasto <ArrowUpRightIcon/></a><a href="#organizar" onClick={() => {window.dispatchEvent(new CustomEvent('finanza:operation',{detail:'transfer'}));setQuick(false);}}>Transferencia <ArrowUpRightIcon/></a><a href="#organizar" onClick={() => {window.dispatchEvent(new CustomEvent('finanza:operation',{detail:'debt_payment'}));setQuick(false);}}>Abono a deuda <ArrowUpRightIcon/></a><a href="#organizar" onClick={() => {window.dispatchEvent(new CustomEvent('finanza:operation',{detail:'loan_received'}));setQuick(false);}}>Préstamo recibido <ArrowUpRightIcon/></a><a href="#organizar" onClick={() => {window.dispatchEvent(new CustomEvent('finanza:operation',{detail:'loan_given'}));setQuick(false);}}>Dinero prestado <ArrowUpRightIcon/></a><a href="#organizar" onClick={() => {window.dispatchEvent(new CustomEvent('finanza:operation',{detail:'loan_repayment'}));setQuick(false);}}>Recuperación de préstamo <ArrowUpRightIcon/></a><a href="#organizar" onClick={() => {const record=document.querySelector<HTMLSelectElement>('#organizar select[name="record"]');const subtype=document.querySelector<HTMLSelectElement>('#organizar select[name="subtype"]');if(record)record.value="obligation";if(subtype)subtype.value="receivable";setQuick(false);}}>Crear cuenta por cobrar o pagar <ArrowUpRightIcon/></a></div>}
    <nav className="fin-mobile" aria-label="Accesos principales"><a href="#contenido"><Home/><span>Inicio</span></a><a href="#movimientos"><ArrowLeftRight/><span>Movimientos</span></a><button className="fin-mobile-add" onClick={()=>setQuick(!quick)} aria-expanded={quick}><Plus/><span>Registrar</span></button><button disabled aria-label="Calendario: próximamente"><CalendarDays/><span>Calendario</span></button><button onClick={() => setMenu(true)} aria-expanded={menu}><Menu/><span>Más</span></button></nav>
  </div>;
}

function ArrowUpRightIcon(){return <span aria-hidden="true">↗</span>}
