import {NextRequest,NextResponse} from 'next/server';
import atmDirectory from '../../../../data/atm-directory.json';
import {normalizeAtmText} from '../../../../lib/atm-networks.mjs';
import {createSupabaseServer} from '../../../../lib/supabase/server';

export const dynamic='force-dynamic';
export const maxDuration=30;

type Center={lat:number;lon:number};
type Place={center:Center;bounds:[number,number,number,number];label:string};
type OsmItem={type:string;id:number;lat?:number;lon?:number;center?:Center;tags?:Record<string,string>};
type DirectoryEntry={id:string;name:string;city:string;department:string;address:string;code:string;source:string;sourceAsOf:string;sourceUrl:string};
const directory=atmDirectory as DirectoryEntry[];
const atmPointsCache=new Map<string,{expires:number;value:{points:ReturnType<typeof asPoints>;error:string}}>();
const atmPointsInFlight=new Map<string,Promise<{points:ReturnType<typeof asPoints>;error:string}>>();
type ApifyAtm={id:string;name:string;city:string;department:string;address:string;code:string;source:string;sourceAsOf:string;sourceUrl:string;bank:string;lat?:number;lon?:number};
type ApifyResponse={entries:ApifyAtm[];points:ReturnType<typeof asPoints>;source:string;configured:boolean;error?:string};
const apifySearchCache=new Map<string,{expires:number;value:ApifyResponse}>();
const apifyRateLimit=new Map<string,{start:number;count:number}>();

function directoryCityMatches(recordCity:string,query:string){
 const city=normalizeAtmText(recordCity.replace(/\uFFFD/g,''));
 const wanted=normalizeAtmText(query.replace(/\uFFFD/g,'').split(',')[0].trim());
 return Boolean(wanted)&&((city===wanted)||(city.startsWith(`${wanted} `))||(wanted.startsWith(`${city} `)));
}

function asPoints(items:OsmItem[]){
 return items.map(item=>({id:`${item.type}/${item.id}`,lat:item.lat??item.center?.lat,lon:item.lon??item.center?.lon,tags:item.tags||{}})).filter(item=>typeof item.lat==='number'&&Number.isFinite(item.lat)&&typeof item.lon==='number'&&Number.isFinite(item.lon));
}

function getValue(item:Record<string,unknown>,paths:string[]):unknown{
 for(const path of paths){
  const value=path.split('.').reduce<unknown>((current,key)=>current&&typeof current==='object'?(current as Record<string,unknown>)[key]:undefined,item);
  if(value!==undefined&&value!==null&&value!=='')return value;
 }
 return undefined;
}

function asText(value:unknown):string{
 if(typeof value==='string'||typeof value==='number')return String(value).trim();
 if(value&&typeof value==='object'){
  const item=value as Record<string,unknown>;
  return ['formatted','label','full','street','address','name'].map(key=>item[key]).find(entry=>typeof entry==='string'&&entry.trim()) as string||'';
 }
 return '';
}

function applyTemplate(value:unknown,variables:Record<string,string>):unknown{
 if(typeof value==='string')return value.replace(/\{\{(query|city|bank|country)\}\}/g,(_match,key:string)=>variables[key]||'');
 if(Array.isArray(value))return value.map(item=>applyTemplate(item,variables));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,applyTemplate(item,variables)]));
 return value;
}

