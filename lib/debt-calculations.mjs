// Estimaciones en COP enteros; no crea operaciones ni sustituye condiciones contractuales.
const money = (v) => Number.isSafeInteger(v) && v >= 0;
export function monthlyRate({type, rate, periodsPerYear}) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 10) throw new RangeError('Tasa inválida');
  if (type === 'none') { if (rate !== 0) throw new RangeError('La tasa sin interés debe ser cero'); return 0; }
  if (type === 'monthly') return rate;
  if (type === 'effective_annual') return Math.expm1(Math.log1p(rate) / 12);
  if (type === 'nominal_annual') {
    if (!Number.isInteger(periodsPerYear) || periodsPerYear < 1 || periodsPerYear > 366) throw new RangeError('Periodicidad inválida');
    return Math.expm1(Math.log1p(rate / periodsPerYear) * periodsPerYear / 12);
  }
  throw new RangeError('Tipo de tasa no soportado');
}
export function amortization({principal, months, monthlyInterest, method}) {
  if (!money(principal) || principal === 0 || !Number.isInteger(months) || months < 1 || months > 600 || !Number.isFinite(monthlyInterest) || monthlyInterest < 0 || monthlyInterest > 1 || !['fixed_payment','fixed_principal'].includes(method)) throw new RangeError('Condiciones inválidas');
  const payment = monthlyInterest === 0 ? principal / months : principal * monthlyInterest / (1 - Math.pow(1 + monthlyInterest, -months));
  let remaining = principal;
  const rows = [];
  for (let i = 1; i <= months && remaining > 0; i++) {
    const interest = Math.round(remaining * monthlyInterest);
    const capital = i === months ? remaining : Math.min(remaining, method === 'fixed_principal' ? Math.round(principal / months) : Math.round(payment) - interest);
    if (capital <= 0) throw new RangeError('Cuota insuficiente para amortizar');
    remaining -= capital;
    const total = capital + interest;
    if (!money(total)) throw new RangeError('Importe fuera de rango');
    rows.push({number:i, capital, interest, total, remaining});
  }
  return rows;
}
export function progress(original, pending) {
  if (!money(original) || original === 0 || !money(pending) || pending > original) throw new RangeError('Capital inválido');
  return {paid:original-pending, paidPercent:(original-pending)/original*100, pendingPercent:pending/original*100};
}
