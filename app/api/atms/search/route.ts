import {NextRequest,NextResponse} from 'next/server';
import atmDirectory from '../../../../data/atm-directory.json';
import {normalizeAtmText,SERVIBANCA_PARTICIPANTS} from '../../../../lib/atm-networks.mjs';

export const dynamic='force-dynamic';
export const maxDuration=30;

type Center={lat:number;lon:number};
type Place={center:Center;bounds:[number,number,number,number];label:string};
type OsmItem={type:string;id:number;lat?:number;lon?:number;center?:Center;tags?:Record<string,string>};
type PhotonFeature={geometry?:{coordinates?:[number,number]};bbox?:[number,number,number,number];properties?:{countrycode?:string;name?:string;street?:string;housenumber?:string;city?:string;district?:string;county?:string;state?:string;country?:string;type?:string;osm_value?:string}};
type DirectoryEntry={id:string;name:string;city:string;department:string;address:string;code:string;source:string;sourceAsOf:string;sourceUrl:string;bank?:string;lat?:number;lon?:number;coordinateSource?:string;coordinatePrecision?:string;coordinateLabel?:string};
const directory=atmDirectory as DirectoryEntry[];
const directoryCoordinateCount=directory.filter(item=>typeof item.lat==='number'&&typeof item.lon==='number').length;
const atmPointsCache=new Map<string,{expires:number;value:{points:ReturnType<typeof asPoints>;error:string}}>();
const atmPointsInFlight=new Map<string,Promise<{points:ReturnType<typeof asPoints>;error:string}>>();

function directoryCityMatches(recordCity:string,query:string){
 const city=normalizeAtmText(recordCity.replace(/\uFFFD/g,''));
 const wanted=normalizeAtmText(query.replace(/\uFFFD/g,'').split(',')[0].trim());
 return Boolean(wanted)&&((city===wanted)||(city.startsWith(`${wanted} `))||(wanted.startsWith(`${city} `)));
}

function asPoints(items:OsmItem[]){
 return items.map(item=>({id:`${item.type}/${item.id}`,lat:item.lat??item.center?.lat,lon:item.lon??item.center?.lon,tags:item.tags||{}})).filter(item=>typeof item.lat==='number'&&Number.isFinite(item.lat)&&typeof item.lon==='number'&&Number.isFinite(item.lon));
}

function directoryPoints(bounds:Place['bounds']){
 const [south,west,north,east]=bounds;
 return directory.filter(item=>typeof item.lat==='number'&&typeof item.lon==='number'&&item.lat>=south&&item.lat<=north&&item.lon>=west&&item.lon<=east).map(item=>{
  let network='';
  if(item.source==='Servibanca')network=`Servibanca ${SERVIBANCA_PARTICIPANTS.join(' ')}`;
  else if(item.source==='BBVA / Bancamía')network='BBVA Bancamía';
  else if(item.source==='Davivienda')network='Davivienda DAVIbank';
  const precision=item.coordinatePrecision==='address'?'coincidencia de dirección':item.coordinatePrecision==='poi'?'punto identificado por nombre':item.coordinatePrecision==='approximate'?'aproximada':'geocodificada';
  return {id:`directory/${item.id}`,lat:item.lat!,lon:item.lon!,tags:{name:item.name,operator:item.bank||item.source,network,'addr:street':item.address,'addr:city':item.city,'addr:state':item.department,source:item.coordinateSource||item.source,'location:precision':precision,'coordinate:label':item.coordinateLabel||'', 'directions:query':[item.name,item.address,item.city,item.department,'Colombia'].filter(Boolean).join(', ')}};
 });
}

function photonLabel(properties:NonNullable<PhotonFeature['properties']>){return [properties.name,properties.street,properties.city,properties.district,properties.state,properties.country].filter(Boolean).filter((value,index,array)=>array.indexOf(value)===index).join(', ')}

