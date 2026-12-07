// Only accept a priced estimate when the provider actually returned grounded links.
export function parseMarketEstimate(result){
 const candidate=result?.candidates?.[0];
 const links=(candidate?.groundingMetadata?.groundingChunks||[]).map(x=>x?.web).filter(x=>{try{const u=new URL(x?.uri);return u.protocol==='https:'&&Boolean(u.hostname)&&!u.username&&!u.password}catch{return false}});
 const sources=[...new Map(links.map(x=>[x.uri,{url:x.uri,title:String(x.title||new URL(x.uri).hostname).slice(0,120)}])).values()].slice(0,5);
 if(!candidate?.groundingMetadata?.webSearchQueries?.length||sources.length<2)return null;
 const text=(candidate.content?.parts||[]).map(x=>x.text||'').join('');
 const match=text.match(/\{[\s\S]*?\}/);if(!match)return null;
 try{const data=JSON.parse(match[0]);const value=Number(data.valor_cop);if(data.suficiente!==true||!Number.isSafeInteger(value)||value<1||value>9000000000000)return null;return {value,sources}}catch{return null}
}
