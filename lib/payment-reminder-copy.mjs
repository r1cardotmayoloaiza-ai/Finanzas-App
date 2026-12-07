import {generateGeminiJson} from './gemini-client.mjs';

function paymentLabel(value){
 const label=String(value||'un pago programado').trim().replace(/\s+/g,' ').slice(0,100)||'un pago programado';
 const core=label.replace(/^(?:pagar|pago(?:\s+de)?)\s+/i,'').trim()||label;
 return {label,core,usesPaymentWord:/^pago(?:\s|$)/i.test(label)};
}

export function fallbackPaymentReminder(title,offset){
 const {core,usesPaymentWord}=paymentLabel(title);
 const action=usesPaymentWord?`el pago de ${core}`:`pagar ${core}`;
 if(offset<0){const days=-offset;return `Faltan ${days} ${days===1?'día':'días'} para ${action}. Puedes revisar tu presupuesto con tiempo. ⏳`}
 if(offset===0)return `Hoy vence el pago de ${core}. Si ya lo pagaste, puedes marcarlo en FINANZA. 💳`;
 return `El pago de ${core} venció ayer. Si ya lo pagaste, puedes marcarlo en FINANZA. 💳`;
}

function normalized(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}

export async function paymentReminderMessage(title,offset){
 const fallback=fallbackPaymentReminder(title,offset);
 const apiKey=process.env.GEMINI_API_KEY?.trim();
 if(!apiKey)return fallback;
 const {label,core}=paymentLabel(title);
 const timing=offset<0?`Faltan ${-offset} ${offset===-1?'día':'días'}.` : offset===0?'El pago vence hoy.':'El pago venció ayer.';
 const prompt=`Redacta el cuerpo de una notificación push financiera en español natural de Colombia. Datos: nombre registrado=${JSON.stringify(label)}; nombre del servicio o compromiso=${JSON.stringify(core)}; estado=${timing}. Conserva el nombre reconocible, el número de días y el estado exactos. No inventes montos, acciones, recargos ni información. Tono amable, alentador y breve (máximo 150 caracteres), con como máximo un emoji. Para un vencimiento futuro usa la forma «Faltan N días para pagar [nombre]»; si el nombre ya empieza con «Pago de», evita repetir «pagar pago». No menciones días de la semana. Devuelve únicamente JSON con la propiedad body.`;
 try{
  const result=await generateGeminiJson(apiKey,{systemInstruction:{parts:[{text:'Eres editor de notificaciones breves para una aplicación financiera. Respeta cada dato y redacta en español claro, cálido y natural.'}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:.25,maxOutputTokens:100,responseMimeType:'application/json'}},{timeoutMs:1800,models:['gemini-2.5-flash-lite']});
  const body=typeof result.body==='string'?result.body.trim().replace(/^['"“”]+|['"“”]+$/g,'').replace(/\s+/g,' '):'';
  const normalizedBody=normalized(body);const requiredName=normalized(core).split(/\s+/).filter(word=>word.length>2&&!['pago','para','con','por','una','uno','sus'].includes(word));
  if(!body||body.length>150||/[\r\n]/.test(body)||requiredName.some(word=>!normalizedBody.includes(word)))return fallback;
  if(offset<0&&(!normalizedBody.includes(String(-offset))||!normalizedBody.includes('faltan')))return fallback;
  if(offset===0&&(!normalizedBody.includes('hoy')||!normalizedBody.includes('vence')))return fallback;
  if(offset>0&&(!normalizedBody.includes('ayer')||!normalizedBody.includes('vencio')))return fallback;
  return body;
 }catch{return fallback}
}
