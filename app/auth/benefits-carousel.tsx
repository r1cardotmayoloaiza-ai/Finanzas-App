"use client";
import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight,CalendarDays,Camera,Check,CheckCircle2,Mic,Pause,Play,ScanLine,Sparkles,Target,TrendingUp,WalletCards} from 'lucide-react';
const slides=[
 {title:'Para todos',description:'Desde un estudiante hasta un adulto mayor lo puede utilizar.'},
 {title:'Registra con tu voz',description:'Habla y deja que la IA identifique tus ingresos y gastos.'},
 {title:'Usa una foto',description:'Captura un comprobante y revisa los datos que la IA extrae.'},
 {title:'No pierdas de vista tus pagos',description:'Consulta tus compromisos y próximas fechas en el calendario.'},
 {title:'Dale vida a tus sueños y metas',description:'Organiza tus ahorros, sigue tu progreso y descubre cuánto te falta para hacerlos realidad.'},
 {title:'Conoce tus finanzas',description:'Consulta tus movimientos, deudas y cuentas en un solo lugar.'},
];
function Scene({index}:{index:number}){
 if(index===0)return <div className="auth-slide-scene scene-people"><img src="/imagenes/bienvenida-personas.webp" alt="Una estudiante y un adulto mayor usan sus teléfonos"/><span className="auth-scene-tag"><Sparkles size={14}/> FINANZA ES PARA TI</span></div>;
 if(index===1)return <div className="auth-slide-scene scene-voice" aria-hidden="true"><div className="auth-scene-orbit"><Mic size={34}/></div><div className="auth-scene-wave">{Array.from({length:9},(_,i)=><span key={i} style={{'--bar':i} as React.CSSProperties}/>)}</div><span className="auth-scene-tag">TU VOZ, TU REGISTRO</span></div>;
 if(index===2)return <div className="auth-slide-scene scene-camera" aria-hidden="true"><div className="auth-scene-receipt"><span/><span/><span/><b/><ScanLine size={22}/></div><div className="auth-scene-camera"><Camera size={25}/></div><span className="auth-scene-tag">CAPTURA Y REVISA</span></div>;
 if(index===3)return <div className="auth-slide-scene scene-calendar" aria-hidden="true"><div className="auth-scene-calendar"><CalendarDays size={42}/><span/><b><CheckCircle2 size={20}/></b></div><span className="auth-scene-tag">TUS FECHAS A TIEMPO</span></div>;
 if(index===4)return <div className="auth-slide-scene scene-goals" aria-hidden="true"><div className="auth-scene-target"><Target size={45}/><span className="auth-scene-star">✦</span></div><div className="auth-scene-progress"><span/></div><span className="auth-scene-tag">CADA PASO CUENTA</span></div>;
 return <div className="auth-slide-scene scene-money" aria-hidden="true"><div className="auth-scene-wallet"><WalletCards size={38}/></div><div className="auth-scene-trend"><TrendingUp size={24}/></div><span className="auth-scene-tag">TU DINERO, MÁS CLARO</span></div>;
}
export default function BenefitsCarousel(){
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState(true),[interacting,setInteracting]=useState(false),[reduce,setReduce]=useState(false);
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduce(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update)},[]);
 useEffect(()=>{if(!playing||interacting||reduce)return;const timer=window.setInterval(()=>setIndex(i=>(i+1)%slides.length),8500);return()=>window.clearInterval(timer)},[playing,interacting,reduce]);
 const select=(i:number)=>{setIndex((i+slides.length)%slides.length);setPlaying(false)};
 return <section className="auth-slide-card" aria-label="Beneficios de FINANZA" aria-roledescription="carrusel" onMouseEnter={()=>setInteracting(true)} onMouseLeave={()=>setInteracting(false)} onFocus={()=>setInteracting(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setInteracting(false)}}>
  <div className="auth-slide-layout" aria-live={!playing||reduce?'polite':'off'} aria-atomic="true"><div className="auth-slide-copy"><span className="auth-slide-label"><span><Check size={14} strokeWidth={3}/></span> HECHO PARA TI</span><h2>{slides[index].title}</h2><p>{slides[index].description}</p></div><Scene index={index}/></div>
  <div className="auth-slide-bottom"><div className="auth-slide-dots" aria-label="Elegir beneficio">{slides.map((slide,i)=><button key={slide.title} type="button" className={i===index?'is-active':''} aria-label={`Ver beneficio ${i+1}: ${slide.title}`} aria-current={i===index?'true':undefined} onClick={()=>select(i)}/>)}</div><div className="auth-slide-buttons"><span className="auth-slide-count">{String(index+1).padStart(2,'0')} / 06</span><button type="button" aria-label="Beneficio anterior" onClick={()=>select(index-1)}><ArrowLeft size={16}/></button><button type="button" aria-label="Beneficio siguiente" onClick={()=>select(index+1)}><ArrowRight size={16}/></button>{!reduce&&<button type="button" aria-label={playing?'Pausar carrusel':'Reproducir carrusel'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>}</div></div>
 </section>;
}