function normalizeApifyItems(raw:unknown[],city:string,bank:string,actorId:string):ApifyResponse{
 const entries:ApifyAtm[]=[];
 for(const [index,value] of raw.slice(0,100).entries()){
  if(!value||typeof value!=='object')continue;
  const item=value as Record<string,unknown>;
  const name=asText(getValue(item,['name','title','atmName','atm_name','locationName','location_name','placeName','place_name']))||'Cajero automático';
  const itemBank=asText(getValue(item,['bank','bankName','bank_name','operator','brand','network']))||bank||'Entidad no informada';
  const address=asText(getValue(item,['address','formattedAddress','formatted_address','fullAddress','full_address','streetAddress','street_address','location.address','location.formattedAddress']));
  const itemCity=asText(getValue(item,['city','municipality','locality','address.city','location.city']))||city;
  const department=asText(getValue(item,['department','state','region','address.state','location.department']));
  const code=asText(getValue(item,['code','atmId','atm_id','locationId','location_id','id']));
  const latValue=getValue(item,['lat','latitude','location.lat','location.latitude','coordinates.lat','geo.lat','geometry.location.lat']);
  const lonValue=getValue(item,['lon','lng','longitude','location.lon','location.lng','location.longitude','coordinates.lon','geo.lon','geometry.location.lng']);
  const geoCoordinates=getValue(item,['geometry.coordinates','coordinates']);
  const coords=Array.isArray(geoCoordinates)?geoCoordinates:[];
  const lat=Number(latValue??coords[1]);
  const lon=Number(lonValue??coords[0]);
  const hasCoordinates=Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-5.5&&lat<=13.5&&lon>=-82&&lon<=-66.5;
  if(!address&&!hasCoordinates&&name==='Cajero automático')continue;
  const sourceUrl=asText(getValue(item,['sourceUrl','source_url','officialUrl','official_url','website']));
  entries.push({id:`apify/${code||index}/${normalizeAtmText(`${itemBank}-${address||name}`).replace(/\s+/g,'-').slice(0,70)}`,name,city:itemCity,department,address,code,source:`Apify · ${actorId}`,sourceAsOf:new Date().toISOString(),sourceUrl,bank:itemBank,...(hasCoordinates?{lat,lon}:{})});
 }
 const points=entries.filter(entry=>typeof entry.lat==='number'&&typeof entry.lon==='number').map(entry=>({id:entry.id,lat:entry.lat as number,lon:entry.lon as number,tags:{name:entry.name,operator:entry.bank,'addr:street':entry.address,'addr:city':entry.city,'addr:state':entry.department,source:entry.source,'source:url':entry.sourceUrl,'location:precision':'provided by source','directions:query':[entry.name,entry.address,entry.city,entry.department,'Colombia'].filter(Boolean).join(', ')}}));
 return {entries,points,source:`Actor de Apify: ${actorId}`,configured:true};
}

