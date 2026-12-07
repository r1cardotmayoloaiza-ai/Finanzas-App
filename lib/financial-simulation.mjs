/** Simulaciones orientativas. Las tasas son nominales por periodo, no TAE ni asesoría. */
export function financialSimulation(kind, {principal, contribution, rate, periods}) {
  for (const value of [principal, contribution, rate, periods]) if (!Number.isFinite(value) || value < 0) throw new Error('Usa valores numéricos no negativos.');
  if (!Number.isInteger(periods) || periods > 1200 || (kind !== "goal" && rate > 1000)) throw new Error('Número de períodos o tasa fuera de rango.');
  const i = rate / 100;
  let result;
  switch(kind) {
    case 'savings': result = principal + contribution * periods; break;
    case 'simple': result = principal * (1 + i * periods); break;
    case 'compound': result = principal * (1 + i) ** periods + (periods && i ? contribution * (((1 + i) ** periods - 1) / i) : contribution * periods); break;
    case 'loan': if (!periods) throw new Error('Indica al menos una cuota.'); result = i ? principal * i / (1 - (1 + i) ** -periods) : principal / periods; break;
    case 'yield': if (!principal) throw new Error('El capital inicial debe ser mayor a cero.'); result = (contribution - principal) / principal * 100; break;
    case 'goal': if (contribution <= 0 && principal < rate) throw new Error('El aporte debe ser mayor a cero.'); result = Math.max(0, Math.ceil((rate - principal) / contribution)) || 0; break;
    case 'debt': if (contribution <= principal * i && principal > 0) throw new Error('El pago debe superar los intereses del período.'); { let balance=principal; let count=0; while(balance>0.005 && count<1200){balance=Math.max(0,balance*(1+i)-contribution);count++;} if(balance>0.005) throw new Error('La simulación supera 1.200 períodos.'); result=count; } break;
    default: throw new Error('Calculadora no disponible.');
  }
  if (!Number.isFinite(result) || result > Number.MAX_SAFE_INTEGER) throw new Error('El resultado excede el límite permitido.');
  return result;
}

