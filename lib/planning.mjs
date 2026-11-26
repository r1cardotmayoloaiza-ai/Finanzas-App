// Cálculos puros, en pesos enteros; las fechas son días civiles ISO.
function amount(value,name,{negative=false}={}) {
  if(!Number.isSafeInteger(value)||(!negative&&value<0)) throw new Error(`${name}: valor inválido`);
  return value;
}
function day(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(Date.parse(`${value}T00:00:00Z`))||new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)!==value)throw new Error('Fecha inválida');
  return value;
}
function sum(values){return values.reduce((a,b)=>amount(a+b,'Total',{negative:true}),0)}

/** Reservas ya incluidas en saldo; asignaciones evitan descontar dos veces un compromiso. */
export function calculateAvailable({accounts,reserves,commitments,allocations=[],asOf,horizon}){
  day(asOf);day(horizon);if(horizon<asOf)throw new Error('El horizonte precede a la fecha actual');
  const accountIds=new Set(),reserveMap=new Map(),commitMap=new Map();
  const liquid=sum(accounts.map(a=>{if(accountIds.has(a.id))throw new Error('Cuenta duplicada');accountIds.add(a.id);return a.liquid?amount(a.balance,'Saldo',{negative:true}):0}));
  for(const r of reserves){if(reserveMap.has(r.id))throw new Error('Reserva duplicada');reserveMap.set(r.id,amount(r.amount,'Reserva'))}
  for(const c of commitments){if(commitMap.has(c.id))throw new Error('Compromiso duplicado');day(c.due);const total=amount(c.amount,'Compromiso'),paid=amount(c.paid,'Pago');if(paid>total)throw new Error('Pago supera compromiso');commitMap.set(c.id,{...c,remaining:total-paid})}
  const usedReserve=new Map(),usedCommit=new Map();
  for(const a of allocations){const v=amount(a.amount,'Asignación');if(!reserveMap.has(a.reserveId)||!commitMap.has(a.commitmentId))throw new Error('Asignación sin referencia');usedReserve.set(a.reserveId,(usedReserve.get(a.reserveId)||0)+v);usedCommit.set(a.commitmentId,(usedCommit.get(a.commitmentId)||0)+v)}
  for(const [id,v] of usedReserve)if(v>reserveMap.get(id))throw new Error('Asignación supera reserva');
  for(const [id,v] of usedCommit)if(v>commitMap.get(id).remaining)throw new Error('Asignación supera compromiso pendiente');
  const selected=[...commitMap.values()].filter(c=>c.due<=horizon&&c.remaining>0);
  const reserved=sum([...reserveMap.values()]);const pending=sum(selected.map(c=>c.remaining));const covered=sum(selected.map(c=>usedCommit.get(c.id)||0));
  return {liquid,reserved,pending,covered,uncovered:pending-covered,available:amount(liquid-reserved-(pending-covered),'Disponible',{negative:true}),asOf,horizon,accounts:accounts.filter(a=>a.liquid),commitments:selected};
}

export function salesProgress({target,sales,start,end,asOf,workingDays,holidays=[]}){
  amount(target,'Meta');day(start);day(end);day(asOf);if(end<start)throw new Error('Período inválido');
  if(!Array.isArray(workingDays)||workingDays.some(x=>!Number.isInteger(x)||x<0||x>6))throw new Error('Días comerciales inválidos');
  holidays.forEach(day);const excluded=new Set(holidays);
  const valid=sales.filter(s=>s.date>=start&&s.date<=end&&s.date<=asOf).map(s=>{day(s.date);amount(s.amount,'Venta');if(!['collected','credit','returned','cancelled'].includes(s.status))throw new Error('Estado inválido');return s.status==='cancelled'?0:s.status==='returned'?-s.amount:s.amount});
  const total=sum(valid),remaining=Math.max(0,target-total);let businessDays=0;
  const cursor=new Date(`${asOf>start?asOf:start}T00:00:00Z`),last=new Date(`${end}T00:00:00Z`);
  while(cursor<=last){const iso=cursor.toISOString().slice(0,10);if(workingDays.includes(cursor.getUTCDay())&&!excluded.has(iso))businessDays++;cursor.setUTCDate(cursor.getUTCDate()+1)}
  return {total,target,percentage:target?total/target*100:null,remaining,businessDays,dailyNeeded:businessDays?Math.ceil(remaining/businessDays):remaining?null:0};
}

/** Proyección orientativa independiente del saldo real; no contabiliza ingresos esperados. */
export function projectCash({opening,events,asOf,horizon}){
  amount(opening,'Saldo inicial',{negative:true});day(asOf);day(horizon);if(horizon<asOf)throw new Error('Período inválido');
  let balance=opening;const days=[];
  for(const e of [...events].sort((a,b)=>a.date.localeCompare(b.date))){day(e.date);amount(e.amount,'Evento');if(!['expected_income','commitment'].includes(e.kind))throw new Error('Evento inválido');if(e.date<asOf||e.date>horizon||e.paid)continue;balance=amount(balance+(e.kind==='expected_income'?e.amount:-e.amount),'Proyección',{negative:true});days.push({date:e.date,balance,kind:e.kind,amount:e.amount})}
  return {opening,projected:balance,events:days,deficit:days.filter(x=>x.balance<0)};
}