async function searchApifyAtms(city:string,bank:string):Promise<ApifyResponse>{
 let bundledConfig:{token?:unknown;actorId?:unknown;inputTemplate?:unknown}|undefined;
 const rawConfig=process.env.APIFY_ATM_CONFIG?.trim();
 if(rawConfig){
  try{const parsed=JSON.parse(rawConfig) as unknown;if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error();bundledConfig=parsed as {token?:unknown;actorId?:unknown;inputTemplate?:unknown}}
  catch{return {entries:[],points:[],source:'Apify',configured:true,error:'APIFY_ATM_CONFIG debe ser un objeto JSON válido.'}}
 }
 const token=String(bundledConfig?.token||process.env.APIFY_API_TOKEN||'').trim();
 const actorId=String(bundledConfig?.actorId||process.env.APIFY_ATM_ACTOR_ID||'').trim();
 if(!token||!actorId)return {entries:[],points:[],source:'Apify',configured:false};
 if(!/^[A-Za-z0-9~_.-]{3,120}$/.test(actorId))return {entries:[],points:[],source:'Apify',configured:true,error:'El ID del Actor de Apify no tiene un formato válido.'};
 const cleanCity=city.trim().slice(0,100);
 const cleanBank=bank.trim().slice(0,80);
 const key=normalizeAtmText(`${actorId}|${cleanCity}|${cleanBank}`);
 const cached=apifySearchCache.get(key);
 if(cached&&cached.expires>Date.now())return cached.value;
 let input:unknown=bundledConfig?.inputTemplate??{query:'Cajeros {{bank}} en {{city}}, {{country}}',city:'{{city}}',bank:'{{bank}}',country:'Colombia',maxResults:30};
 const rawTemplate=process.env.APIFY_ATM_INPUT_TEMPLATE?.trim();
 if(typeof input==='string'){
  try{input=JSON.parse(input)}catch{return {entries:[],points:[],source:`Actor de Apify: ${actorId}`,configured:true,error:'La plantilla JSON dentro de APIFY_ATM_CONFIG no es válida.'}}
 }else if(!bundledConfig?.inputTemplate&&rawTemplate){
  try{input=JSON.parse(rawTemplate)}catch{return {entries:[],points:[],source:`Actor de Apify: ${actorId}`,configured:true,error:'APIFY_ATM_INPUT_TEMPLATE debe contener JSON válido.'}}
 }
 input=applyTemplate(input,{query:`Cajeros ${cleanBank||'automáticos'} en ${cleanCity}, Colombia`,city:cleanCity,bank:cleanBank,country:'Colombia'});
 try{
  const response=await fetch(`https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?format=json&timeout=18&memory=512`,{method:'POST',headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(22000),cache:'no-store'});
  if(!response.ok){
   const status=response.status;
   return {entries:[],points:[],source:`Actor de Apify: ${actorId}`,configured:true,error:status===402?'Apify agotó el crédito disponible o el Actor requiere pago.':status===401||status===403?'Apify rechazó la credencial o el acceso al Actor.':`El Actor de Apify respondió con el código ${status}.`};
  }
  const result=await response.json() as unknown;
  const items=Array.isArray(result)?result:(result&&typeof result==='object'?(['items','results','data','places','atms'].map(key=>(result as Record<string,unknown>)[key]).find(Array.isArray)||[]):[]);
  const value=normalizeApifyItems(items as unknown[],cleanCity,cleanBank,actorId);
  apifySearchCache.set(key,{expires:Date.now()+10*60*1000,value});
  if(apifySearchCache.size>100){const oldest=apifySearchCache.keys().next().value;if(oldest)apifySearchCache.delete(oldest)}
  return value;
 }catch(error){
  return {entries:[],points:[],source:`Actor de Apify: ${actorId}`,configured:true,error:error instanceof Error&&error.name==='TimeoutError'?'La búsqueda de respaldo tardó demasiado. Inténtalo de nuevo en un momento.':'No pudimos consultar el Actor de Apify en este momento.'};
 }
}

