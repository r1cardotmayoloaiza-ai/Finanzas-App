"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

type Tip = { eyebrow: string; title: string; copy: string; action: string; target?: string; image: string; kind?: "expense"; alt: string };
const tips: Tip[] = [
  { eyebrow: "UN PASO A LA VEZ", title: "Registra tus movimientos", copy: "Anota ingresos y gastos para entender mejor cómo se mueve tu dinero.", action: "Registrar un gasto", image: "/usage-tips/movement.png", alt: "Mujer mostrando en su celular un formulario financiero" , kind: "expense" },
  { eyebrow: "ANTICÍPATE", title: "Ten tus pagos a la vista", copy: "Agrega fechas importantes y consulta tus próximos compromisos.", action: "Abrir calendario", target: "Calendario", image: "/usage-tips/calendar.png", alt: "Hombre mostrando un recordatorio de calendario en su celular" },
  { eyebrow: "AVANZA A TU RITMO", title: "Dale forma a una meta", copy: "Crea un propósito de ahorro y revisa tu progreso cuando quieras.", action: "Ver mis metas", target: "Ahorros", image: "/usage-tips/savings.png", alt: "Mujer mostrando el avance de una meta de ahorro en su celular" },
  { eyebrow: "AQUÍ ESTAMOS PARA AYUDAR", title: "Conversa con tu asistente", copy: "Pregunta por tus finanzas o explora ideas para organizarte.", action: "Ir al asistente", target: "Asistente", image: "/usage-tips/assistant.png", alt: "Hombre mostrando un chat financiero en su celular" },
];

export function UsageTips({ onNavigate, onRegisterExpense }: { onNavigate: (view: string) => void; onRegisterExpense: () => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % tips.length), 4000);
    return () => window.clearInterval(timer);
  }, [paused]);
  const tip = tips[index];
  const activate = () => tip.kind === "expense" ? onRegisterExpense() : onNavigate(tip.target!);
  return <section className="fin-usage-tips" aria-label="Consejos para usar FINANZA" aria-roledescription="carrusel" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}>
    <div className="fin-usage-copy" aria-live={paused ? "polite" : "off"}>
      <span className="fin-usage-eyebrow">{tip.eyebrow}</span>
      <h2>{tip.title}</h2>
      <p>{tip.copy}</p>
      <button type="button" className="fin-usage-action" onClick={activate}>{tip.action}<ArrowRight size={17}/></button>
      <small>Haz clic aquí para ir a esta acción</small>
    </div>
    <div className="fin-usage-art"><img key={tip.image} src={tip.image} alt={tip.alt} fetchPriority="low"/></div>
    <div className="fin-usage-controls" role="group" aria-label="Elegir consejo">
      {tips.map((item, i) => <button key={item.title} type="button" aria-label={`Mostrar consejo ${i + 1}: ${item.title}`} aria-current={i === index ? "true" : undefined} onClick={() => { setPaused(true); setIndex(i); }}/>) }
    </div>
  </section>;
}
