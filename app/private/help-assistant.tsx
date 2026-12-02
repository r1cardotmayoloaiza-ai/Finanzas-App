"use client";
import {useState} from 'react';
const answers=[
 {question:'¿Cómo registro un ingreso o gasto?',answer:'Pulsa Registrar y elige ingreso o gasto. Completa cuenta, valor y fecha para registrar el movimiento.',link:'Inicio',action:'Ir a Inicio'},
 {question:'¿Cómo organizo un presupuesto?',answer:'En Presupuestos puedes establecer una meta mensual y compararla con gastos y compras con tarjeta registradas.',link:'Presupuestos',action:'Abrir Presupuestos'},
 {question:'¿Cómo creo una meta de ahorro?',answer:'En Sueños y metas puedes guardar un objetivo y actualizar su avance manualmente. Esto no separa dinero de tus cuentas.',link:'Ahorros',action:'Abrir mis metas'},
 {question:'¿Dónde reviso mis movimientos?',answer:'En Movimientos puedes consultar tu historial y utilizar los filtros disponibles.',link:'Movimientos',action:'Ver movimientos'},
 {question:'¿Cómo solicito ayuda?',answer:'El equipo de Andrex Publicidad atiende las consultas desde la sección de soporte. No envíes contraseñas ni códigos de acceso.',link:'Ayuda y soporte',action:'Ir a soporte'}
];
export function HelpAssistant({onNavigate}:{onNavigate:(name:string)=>void}){const [selected,setSelected]=useState<number|null>(null);return <section className="fin-panel fin-budget"><span className="fin-eyebrow">ORIENTACIÓN</span><h2>¿En qué podemos ayudarte?</h2><p>Elige una pregunta para ver una guía rápida. Esta herramienta no es un chat de inteligencia artificial ni ofrece asesoría personalizada.</p>{answers.map((item,index)=><details key={item.question} open={selected===index} onToggle={e=>{if(e.currentTarget.open)setSelected(index);else if(selected===index)setSelected(null)}}><summary>{item.question}</summary><p>{item.answer}</p><button type="button" className="fin-primary" onClick={()=>onNavigate(item.link)}>{item.action}</button></details>)}</section>}
