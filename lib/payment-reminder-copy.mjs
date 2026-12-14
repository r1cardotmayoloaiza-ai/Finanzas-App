import {generateGeminiJson} from './gemini-client.mjs';

function paymentLabel(value){
 const label=String(value||'un pago programado').trim().replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').slice(0,100)||'un pago programado';
 const core=label.replace(/^(?:pagar|pago(?:\s+de)?)\s+/i,'').trim()||label;
 return {label,core,usesPaymentWord:/^pago(?:\s|$)/i.test(label)};
}

function cleanName(value){return String(value||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().split(/\s+/)[0]?.slice(0,32)||''}
function variation(seed,count){let hash=0;for(const char of String(seed||''))hash=(Math.imul(hash,31)+char.charCodeAt(0))|0;return Math.abs(hash)%count}

export function fallbackPaymentReminder(title,offset,name='',seed=''){
 const {core,usesPaymentWord}=paymentLabel(title);const person=cleanName(name);const action=usesPaymentWord?`el pago de ${core}`:`pagar ${core}`;const index=variation(`${seed}/${title}/${offset}`,3);
 if(offset<0){const days=-offset;const word=days===1?'día':'días';const messages=[`Faltan ${days} ${word} para ${action}. Puedes organizarte con tiempo ⏳`,`Tu pago de ${core} se acerca: faltan ${days} ${word}. Échale un vistazo a tu presupuesto 💳`,`A ${days} ${word} de ${action}. Un vistazo a tu presupuesto puede ayudarte ✨`];const message=messages[index];return person?`${person}, ${message[0].toLowerCase()}${message.slice(1)}`:message}
 if(offset===0){const messages=[`Hoy vence el pago de ${core}. Si ya lo pagaste, puedes marcarlo en FINANZA 💳`,`El pago de ${core} es para hoy. Revísalo cuando tengas un momento ✨`,`Hoy es el día de ${core}. Consulta tu calendario y confirma el pago 💚`];const message=messages[index];return person?`${person}, ${message[0].toLowerCase()}${message.slice(1)}`:message}
 return `El pago de ${core} venció ayer. Si ya lo hiciste, puedes marcarlo en FINANZA ✅`;
}

function normalized(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}

export async function paymentReminderMessage(title,offset,name='',seed=''){
 const person=cleanName(name);const fallback=fallbackPaymentReminder(title,offset,person,seed);
 const apiKey=process.env.GEMINI_API_KEY?.trim();
 if(!apiKey)return fallback;
 const {label,core}=paymentLabel(title);
 const timing=offset<0?`Faltan ${-offset} ${offset===-1?'día':'días'}.` : offset===0?'El pago vence hoy.':'El pago venció ayer.';
 const prompt=`Redacta el cuerpo de una notificación push financiera en español natural de Colombia. Nombre de quien recibe=${JSON.stringify(person||'no disponible')}; nombre registrado=${JSON.stringify(label)}; nombre del servicio o compromiso=${JSON.stringify(core)}; estado=${timing}. Si el nombre de quien recibe está disponible, inclúyelo al principio de forma natural. Conserva el nombre del servicio, número de días y estado exactos. Varía la redacción con tono amable y cercano; no repitas frases hechas. No inventes montos, acciones, recargos ni información. Máximo 150 caracteres, un emoji como máximo. Para un vencimiento futuro debe quedar claro cuánto falta; evita frases raras como «pagar pago». No menciones días de la semana. Devuelve únicamente JSON con la propiedad body.`;
 try{
  const result=await generateGeminiJson(apiKey,{systemInstruction:{parts:[{text:'Eres editor de notificaciones breves para una aplicación financiera. Respeta cada dato y redacta en español claro, cálido y natural.'}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:.55,maxOutputTokens:120,responseMimeType:'application/json'}},{timeoutMs:1800,models:['gemini-2.5-flash-lite']});
  const body=typeof result.body==='string'?result.body.trim().replace(/^['"“”]+|['"“”]+$/g,'').replace(/\s+/g,' '):'';
  const normalizedBody=normalized(body);const requiredName=normalized(core).split(/\s+/).filter(word=>word.length>2&&!['pago','para','con','por','una','uno','sus'].includes(word));
  if(!body||body.length>150||/[\r\n]/.test(body)||requiredName.some(word=>!normalizedBody.includes(word))||(person&&!normalizedBody.includes(normalized(person))))return fallback;
  if(offset<0&&(!normalizedBody.includes(String(-offset))||!normalizedBody.includes('faltan')))return fallback;
  if(offset===0&&(!normalizedBody.includes('hoy')||!normalizedBody.includes('vence')))return fallback;
  if(offset>0&&(!normalizedBody.includes('ayer')||!normalizedBody.includes('vencio')))return fallback;
  return body;
 }catch{return fallback}
}
