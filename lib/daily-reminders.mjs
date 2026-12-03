export const dailyMessages={
 morning:[
  'Domingo: disfruta el día y recuerda registrar cualquier gasto que hagas.',
  'Lunes: empieza la semana al día. Anota tus primeros gastos cuando los hagas.',
  'Martes: comienza el día con claridad y registra tus movimientos.',
  'Miércoles: un pequeño registro hoy te ayuda a cuidar tu dinero.',
  'Jueves: si hoy recibes o gastas dinero, anótalo en FINANZA.',
  'Viernes: lleva tus gastos al día antes de comenzar el fin de semana.',
  'Sábado: si sales o haces compras, recuerda anotarlas.'
 ],
 midmorning:[
  'Domingo: si hiciste compras esta mañana, puedes anotarlas ahora.',
  'Lunes: ¿ya gastaste en transporte o un café? Regístralo.',
  'Martes: no olvides anotar tus compras de la mañana.',
  'Miércoles: tus gastos pequeños también cuentan. Regístralos.',
  'Jueves: mantén al día cualquier pago que hayas hecho esta mañana.',
  'Viernes: registra tus primeras compras del día.',
  'Sábado: anota cualquier gasto antes de seguir con tus planes.'
 ],
 midday:[
  'Domingo: ¿saliste a comer o hiciste alguna compra? Regístrala cuando puedas.',
  'Lunes: ¿pagaste almuerzo o transporte? Anota ese gasto en FINANZA.',
  'Martes: cada gasto cuenta. Registra el almuerzo o las compras de hoy.',
  'Miércoles: ¿compraste almuerzo o hiciste mercado? Regístralo en FINANZA.',
  'Jueves: dedica un minuto a registrar los gastos e ingresos que llevas hoy.',
  'Viernes: recuerda anotar almuerzo, transporte o alguna compra pendiente.',
  'Sábado: si hiciste mercado o saliste a comer, registra lo que gastaste.'
 ],
 afternoon:[
  'Domingo: ¿compartiste un almuerzo? Recuerda anotar lo que gastaste.',
  'Lunes: si tuviste gastos después del almuerzo, regístralos.',
  'Martes: registra tus compras y mantén tus cuentas al día.',
  'Miércoles: ¿quedó pendiente algún gasto de hoy? Anótalo.',
  'Jueves: tus movimientos de esta tarde también cuentan.',
  'Viernes: si hiciste compras, tómate un minuto para registrarlas.',
  'Sábado: recuerda anotar tus gastos de la tarde.'
 ],
 lateafternoon:[
  'Domingo: registra tus compras antes de cerrar la semana.',
  'Lunes: revisar tus gastos ahora te ayuda a terminar el día al día.',
  'Martes: si pagaste transporte o una compra, anótalo.',
  'Miércoles: dedica un momento a registrar tus movimientos.',
  'Jueves: ¿recibiste dinero hoy? También puedes registrarlo.',
  'Viernes: pon al día tus movimientos antes de salir.',
  'Sábado: no olvides registrar tus salidas y compras.'
 ],
 evening:[
  'Domingo: revisa tus movimientos y empieza la semana con tus cuentas al día.',
  'Lunes: antes de cerrar el día, anota cualquier movimiento que falte.',
  'Martes: ¿quedó algún gasto sin registrar? Este es un buen momento para hacerlo.',
  'Miércoles: revisa lo que gastaste hoy y registra lo que haga falta.',
  'Jueves: cierra el día con tus ingresos y gastos registrados.',
  'Viernes: registra tus movimientos pendientes y disfruta el fin de semana.',
  'Sábado: antes de terminar el día, anota tus compras o salidas.'
 ],
 night:[
  'Domingo: revisa tus últimos movimientos y prepara una nueva semana.',
  'Lunes: termina el día con tus gastos registrados.',
  'Martes: un último vistazo te ayuda a mantener tus finanzas al día.',
  'Miércoles: registra cualquier movimiento que falte antes de descansar.',
  'Jueves: cierra tu día anotando gastos o ingresos pendientes.',
  'Viernes: si saliste esta noche, recuerda registrar tus gastos.',
  'Sábado: cierra el día registrando tus últimas compras.'
 ]
};
export function dailyMessage(date,slot){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Object.hasOwn(dailyMessages,slot))throw new Error('Fecha o momento inválido');const [y,m,d]=date.split('-').map(Number);const value=new Date(Date.UTC(y,m-1,d));if(value.toISOString().slice(0,10)!==date)throw new Error('Fecha inválida');return dailyMessages[slot][value.getUTCDay()]}
