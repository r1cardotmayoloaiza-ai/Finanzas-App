"use client";

import {useEffect, useState} from 'react';
import {Camera, Check, Mic, Pause, Pencil, Play, ScanLine, Sparkles} from 'lucide-react';

const modes = {
  voz: {name: 'Voz', eyebrow: 'REGISTRO CON VOZ', headline: 'Cuéntaselo a FINANZA', concept: 'Gasto de almuerzo', value: '$ 15.000', icon: Mic},
  foto: {name: 'Foto', eyebrow: 'REGISTRO CON FOTO', headline: 'Captura tu comprobante', concept: 'Compra de mercado', value: '$ 48.000', icon: Camera},
  manual: {name: 'Manual', eyebrow: 'REGISTRO MANUAL', headline: 'Escríbelo a tu manera', concept: 'Gasto de transporte', value: '$ 12.000', icon: Pencil},
};
type Mode = keyof typeof modes;
const modeOrder: Mode[] = ['voz', 'foto', 'manual'];

export default function CaptureWidget() {
  const [mode, setMode] = useState<Mode>('voz');
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(media.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    media.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      media.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (paused || reducedMotion || !visible) return;
    const timer = window.setTimeout(() => {
      setMode(current => modeOrder[(modeOrder.indexOf(current) + 1) % modeOrder.length]);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [mode, paused, reducedMotion, visible]);

  const current = modes[mode];
  const Icon = current.icon;
  return <div className="landing-how-visual" data-paused={paused || undefined} aria-label="Ejemplos de formas de registrar movimientos">
    <div className="landing-voice-head"><span><Icon size={22}/></span><div><small>{current.eyebrow}</small><strong>{current.headline}</strong></div><Sparkles size={18}/></div>
    <div className="landing-widget-controls">
      <div className="landing-widget-tabs" role="group" aria-label="Explorar formas de registro">
        {modeOrder.map(key => {const TabIcon = modes[key].icon; return <button key={key} type="button" className={mode === key ? 'is-active' : ''} aria-pressed={mode === key} onClick={() => setMode(key)}><TabIcon size={14}/>{modes[key].name}</button>;})}
      </div>
      {!reducedMotion && <button type="button" className="landing-capture-pause" aria-label={paused ? 'Reanudar demostración' : 'Pausar demostración'} onClick={() => setPaused(!paused)}>{paused ? <Play size={16}/> : <Pause size={16}/>}</button>}
    </div>
    <div key={mode} className="landing-capture-scene" data-mode={mode}>
      {mode === 'voz' && <><div className="landing-wave" aria-hidden="true">{Array.from({length: 21}, (_, i) => <span key={i} style={{'--i': i} as React.CSSProperties}/>)}</div><div className="landing-voice-bubble">“Gasté 15 mil en almuerzo”</div></>}
      {mode === 'foto' && <div className="landing-photo-scene" aria-label="Ejemplo de captura de un comprobante"><div className="landing-photo-viewfinder"><div className="landing-receipt"><span>COMPROBANTE</span><i/><i/><b>Total&nbsp; $ 48.000</b></div><span className="landing-photo-scan"/><ScanLine className="landing-photo-corner" size={24}/></div><div className="landing-photo-shutter"><Camera size={18}/></div><span className="landing-scene-caption">Captura y revisa tu comprobante</span></div>}
      {mode === 'manual' && <div className="landing-manual-scene" aria-label="Ejemplo de registro manual"><div className="landing-manual-field"><small>CONCEPTO</small><strong>Transporte<span className="landing-typing-cursor"/></strong></div><div className="landing-manual-field"><small>VALOR</small><strong>$ 12.000</strong></div><div className="landing-manual-pencil"><Pencil size={18}/></div></div>}
    </div>
    <div className="landing-detected"><div><span><Check size={16}/></span><div><small>DATOS PARA REVISAR</small><strong>{current.concept}</strong></div></div><b>{current.value}</b></div>
    <small className="landing-illustration-label">Ejemplo ilustrativo · Revisa los datos antes de guardar</small>
  </div>;
}
