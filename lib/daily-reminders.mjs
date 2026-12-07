const everyDay = (message) => Array(7).fill(message);

export const dailyMessages={
 morning:[
  'Domingo: ¡feliz día! Cuida tus finanzas con calma; cada registro cuenta 🌿',
  'Lunes: ¡buen inicio de semana! Registra tus movimientos y empieza con claridad ✨',
  'Martes: ¡feliz día! Recuerda cuidar tus finanzas, un paso a la vez 💚',
  'Miércoles: ¡que tengas un gran día! Un registro hoy te acerca a tus metas 🌟',
  'Jueves: ¡feliz día! Mantén tus cuentas claras y avanza a tu ritmo 💸',
  'Viernes: ¡buen día! Registra tus movimientos y disfruta con más tranquilidad 🙌',
  'Sábado: ¡disfruta tu día! FINANZA te acompaña a cuidar cada paso 🏆'
 ],
 midmorning:everyDay('Cada movimiento que registras es un paso hacia tus metas. ¡Tú puedes! ✨'),
 midday:everyDay('Pausa financiera 💸 ¿Hay algún gasto o ingreso por anotar? Un minuto basta para verlo claro.'),
 afternoon:everyDay('La constancia de un campeón se construye paso a paso. Registra uno hoy; FINANZA te acompaña 🏆'),
 lateafternoon:everyDay('No tienes que hacerlo todo de una vez: registra un movimiento y sigue avanzando 💚'),
 evening:[
  'Domingo: cierra la semana con tus cuentas claras y empieza la próxima con tranquilidad 🌙',
  '¿Te quedó algo por anotar? Dedica un minuto y cierra el día con más claridad 🌙',
  'Un paso a la vez también te lleva lejos. Revisa tus movimientos cuando puedas 💚',
  'Tus metas se construyen con constancia. Anota lo que falta y sigue adelante ✨',
  'Registra tus movimientos pendientes y date el gusto de cerrar el día con claridad 🌙',
  'Vas por buen camino. Un último vistazo a tus cuentas puede darte tranquilidad 🙌',
  'Cuidar tu dinero también es cuidarte. Termina el día a tu ritmo 💚'
 ],
 night:everyDay('Buen trabajo cuidando de tu dinero. Descansa: mañana puedes dar otro paso ✨')
};

export function dailyMessage(date,slot){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Object.hasOwn(dailyMessages,slot))throw new Error('Fecha o momento inválido');const [y,m,d]=date.split('-').map(Number);const value=new Date(Date.UTC(y,m-1,d));if(value.toISOString().slice(0,10)!==date)throw new Error('Fecha inválida');return dailyMessages[slot][value.getUTCDay()]}
