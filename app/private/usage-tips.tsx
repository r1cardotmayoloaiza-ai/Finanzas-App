"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, CircleHelp, PiggyBank, WalletCards } from "lucide-react";

type Tip = { eyebrow: string; title: string; copy: string; action: string; target?: string; icon: typeof WalletCards; kind?: "expense" };
const tips: Tip[] = [
  { eyebrow: "UN PASO A LA VEZ", title: "Registra tus movimientos", copy: "Anota ingresos y gastos para entender mejor cómo se mueve tu dinero.", action: "Registrar un gasto", icon: WalletCards, kind: "expense" },
  { eyebrow: "ANTICÍPATE", title: "Ten tus pagos a la vista", copy: "Agrega fechas importantes y consulta tus próximos compromisos.", action: "Abrir calendario", icon: CalendarDays, target: "Calendario" },
  { eyebrow: "AVANZA A TU RITMO", title: "Dale forma a una meta", copy: "Crea un propósito de ahorro y revisa tu progreso cuando quieras.", action: "Ver mis metas", icon: PiggyBank, target: "Ahorros" },
  { eyebrow: "AQUÍ ESTAMOS PARA AYUDAR", title: "Conversa con tu asistente", copy: "Pregunta por tus finanzas o explora ideas para organizarte.", action: "Ir al asistente", icon: CircleHelp, target: "Asistente" },
];

export function UsageTips({ onNavigate, onRegisterExpense }: { onNavigate: (view: string) => void; onRegisterExpense: () => void }) {
  const [index, setIndex] = useState(0);
  const tip = tips[index];
  const Icon = tip.icon;
  const move = (delta: number) => setIndex((current) => (current + delta + tips.length) % tips.length);
  const activate = () => tip.kind === "expense" ? onRegisterExpense() : onNavigate(tip.target!);
  return <section className="fin-usage-tips" aria-label="Consejos para usar FINANZA" aria-roledescription="carrusel">
    <div className="fin-usage-copy" aria-live="polite">
      <span className="fin-usage-eyebrow">{tip.eyebrow}</span>
      <h2>{tip.title}</h2>
      <p>{tip.copy}</p>
      <button type="button" className="fin-usage-action" onClick={activate}>{tip.action}<ArrowRight size={17}/></button>
      <small>Haz clic aquí para ir a esta acción</small>
    </div>
    <div className="fin-usage-art" aria-hidden="true"><span className="fin-usage-orbit fin-usage-orbit-one"/><span className="fin-usage-orbit fin-usage-orbit-two"/><span className="fin-usage-icon"><Icon size={42}/></span><span className="fin-usage-sparkle"><ArrowDownLeft size={19}/></span></div>
    <div className="fin-usage-controls" aria-label="Cambiar consejo">
      <button type="button" aria-label="Consejo anterior" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
      <div>{tips.map((item, i) => <button key={item.title} type="button" aria-label={`Mostrar consejo ${i + 1}: ${item.title}`} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)}/>)}</div>
      <button type="button" aria-label="Consejo siguiente" onClick={() => move(1)}><ChevronRight size={18}/></button>
    </div>
  </section>;
}
