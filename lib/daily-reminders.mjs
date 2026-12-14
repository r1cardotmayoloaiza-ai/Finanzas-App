const everyDay = (messages) => messages;

export const dailyMessages={
 morning:everyDay([
  '¡Feliz día! Un pequeño registro puede darte más claridad para hoy 🌿',
  'Arranca con calma: cuidar tus finanzas también es avanzar ✨',
  'Hoy puedes dar un paso sencillo hacia tus metas 💚',
  'Un vistazo a tus movimientos puede ayudarte a empezar con claridad 🌟',
  'Tu tranquilidad financiera se construye poco a poco. ¡Vamos a tu ritmo! 🙌',
  'Que tengas un gran día. Cuando puedas, deja tus cuentas al día 💸',
  'Cada decisión cuenta. FINANZA te acompaña en el camino 🏆'
 ]),
 midmorning:everyDay([
  '¿Ya anotaste ese movimiento pendiente? Un minuto puede dejarlo claro ✨',
  'La constancia se construye con pasos pequeños. ¿Registramos uno? 💚',
  'Tus metas avanzan cada vez que organizas un poco mejor tu dinero 🌟',
  'Una pausa breve para revisar tus finanzas también cuenta 🙌',
  'No tienes que hacerlo todo hoy. Empieza por un movimiento 💸',
  'Tu progreso no necesita ser perfecto, solo constante 🏆',
  'FINANZA está aquí para ayudarte a llevar tus cuentas con calma 🌿'
 ]),
 midday:everyDay([
  'Pausa financiera 💸 ¿Hay algún gasto o ingreso por anotar?',
  'Un momento para ti: registra lo que llevas del día y sigue con claridad ✨',
  '¿Tuviste algún gasto hoy? Anotarlo toma solo un momento 💚',
  'Tus cuentas también pueden tener una pausa breve. ¿Las revisamos? 🌿',
  'A mitad del día, un registro sencillo puede ayudarte a mantener el rumbo 🙌',
  'Lo que anotas hoy te ayuda a entender mejor tu dinero mañana 🌟',
  'Cuando tengas un minuto, deja tus movimientos del día al día 💸'
 ]),
 afternoon:everyDay([
  'La constancia de un campeón se construye paso a paso. FINANZA te acompaña 🏆',
  'Un paso más y tus cuentas quedan más claras. ¡Tú puedes! ✨',
  'Avanzar a tu ritmo también es avanzar. Registra un movimiento cuando puedas 💚',
  'Pequeños hábitos, más claridad. ¿Anotamos lo que falta? 🌟',
  'No necesitas resolverlo todo ahora: empieza con un paso 🙌',
  'Cada movimiento registrado te acerca a una mejor visión de tus finanzas 💸',
  'Tu esfuerzo de hoy suma. FINANZA te ayuda a mantener el rumbo 🌿'
 ]),
 lateafternoon:everyDay([
  'No tienes que hacerlo todo de una vez: registra un movimiento y sigue avanzando 💚',
  '¿Te quedó algo por anotar? Puedes hacerlo cuando tengas un momento ✨',
  'Un registro a la vez. Así se construye el hábito 🌿',
  'Tus finanzas merecen claridad, no afán. Avanza a tu ritmo 🙌',
  'Ya hiciste mucho hoy. Si falta algo, FINANZA te ayuda a organizarlo 💸',
  'Un pequeño paso también cuenta para tus metas 🌟',
  'Hazlo simple: anota lo pendiente y continúa con tranquilidad 🏆'
 ]),
 evening:[
  '¿Te quedó algo por anotar? Cierra el día con un poco más de claridad 🌙',
  'Un paso a la vez también te lleva lejos. Revisa tus movimientos cuando puedas 💚',
  'Tus metas se construyen con constancia. Anota lo que falta y sigue adelante ✨',
  'Registra tus movimientos pendientes y date el gusto de cerrar el día con calma 🌙',
  'Vas por buen camino. Un último vistazo a tus cuentas puede darte tranquilidad 🙌',
  'Cuidar tu dinero también es cuidarte. Termina el día a tu ritmo 💚',
  'Lo que avances hoy, por pequeño que sea, también suma 🌟'
 ],
 night:everyDay([
  'Buen trabajo cuidando de tu dinero. Descansa: mañana puedes dar otro paso ✨',
  'Por hoy, hiciste lo que pudiste. Descansa y sigue a tu ritmo 💚',
  'Tus hábitos se construyen día a día. Que descanses 🌙',
  'Cada paso suma. Mañana puedes continuar con calma 🌿',
  'Gracias por confiar en FINANZA para organizar tu camino. Buen descanso ✨',
  'Descansa: tus metas se alcanzan paso a paso 🏆',
  'Cierra el día con calma. Mañana será una nueva oportunidad 🌙'
 ])
};

const nameSlots = new Set(['morning','afternoon']);
const namedMessages={
 morning:[
  (name)=>`¡Feliz día, ${name}! Un pequeño registro puede darte más claridad 🌿`,
  (name)=>`${name}, empieza con calma: cuidar tus finanzas también es avanzar ✨`,
  (name)=>`Hoy puedes dar un paso sencillo hacia tus metas, ${name} 💚`,
  (name)=>`${name}, un vistazo a tus movimientos puede ayudarte a empezar con claridad 🌟`,
  (name)=>`Tu tranquilidad financiera se construye poco a poco, ${name}. ¡Vamos a tu ritmo! 🙌`,
  (name)=>`Que tengas un gran día, ${name}. Cuando puedas, deja tus cuentas al día 💸`,
  (name)=>`${name}, cada decisión cuenta. FINANZA te acompaña en el camino 🏆`
 ],
 afternoon:[
  (name)=>`${name}, la constancia se construye paso a paso. FINANZA te acompaña 🏆`,
  (name)=>`Un paso más, ${name}, y tus cuentas quedan más claras. ¡Tú puedes! ✨`,
  (name)=>`Avanzar a tu ritmo también es avanzar, ${name}. Registra un movimiento cuando puedas 💚`,
  (name)=>`${name}, pequeños hábitos traen más claridad. ¿Anotamos lo que falta? 🌟`,
  (name)=>`No tienes que resolverlo todo ahora, ${name}: empieza con un paso 🙌`,
  (name)=>`Cada movimiento registrado te acerca a tus metas, ${name} 💸`,
  (name)=>`${name}, tu esfuerzo de hoy suma. FINANZA te ayuda a mantener el rumbo 🌿`
 ]
};

function firstName(value){return String(value||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().split(/\s+/)[0]?.slice(0,32)||''}

export function dailyMessage(date,slot,name=''){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Object.hasOwn(dailyMessages,slot))throw new Error('Fecha o momento inválido');
 const [y,m,d]=date.split('-').map(Number);const value=new Date(Date.UTC(y,m-1,d));
 if(value.toISOString().slice(0,10)!==date)throw new Error('Fecha inválida');
 const serial=Math.floor(value.getTime()/86400000);const offset=Object.keys(dailyMessages).indexOf(slot)*3;const index=((serial+offset)%7+7)%7;
 const person=firstName(name);
 if(person&&nameSlots.has(slot))return namedMessages[slot][index](person);
 return dailyMessages[slot][index];
}