async function findPlace(query:string):Promise<Place>{
 const params=new URLSearchParams({format:'jsonv2',countrycodes:'co',addressdetails:'1',limit:'1',q:`${query}, Colombia`});
 const response=await fetch(`https://nominatim.openstreetmap.org/search?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:3600}});
 if(!response.ok)throw new Error('No pudimos consultar el buscador de ciudades. Inténtalo de nuevo.');
 const results=await response.json() as {lat:string;lon:string;display_name:string;boundingbox?:string[]}[];
 const found=results[0];
 if(!found)throw new Error('No encontramos esa ciudad o barrio en Colombia. Revisa el nombre e inténtalo otra vez.');
 const raw=found.boundingbox?.map(Number);
 const bounds:Place['bounds']=raw?.length===4&&raw.every(Number.isFinite)?[raw[0],raw[2],raw[1],raw[3]]:[Number(found.lat)-.1,Number(found.lon)-.1,Number(found.lat)+.1,Number(found.lon)+.1];
 return {center:{lat:Number(found.lat),lon:Number(found.lon)},bounds,label:found.display_name};
}

async function findAtms(bounds:Place['bounds']):Promise<{points:ReturnType<typeof asPoints>;error:string}>{
 const [south,west,north,east]=bounds;
 const centerLat=(south+north)/2,centerLon=(west+east)/2;
 // City boundary boxes can cover a large rural area. Search a useful radius around
 // the requested center so Overpass does less work and is less likely to time out.
 const radiusKm=Math.max(3,Math.min(10,Math.max(north-south,east-west)*55));
 const key=[centerLat,centerLon,radiusKm].map(value=>value.toFixed(3)).join(':');
 const cached=atmPointsCache.get(key);
 if(cached&&cached.expires>Date.now())return cached.value;
 const pending=atmPointsInFlight.get(key);
 if(pending)return pending;
 const lookup=(async()=>{
  const query=`[out:json][timeout:15];(nwr(around:${Math.round(radiusKm*1000)},${centerLat},${centerLon})["amenity"="atm"];nwr(around:${Math.round(radiusKm*1000)},${centerLat},${centerLon})["amenity"="bank"]["atm"="yes"];);out center tags 400;`;
  let lastError='Los servicios de ubicaciones no respondieron.';
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.nchc.org.tw/api/interpreter']){
   try{
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'FINANZA ATM locator/1.0'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(8500),cache:'no-store'});
    if(!response.ok){lastError=`El catálogo de cajeros respondió con el código ${response.status}.`;continue}
    const data=await response.json() as {elements?:OsmItem[];remark?:string};
    if(data.remark){lastError='El catálogo de cajeros agotó el tiempo de espera.';continue}
    if(!Array.isArray(data.elements)){lastError='El catálogo de cajeros envió una respuesta incompleta.';continue}
    const value={points:asPoints(data.elements),error:''};
    // ATM locations change infrequently; keep both positive and empty answers briefly.
    atmPointsCache.set(key,{expires:Date.now()+10*60_000,value});
    if(atmPointsCache.size>200){const oldest=atmPointsCache.keys().next().value;if(oldest)atmPointsCache.delete(oldest)}
    return value;
   }catch{lastError='El catálogo de cajeros está tardando en responder.'}
  }
  return {points:[],error:lastError};
 })();
 atmPointsInFlight.set(key,lookup);
 try{return await lookup}finally{atmPointsInFlight.delete(key)}
}

export async function GET(request:NextRequest){
 const mode=request.nextUrl.searchParams.get('mode');
 if(mode==='apify'){
  const city=request.nextUrl.searchParams.get('city')?.trim().slice(0,100)||'';
  const bank=request.nextUrl.searchParams.get('bank')?.trim().slice(0,80)||'';
  if(!city)return NextResponse.json({error:'Escribe una ciudad para buscar en la fuente de respaldo.'},{status:400});
  try{
   const supabase=await createSupabaseServer();
   const auth=await supabase.auth.getClaims();
   if(auth.error||!auth.data?.claims?.sub)return NextResponse.json({error:'Inicia sesión para consultar la fuente de respaldo.'},{status:401});
   const userId=String(auth.data.claims.sub);
   const now=Date.now(),window=apifyRateLimit.get(userId);
   if(window&&now-window.start<60_000&&window.count>=5)return NextResponse.json({error:'Alcanzaste el límite temporal de búsquedas externas. Espera un minuto; tus búsquedas locales siguen disponibles.'},{status:429});
   apifyRateLimit.set(userId,window&&now-window.start<60_000?{start:window.start,count:window.count+1}:{start:now,count:1});
   if(apifyRateLimit.size>500){const oldest=apifyRateLimit.keys().next().value;if(oldest)apifyRateLimit.delete(oldest)}
  }catch{return NextResponse.json({error:'No pudimos validar la sesión para consultar la fuente de respaldo.'},{status:503})}
  const result=await searchApifyAtms(city,bank);
  return NextResponse.json(result,{headers:{'Cache-Control':'private, max-age=0, no-store'}});
 }
 if(mode==='geocode'){
  const address=request.nextUrl.searchParams.get('address')?.trim().slice(0,160)||'';
  const city=request.nextUrl.searchParams.get('city')?.trim().slice(0,80)||'';
  const department=request.nextUrl.searchParams.get('department')?.trim().slice(0,80)||'';
  if(!address||!city)return NextResponse.json({error:'Este registro no tiene una dirección suficiente para ubicarlo.'},{status:400});
  try{
   const q=[address,city,department,'Colombia'].filter(Boolean).join(', ');
   const params=new URLSearchParams({format:'jsonv2',countrycodes:'co',addressdetails:'1',limit:'1',q});
   const response=await fetch(`https://nominatim.openstreetmap.org/search?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:86400}});
   if(!response.ok)throw new Error('El buscador de direcciones no respondió.');
   const found=(await response.json() as {lat:string;lon:string;display_name:string;type?:string;class?:string;address?:Record<string,string> }[])[0];
   const normalizedCity=normalizeAtmText(city);
   const resultText=normalizeAtmText(found?.display_name||'');
   const street=found?.address?.road||found?.address?.pedestrian||found?.address?.residential||'';
   const broadPlace=['city','county','state','administrative','municipality'].includes(found?.type||'');
   if(!found||!resultText.includes(normalizedCity)||broadPlace||!street){
    return NextResponse.json({error:'No encontramos un punto suficientemente preciso para ponerlo en el mapa. La dirección del directorio sigue disponible para abrirla en Google Maps.'},{headers:{'Cache-Control':'private, max-age=60'}});
   }
   return NextResponse.json({point:{lat:Number(found.lat),lon:Number(found.lon),label:found.display_name}},{headers:{'Cache-Control':'public, max-age=86400, stale-while-revalidate=604800'}});
  }catch(error){
   return NextResponse.json({error:error instanceof Error?error.message:'No pudimos ubicar esta dirección.'},{status:502});
  }
 }
 if(mode==='directory'){
  const city=request.nextUrl.searchParams.get('city')?.trim()||'';
  if(!city)return NextResponse.json({error:'Escribe una ciudad para consultar el directorio.'},{status:400});
  const matches=directory.filter(entry=>directoryCityMatches(entry.city,city));
  const limit=2500;
  return NextResponse.json({entries:matches.slice(0,limit),total:matches.length,truncated:matches.length>limit},{headers:{'Cache-Control':'public, max-age=300, stale-while-revalidate=3600'}});
 }
 if(mode==='nearby'){
  const lat=Number(request.nextUrl.searchParams.get('lat'));
  const lon=Number(request.nextUrl.searchParams.get('lon'));
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -5||lat>14||lon< -82||lon> -66)return NextResponse.json({error:'La ubicación no corresponde a Colombia.'},{status:400});
  try{
   const params=new URLSearchParams({format:'jsonv2',lat:String(lat),lon:String(lon),zoom:'10',addressdetails:'1'});
   const response=await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(7000),next:{revalidate:3600}});
   if(!response.ok)throw new Error('No pudimos identificar la ciudad de tu ubicación.');
   const result=await response.json() as {address?:Record<string,string>};
   const address=result.address||{};
   const city=address.city||address.town||address.municipality||address.village||address.county||'';
   if(!city)return NextResponse.json({city:'',entries:[]},{headers:{'Cache-Control':'private, max-age=300'}});
   const entries=directory.filter(entry=>directoryCityMatches(entry.city,city)).slice(0,2500);
   return NextResponse.json({city,entries,total:entries.length},{headers:{'Cache-Control':'private, max-age=300, stale-while-revalidate=3600'}});
  }catch(error){
   return NextResponse.json({error:error instanceof Error?error.message:'No pudimos consultar el directorio cercano.'},{status:502});
  }
 }
 if(mode==='points'){
  const raw=request.nextUrl.searchParams.get('bounds')?.split(',').map(Number)||[];
  if(raw.length!==4||!raw.every(Number.isFinite))return NextResponse.json({error:'La zona de búsqueda no es válida.'},{status:400});
  try{
   const result=await findAtms(raw as Place['bounds']);
   return NextResponse.json(result,{headers:{'Cache-Control':'private, max-age=120'}});
  }catch{
   return NextResponse.json({points:[],error:'El servicio de ubicaciones no respondió. El mapa sigue disponible; puedes volver a intentar.'},{status:200});
  }
 }
 const query=request.nextUrl.searchParams.get('q')?.trim().slice(0,120)||'';
 if(!query)return NextResponse.json({error:'Escribe una ciudad o barrio de Colombia.'},{status:400});
 try{
  const place=await findPlace(query);
  return NextResponse.json({place},{headers:{'Cache-Control':'private, max-age=120'}});
 }catch(error){
  const message=error instanceof Error?error.message:'No pudimos buscar esa ciudad. Inténtalo de nuevo.';
  return NextResponse.json({error:message},{status:502});
 }
}
