const MODELS=['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-2.5-flash-lite','gemini-2.5-flash','gemini-flash-latest'];
export class GeminiError extends Error{constructor(code,status=0){super(code);this.name='GeminiError';this.code=code;this.status=status}}
export function geminiMessage(error){
 const code=error instanceof GeminiError?error.code:'unavailable';
 if(code==='key')return 'La clave de Gemini no es válida o no tiene acceso. Revisa GEMINI_API_KEY en Vercel y las restricciones de la clave.';
 if(code==='quota')return 'Gemini alcanzó un límite de uso o cuota. Revisa la cuota del proyecto en Google AI Studio e inténtalo más tarde.';
 if(code==='model')return 'Los modelos de Gemini disponibles no pudieron responder. Revisa el acceso a modelos del proyecto.';
 if(code==='input')return 'Gemini no pudo procesar este contenido. Revisa el formato y vuelve a intentarlo.';
 if(code==='empty')return 'Gemini no devolvió datos suficientes. Inténtalo de nuevo o completa el registro manualmente.';
 return 'El servicio de IA no está disponible en este momento. Puede estar saturado o presentar un problema de conexión. Inténtalo de nuevo más tarde.';
}
function classify(status,payload){const detail=String(payload?.error?.message||'').toLowerCase();if(status===401||status===403||(status===400&&(/api.key|api key|credential|permission.denied/.test(detail))))return 'key';if(status===429)return 'quota';if(status===404)return 'model';if(status===400||status===413)return 'input';return 'unavailable'}
export async function generateGeminiJson(apiKey,body,{fetcher=fetch,timeoutMs=4500,models=MODELS}={}){
 let last=new GeminiError('unavailable');
 for(const model of models){
  let response;try{response=await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)})}catch{last=new GeminiError('unavailable');continue}
  let data;try{data=await response.json()}catch{last=new GeminiError('unavailable',response.status);continue}
  if(!response.ok){const code=classify(response.status,data);last=new GeminiError(code,response.status);if(code==='key'||code==='input')throw last;continue}
  const candidate=data?.candidates?.[0];const text=(candidate?.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('').trim();
  if(!text||candidate?.finishReason==='MAX_TOKENS'){last=new GeminiError('empty',response.status);continue}
  try{const parsed=JSON.parse(text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/i,''));if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error();return parsed}catch{last=new GeminiError('empty',response.status)}
 }
 throw last;
}