async function findPhotonPlace(query:string):Promise<Place>{
 const params=new URLSearchParams({q:`${query}, Colombia`,limit:'1'});
 const response=await fetch(`https://photon.komoot.io/api/?${params}`,{headers:{'Accept-Language':'en','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:3600}});
 if(!response.ok)throw new Error('El buscador gratuito de ciudades no respondió.');
 const data=await response.json() as {features?:PhotonFeature[]};
 const feature=(data.features||[]).find(item=>item.properties?.countrycode?.toUpperCase()==='CO'&&item.geometry?.coordinates?.length===2);
 if(!feature?.geometry?.coordinates||!feature.properties)throw new Error('No encontramos esa ciudad o municipio en Colombia.');
 const [lon,lat]=feature.geometry.coordinates;
 const [west,south,east,north]=feature.bbox||[lon-.1,lat-.1,lon+.1,lat+.1];
 return {center:{lat,lon},bounds:[south,west,north,east],label:photonLabel(feature.properties)||query};
}

async function findPlace(query:string):Promise<Place>{
 try{return await findNominatimPlace(query)}catch{return findPhotonPlace(query)}
}

async function findNominatimPlace(query:string):Promise<Place>{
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
 const radiusKm=Math.max(5,Math.min(18,Math.max(north-south,east-west)*75));
 const key=[centerLat,centerLon,radiusKm].map(value=>value.toFixed(3)).join(':');
 const cached=atmPointsCache.get(key);
 if(cached&&cached.expires>Date.now())return cached.value;
 const pending=atmPointsInFlight.get(key);
 if(pending)return pending;
 const lookup=(async()=>{
  const query=`[out:json][timeout:15];(nwr(around:${Math.round(radiusKm*1000)},${centerLat},${centerLon})["amenity"="atm"];nwr(around:${Math.round(radiusKm*1000)},${centerLat},${centerLon})["atm"="yes"];);out center tags 500;`;
  let lastError='Los servicios de ubicaciones no respondieron.';
  // Prefer community-supported regional/independent services for an interactive app.
  // The global FOSSGIS instance discourages powering end-user websites directly.
  for(const endpoint of ['https://overpass.osm.lat/api/interpreter','https://ovp.dresel.systems/api-sa/interpreter','https://overpass.private.coffee/api/interpreter']){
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
 if(mode==='suggest'){
  const query=request.nextUrl.searchParams.get('q')?.trim().slice(0,100)||'';
  if(query.length<2)return NextResponse.json({suggestions:[]},{headers:{'Cache-Control':'private, max-age=60'}});
  const normalizedQuery=normalizeAtmText(query.split(',')[0]);
  const localSuggestions=new Map<string,{query:string;label:string;lat?:number;lon?:number}>();
  for(const entry of directory){
   const city=entry.city.trim();if(!city||!normalizeAtmText(city).startsWith(normalizedQuery))continue;
   const labelParts=entry.coordinateLabel?.split(',').map(part=>part.trim()).filter(Boolean)||[];
   const inferredDepartment=entry.department||labelParts.slice(-2,-1)[0]||'';
   const place=[city,inferredDepartment].filter(Boolean).join(', ');const key=normalizeAtmText(place);
   if(!localSuggestions.has(key))localSuggestions.set(key,{query:place,label:place,lat:entry.lat,lon:entry.lon});
   if(localSuggestions.size>=6)break;
  }
  if(localSuggestions.size)return NextResponse.json({suggestions:[...localSuggestions.values()]},{headers:{'Cache-Control':'private, max-age=300, stale-while-revalidate=1800'}});
  try{
   const params=new URLSearchParams({q:`${query}, Colombia`,limit:'8',lang:'es'});
   const response=await fetch(`https://photon.komoot.io/api/?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(7000),next:{revalidate:300}});
   if(!response.ok)throw new Error('No se pudieron consultar sugerencias.');
   const data=await response.json() as {features?:PhotonFeature[]};
   const seen=new Set<string>();
   const suggestions=(data.features||[]).flatMap(feature=>{
    const properties=feature.properties;if(!properties||properties.countrycode?.toUpperCase()!=='CO'||!feature.geometry?.coordinates)return [];
    const name=properties.name||properties.city||properties.district||properties.county||'';
    if(!name)return [];
    const department=properties.state||'';const query=[name,department].filter(Boolean).join(', ');const key=normalizeAtmText(query);
    if(seen.has(key))return [];seen.add(key);
    return [{query,label:query,lat:feature.geometry.coordinates[1],lon:feature.geometry.coordinates[0]}];
   }).slice(0,6);
   return NextResponse.json({suggestions},{headers:{'Cache-Control':'private, max-age=300, stale-while-revalidate=1800'}});
  }catch{return NextResponse.json({suggestions:[]},{headers:{'Cache-Control':'private, max-age=60'}})}
 }
 if(mode==='reverse'){
  const lat=Number(request.nextUrl.searchParams.get('lat'));
  const lon=Number(request.nextUrl.searchParams.get('lon'));
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -5.5||lat>13.5||lon< -82||lon> -66.5)return NextResponse.json({error:'La ubicación recibida no está dentro de Colombia.'},{status:400});
  try{
   const params=new URLSearchParams({format:'jsonv2',lat:String(lat),lon:String(lon),zoom:'18',addressdetails:'1'});
   const response=await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:86400}});
   if(!response.ok)throw new Error('No pudimos identificar la ciudad de esta ubicación.');
   const result=await response.json() as {display_name?:string;address?:Record<string,string>};
   const address=result.address||{};
   const city=address.city||address.town||address.municipality||address.village||address.county||'';
   const department=address.state||'';
   if(!city)return NextResponse.json({error:'No encontramos una ciudad cercana para consultar el directorio.'},{status:404});
   const street=address.road||address.pedestrian||address.residential||address.footway||address.path||'';
   const houseNumber=address.house_number||'';
   const addressLine=[street,houseNumber?`# ${houseNumber}`:''].filter(Boolean).join(' ');
   const neighbourhood=address.neighbourhood||address.suburb||address.quarter||'';
   const formattedAddress=[addressLine,neighbourhood,city,department].filter((part,index,array)=>part&&array.indexOf(part)===index).join(', ');
   return NextResponse.json({city,department,address:formattedAddress,label:result.display_name||`${city}${department?`, ${department}`:''}`},{headers:{'Cache-Control':'private, max-age=86400'}});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:'No pudimos identificar la ciudad.'},{status:502})}
 }
 if(mode==='geocode'){
  const name=request.nextUrl.searchParams.get('name')?.trim().slice(0,120)||'';
  const address=request.nextUrl.searchParams.get('address')?.trim().slice(0,160)||'';
  const city=request.nextUrl.searchParams.get('city')?.trim().slice(0,80)||'';
  const department=request.nextUrl.searchParams.get('department')?.trim().slice(0,80)||'';
  if(!address||!city)return NextResponse.json({error:'Este registro no tiene una dirección suficiente para ubicarlo.'},{status:400});
  try{
   const q=[name,address,city,department,'Colombia'].filter(Boolean).join(', ');
   const params=new URLSearchParams({format:'jsonv2',countrycodes:'co',addressdetails:'1',limit:'1',q});
   const response=await fetch(`https://nominatim.openstreetmap.org/search?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:2592000}});
   if(!response.ok)throw new Error('El buscador de direcciones no respondió.');
   const found=(await response.json() as {lat:string;lon:string;display_name:string;type?:string;class?:string;address?:Record<string,string> }[])[0];
   const normalizedCity=normalizeAtmText(city);
   const resultText=normalizeAtmText(found?.display_name||'');
   const broadPlace=['city','county','state','administrative','municipality'].includes(found?.type||'');
   // A named ATM host (mall, supermarket, terminal) can be precisely geocoded
   // even when Nominatim does not return a road field. Reject only city/region
   // centroids; otherwise valid POIs were silently discarded and no pins appeared.
   if(found&&resultText.includes(normalizedCity)&&!broadPlace){
    return NextResponse.json({point:{lat:Number(found.lat),lon:Number(found.lon),label:found.display_name}},{headers:{'Cache-Control':'public, max-age=2592000, stale-while-revalidate=604800'}});
   }
   const photonParams=new URLSearchParams({q,limit:'1'});
   const photonResponse=await fetch(`https://photon.komoot.io/api/?${photonParams}`,{headers:{'Accept-Language':'en','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:2592000}});
   if(!photonResponse.ok)throw new Error('El buscador de direcciones no respondió.');
   const photonData=await photonResponse.json() as {features?:PhotonFeature[]};
   const candidates=photonData.features||[];
   const feature=candidates.find(item=>{
    const properties=item.properties;
    const coordinates=item.geometry?.coordinates;
    if(!properties||properties.countrycode?.toUpperCase()!=='CO'||!coordinates||coordinates.length!==2)return false;
    const featureText=normalizeAtmText(photonLabel(properties));
    const kind=normalizeAtmText(properties.type||properties.osm_value||'');
    const isBroad=/^(city|county|state|country|district|municipality|postcode|region|locality)$/.test(kind);
    return featureText.includes(normalizedCity)&&!isBroad;
   });
   if(!feature?.geometry?.coordinates||!feature.properties){
    return NextResponse.json({error:'No encontramos una coincidencia precisa para poner el pin. La dirección del directorio sigue disponible para abrirla en Google Maps.'},{headers:{'Cache-Control':'private, max-age=300'}});
   }
   const [lon,lat]=feature.geometry.coordinates;
   return NextResponse.json({point:{lat,lon,label:photonLabel(feature.properties)||q}},{headers:{'Cache-Control':'public, max-age=2592000, stale-while-revalidate=604800'}});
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
 if(mode==='points'){
  const raw=request.nextUrl.searchParams.get('bounds')?.split(',').map(Number)||[];
  if(raw.length!==4||!raw.every(Number.isFinite))return NextResponse.json({error:'La zona de búsqueda no es válida.'},{status:400});
  try{
   if(request.nextUrl.searchParams.get('source')==='osm'){
    const result=await findAtms(raw as Place['bounds']);
    return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
   }
   const localPoints=directoryPoints(raw as Place['bounds']);
   return NextResponse.json({points:localPoints,total:localPoints.length,directoryRecords:directory.length,directoryCoordinateCount,error:localPoints.length?'':'No hay coordenadas propias guardadas en este sector.'},{headers:{'Cache-Control':'private, no-store'}});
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
