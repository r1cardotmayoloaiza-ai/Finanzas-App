"use client";
import {useEffect,useRef,useState} from 'react';
import {swipeDirection} from '../../lib/carousel-swipe.mjs';
import {ArrowLeft,ArrowRight,Check,Pause,Play,Sparkles} from 'lucide-react';
const slides=[
 {title:'Para todos',description:'Desde un estudiante hasta un adulto mayor lo puede utilizar.'},
 {title:'Registra con tu voz',description:'Habla y deja que la IA identifique tus ingresos y gastos.'},
 {title:'Usa una foto',description:'Captura un comprobante y revisa los datos que la IA extrae.'},
 {title:'No pierdas de vista tus pagos',description:'Consulta tus compromisos y próximas fechas en el calendario.'},
 {title:'Dale vida a tus sueños y metas',description:'Organiza tus ahorros, sigue tu progreso y descubre cuánto te falta para hacerlos realidad.'},
 {title:'Conoce tus finanzas',description:'Consulta tus movimientos, deudas y cuentas en un solo lugar.'},
];
const photos=[
 {src:'/imagenes/bienvenida-personas.webp',alt:'Una estudiante y un adulto mayor usan sus teléfonos',tag:'FINANZA ES PARA TI'},
 {src:'/imagenes/bienvenida-voz.webp',alt:'Una persona registra una nota de voz en su teléfono',tag:'TU VOZ, TU REGISTRO'},
 {src:'/imagenes/bienvenida-foto.webp',alt:'Una persona fotografía un comprobante con su teléfono',tag:'CAPTURA Y REVISA'},
 {src:'/imagenes/bienvenida-pagos.webp',alt:'Una persona organiza sus fechas de pago',tag:'TUS FECHAS A TIEMPO'},
 {src:'/imagenes/bienvenida-suenos-v2.webp',alt:'Una persona imagina su futuro carro mientras organiza su meta',tag:'CADA PASO CUENTA'},
 {src:'/imagenes/bienvenida-finanzas.webp',alt:'Una persona revisa sus finanzas personales',tag:'TU DINERO, MÁS CLARO'},
];
function Scene({index}:{index:number}){const photo=photos[index];return <div className="auth-slide-scene scene-photo" key={photo.src}><img src={photo.src} alt={photo.alt}/>{index===4&&<span className="auth-scene-brand" aria-hidden="true"><img src="/finanza-isotipo.png" alt=""/></span>}<span className="auth-scene-tag"><Sparkles size={14}/> {photo.tag}</span></div>}
export default function BenefitsCarousel(){
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState(true),[interacting,setInteracting]=useState(false),[reduce,setReduce]=useState(false);
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduce(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update)},[]);
 useEffect(()=>{if(!playing||interacting||reduce)return;const timer=window.setInterval(()=>setIndex(i=>(i+1)%slides.length),5000);return()=>window.clearInterval(timer)},[playing,interacting,reduce]);
 const select=(i:number)=>{setIndex((i+slides.length)%slides.length);setPlaying(false)};
 return <section className="auth-slide-card" aria-label="Beneficios de FINANZA" aria-roledescription="carrusel" onPointerEnter={event=>{if(event.pointerType==='mouse')setInteracting(true)}} onPointerLeave={event=>{if(event.pointerType==='mouse')setInteracting(false)}} onTouchStart={event=>{const touch=event.touches[0];touchStart.current=touch?{x:touch.clientX,y:touch.clientY}:null}} onTouchEnd={event=>{const start=touchStart.current;touchStart.current=null;const touch=event.changedTouches[0];if(!start||!touch)return;const direction=swipeDirection(start,{x:touch.clientX,y:touch.clientY});if(direction)setIndex(i=>(i+direction+slides.length)%slides.length)}} onTouchCancel={()=>{touchStart.current=null}} onFocus={()=>setInteracting(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setInteracting(false)}}>
  <div className="auth-slide-layout" aria-live={!playing||reduce?'polite':'off'} aria-atomic="true"><div className="auth-slide-copy"><span className="auth-slide-label"><span><Check size={14} strokeWidth={3}/></span> HECHO PARA TI</span><h2>{slides[index].title}</h2><p>{slides[index].description}</p></div><Scene index={index}/></div>
  <div className="auth-slide-bottom"><div className="auth-slide-dots" aria-label="Elegir beneficio">{slides.map((slide,i)=><button key={slide.title} type="button" className={i===index?'is-active':''} aria-label={`Ver beneficio ${i+1}: ${slide.title}`} aria-current={i===index?'true':undefined} onClick={()=>select(i)}/>)}</div><div className="auth-slide-buttons"><span className="auth-slide-count">{String(index+1).padStart(2,'0')} / 06</span><button type="button" className="auth-slide-arrow" aria-label="Beneficio anterior" onClick={()=>select(index-1)}><ArrowLeft size={16}/></button><button type="button" className="auth-slide-arrow" aria-label="Beneficio siguiente" onClick={()=>select(index+1)}><ArrowRight size={16}/></button>{!reduce&&<button type="button" aria-label={playing?'Pausar carrusel':'Reproducir carrusel'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>}</div></div>
 </section>;
}
