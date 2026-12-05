'use client';

import {useState} from 'react';
import {Sparkles} from 'lucide-react';

const format=(value:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(value);

export default function LandingGoalDemo(){
  const [progress,setProgress]=useState(35);
  const target=1000000;
  const saved=target*progress/100;
  return <div className="landing-goal-demo">
    <div className="landing-goal-demo-top"><span><Sparkles size={15}/> PRUEBA TU PROGRESO</span><strong>{progress}%</strong></div>
    <p>Imagina tu sueño de {format(target)}</p>
    <input type="range" min="0" max="100" step="5" value={progress} onChange={event=>setProgress(Number(event.target.value))} aria-label="Progreso del sueño de ejemplo" style={{background:`linear-gradient(to right, #14bd9e ${progress}%, #d7e7ed ${progress}%)`}}/>
    <div className="landing-goal-demo-values"><span>Llevas <strong>{format(saved)}</strong></span><span>Te faltan <strong>{format(target-saved)}</strong></span></div>
    <small>Ejemplo interactivo · Desliza para ver cómo avanzas</small>
  </div>;
}
