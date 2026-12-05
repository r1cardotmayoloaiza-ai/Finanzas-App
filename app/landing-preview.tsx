'use client';

import {useEffect, useRef, useState} from 'react';
import {ArrowDownLeft, ArrowUpRight, CalendarDays, Check, Mic, Pause, PiggyBank, Play, Sparkles, Target, WalletCards} from 'lucide-react';

const slides = [
  {label:'Sueños', image:'/imagenes/captura-suenos.webp', alt:'Vista de sueños y metas de FINANZA', eyebrow:'TU PRÓXIMO SUEÑO', title:'Empieza hoy'},
  {label:'Pagos', image:'/imagenes/captura-calendario.webp', alt:'Vista del calendario y programación de pagos de FINANZA', eyebrow:'TUS PRÓXIMOS PAGOS', title:'Ten tus fechas a la vista'},
  {label:'Voz', image:'/imagenes/captura-voz.webp', alt:'Vista de registro de un gasto por voz en FINANZA', eyebrow:'REGISTRA CON TU VOZ', title:'Cuéntale a FINANZA'},
];

export default function LandingPreview(){
  const [active,setActive]=useState(0);
  const [playing,setPlaying]=useState(true);
  const [reduced,setReduced]=useState(false);
  const touchStart=useRef<number|null>(null);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setReduced(media.matches);
    sync(); media.addEventListener('change',sync);
    return ()=>media.removeEventListener('change',sync);
  },[]);
  useEffect(()=>{
    if(!playing || reduced) return;
    const timer=window.setInterval(()=>setActive(current=>(current+1)%slides.length),6000);
    return ()=>window.clearInterval(timer);
  },[playing,reduced]);
  const select=(index:number)=>{setActive(index);setPlaying(false)};
  const slide=slides[active];
  const Icon=active===0?Target:active===1?CalendarDays:Mic;
  return <div className="landing-hero-visual landing-showcase" aria-label="Vistas de FINANZA con datos de ejemplo" onTouchStart={event=>{touchStart.current=event.touches[0].clientX}} onTouchEnd={event=>{if(touchStart.current===null)return;const delta=event.changedTouches[0].clientX-touchStart.current;if(Math.abs(delta)>45)select((active+(delta<0?1:slides.length-1))%slides.length);touchStart.current=null}}>
    <div className="landing-orbit landing-orbit-one"/><div className="landing-orbit landing-orbit-two"/>
    <div className="landing-motion-scene" aria-hidden="true"><span className="landing-motion-icon landing-motion-wallet"><WalletCards size={21}/></span><span className="landing-motion-icon landing-motion-pig"><PiggyBank size={23}/></span><span className="landing-motion-icon landing-motion-star"><Sparkles size={19}/></span><span className="landing-motion-dot landing-motion-dot-one"/><span className="landing-motion-dot landing-motion-dot-two"/><span className="landing-motion-dot landing-motion-dot-three"/><span className="landing-motion-trail landing-motion-trail-one"/><span className="landing-motion-trail landing-motion-trail-two"/></div>
    <div className="landing-preview-phone"><img key={slide.image} className="landing-preview-image" src={slide.image} alt={slide.alt}/></div>
    <div className="landing-float landing-float-income"><span><ArrowDownLeft size={18}/></span><div><small>TU DINERO EN ORDEN</small><strong>Cuenta cada paso</strong></div><Check size={16}/></div>
    <div className="landing-float landing-float-goal"><span><Icon size={18}/></span><div><small>{slide.eyebrow}</small><strong>{slide.title}</strong></div><ArrowUpRight size={16}/></div>
    <div className="landing-preview-controls" aria-label="Elegir vista de la aplicación">{slides.map((item,index)=><button key={item.label} type="button" className={index===active?'is-active':''} aria-pressed={index===active} onClick={()=>select(index)}>{item.label}</button>)}{!reduced&&<button className="landing-preview-pause" type="button" onClick={()=>setPlaying(!playing)} aria-label={playing?'Pausar vistas automáticas':'Reanudar vistas automáticas'}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>}</div>
    <span className="landing-preview-note">Vistas de la aplicación · datos de ejemplo</span>
  </div>;
}
