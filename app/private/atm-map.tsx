"use client";

import {useRef,useState,type FormEvent} from 'react';
import {LocateFixed,MapPin,ExternalLink,Landmark,Search,LoaderCircle} from 'lucide-react';
import {AccountLogoIcon} from './bank-logo';
import {matchesAtmNetwork,normalizeAtmText,SERVIBANCA_PARTICIPANTS,RED_AVAL_BANKS,networkForAtmEntity} from '../../lib/atm-networks.mjs';
import {AtmInteractiveMap} from './atm-interactive-map';
import {verifiedAtms} from '../../lib/verified-atms';

type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
type Center={lat:number;lon:number};
type Place={center:Center;bounds:[number,number,number,number];label:string};
type DirectoryAtm={id:string;name:string;city:string;department:string;address:string;code:string;source:string;sourceAsOf:string;sourceUrl:string;bank?:string;lat?:number;lon?:number};
const banks=['Todos','Bancolombia','Nequi','dale!','Red Aval / ATH','Servibanca',...new Set([...SERVIBANCA_PARTICIPANTS,...RED_AVAL_BANKS,'BBVA','Banco W','Banco Mundo Mujer','Banco Santander','Citi','Nu','JFK Cooperativa Financiera'])];
const official=[['Bancolombia','https://www.bancolombia.com/puntos-de-atencion/buscar-en-mapa'],['DAVIbank / Davivienda','https://www.davibank.com/cajeros/lista-de-cajeros-automaticos'],['Banco de Bogotá','https://portalst.bancodebogota.com.co/s/minisitios/canales/index.html'],['BBVA','https://www.bbva.com.co/personas/servicios-digitales/cajeros.html'],['Banco de Occidente','https://www.bancodeoccidente.com.co/wps/wcm/connect/banco-de-occidente/85eb7bad-3810-4ec8-9477-8ff420e4e3fb/cajeros-banco-de-occidente.pdf?CVID=mAgxc7Z&MOD=AJPERES'],['Bancamía / red BBVA','https://www.bancamia.com.co/wp-content/uploads/2026/03/PLANTILLA-CAJEROS-BBVA.pdf'],['Western Union','https://www.westernunion.com/co/es/faq-agent-locations.html']];

export function AtmMap(){
 const [position,setPosition]=useState<Center|null>(null),[points,setPoints]=useState<Point[]>([]),[directory,setDirectory]=useState<DirectoryAtm[]>([]),[directoryNotice,setDirectoryNotice]=useState(''),[apifyEntries,setApifyEntries]=useState<DirectoryAtm[]>([]),[apifyStatus,setApifyStatus]=useState(''),[apifyLoading,setApifyLoading]=useState(false),[selected,setSelected]=useState<Point|null>(null),[filter,setFilter]=useState(''),[city,setCity]=useState(''),[loading,setLoading]=useState(false),[error,setError]=useState(''),[bank,setBank]=useState('Todos'),[origin,setOrigin]=useState(''),[mapError,setMapError]=useState(''),[geocodingId,setGeocodingId]=useState('');
 const lastAddressLookup=useRef(0);
 const apifyRequestId=useRef(0);
 const [directoryLimit,setDirectoryLimit]=useState(40);
 const fetchApifyFallback=async(place:string,entity:string)=>{
  const target=place.trim(),requestedBank=entity.trim();if(!target)return;
  const requestId=++apifyRequestId.current;
  setApifyLoading(true);setApifyStatus('Buscando en la fuente de respaldo…');
  try{
   const params=new URLSearchParams({mode:'apify',city:target,...(requestedBank?{bank:requestedBank}:{})});
   const response=await fetch(`/api/atms/search?${params}`,{signal:AbortSignal.timeout(26000)});
   const result=await response.json() as {entries?:DirectoryAtm[];points?:Point[];configured?:boolean;source?:string;error?:string};
   if(!response.ok)throw new Error(result.error||'No pudimos consultar la fuente de respaldo.');
   if(requestId!==apifyRequestId.current)return;
   const entries=result.entries||[];setApifyEntries(entries);
   setPoints(current=>[...current.filter(point=>!point.id.startsWith('apify/')),...(result.points||[])]);
   setApifyStatus(!result.configured?'El respaldo de Apify aún no está conectado. Configura el Actor y la credencial en el servidor.':result.error?`${result.error} El directorio local sigue disponible.`:entries.length?`${entries.length} resultado(s) de respaldo${result.source?` · ${result.source}`:''}. Revisa dirección y vigencia antes de ir.`:'La fuente de respaldo no encontró resultados para esta búsqueda.');
  }catch(problem){if(requestId===apifyRequestId.current){setApifyEntries([]);setPoints(current=>current.filter(point=>!point.id.startsWith('apify/')));setApifyStatus(problem instanceof Error?`${problem.message} El directorio local sigue disponible.`:'No pudimos consultar la fuente de respaldo.');}}
  finally{if(requestId===apifyRequestId.current)setApifyLoading(false)}
 };
 const loadCity=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();const query=city.trim();if(!query)return;
  apifyRequestId.current++;setApifyLoading(false);setLoading(true);setError('');setDirectoryNotice('');setSelected(null);setMapError('');setPoints([]);setDirectory([]);setApifyEntries([]);setApifyStatus('');setOrigin(query);setDirectoryLimit(40);
  let directoryCount=0;
  try{
   const directoryResponse=await fetch(`/api/atms/search?mode=directory&city=${encodeURIComponent(query)}`,{signal:AbortSignal.timeout(10000)});
   const directoryData=await directoryResponse.json() as {entries?:DirectoryAtm[];error?:string};
   let localEntries:DirectoryAtm[]=[];
   if(directoryResponse.ok){localEntries=directoryData.entries||[];setDirectory(localEntries);directoryCount=localEntries.length}
   const requestedEntity=bank!=='Todos'?bank:filter.trim();
   const hasLocalMatch=localEntries.some(entry=>{const networks=entry.source==='Servibanca'?`Servibanca ${SERVIBANCA_PARTICIPANTS.join(' ')}`:entry.source==='BBVA / Bancamía'?'BBVA Bancamía':'Davivienda DAVIbank';const text=`${entry.name} ${entry.city} ${entry.department} ${entry.address} ${entry.code} ${entry.source} ${networks}`;return matchesAtmNetwork(text,filter.trim())&&(!requestedEntity||matchesAtmNetwork(`${networks} ${text}`,requestedEntity))});
   const response=await fetch(`/api/atms/search?q=${encodeURIComponent(query)}`,{signal:AbortSignal.timeout(28000)});
   const data=await response.json() as {place?:Place;error?:string};
   if(!response.ok||!data.place)throw new Error(data.error||'No pudimos buscar esa ciudad. Inténtalo de nuevo.');
   const place=data.place;
   setPosition(place.center);setOrigin(place.label.split(',').slice(0,2).join(', '));
   const [south,west,north,east]=place.bounds;const area=(north-south)*(east-west);
   const safeBounds:Place['bounds']=area>1.5?[place.center.lat-.12,place.center.lon-.12,place.center.lat+.12,place.center.lon+.12]:place.bounds;
   const known=verifiedAtms.filter(point=>point.lat>=safeBounds[0]&&point.lat<=safeBounds[2]&&point.lon>=safeBounds[1]&&point.lon<=safeBounds[3]).map(point=>({id:`verified/${point.id}`,lat:point.lat,lon:point.lon,tags:{name:point.name,operator:point.operator,'addr:street':point.address,source:point.source}}));
   setPoints(known);
   if(!hasLocalMatch)void fetchApifyFallback(query,requestedEntity);
   void (async()=>{try{
    const pointsResponse=await fetch(`/api/atms/search?mode=points&bounds=${encodeURIComponent(safeBounds.join(','))}`,{signal:AbortSignal.timeout(28000)});
    const result=await pointsResponse.json() as {points?:Point[];error?:string};
    if(!pointsResponse.ok)throw new Error(result.error||'No pudimos consultar las ubicaciones.');
    const results=result.points||[];setPoints(current=>[...known,...results,...current.filter(point=>point.id.startsWith('apify/'))]);
    if(!results.length&&!known.length&&!directoryCount)setError(result.error||'No hay cajeros con coordenadas disponibles en esta zona.');
    }catch(problem){setPoints(current=>[...known,...current.filter(point=>point.id.startsWith('apify/'))]);if(!directoryCount)setError(problem instanceof Error?`El mapa de ${place.label.split(',').slice(0,2).join(', ')} está listo, pero no hay pines disponibles ahora. Puedes usar las direcciones del directorio o abrir Google Maps.`:'El mapa está listo, pero no pudimos cargar los pines.');}})();
  }catch(problem){setPosition(null);setPoints([]);setOrigin(query);setError(directoryCount?`No pudimos centrar el mapa ahora. Encontramos ${directoryCount} direcciones del directorio abajo; puedes abrir cualquiera en Google Maps.`:problem instanceof Error?problem.message:'No pudimos buscar esa ciudad. Revisa el nombre e inténtalo de nuevo.');}
  finally{setLoading(false)}
 };
 const loadNearbyDirectory=async(center:Center)=>{
  try{
   const params=new URLSearchParams({mode:'nearby',lat:String(center.lat),lon:String(center.lon)});
   const response=await fetch(`/api/atms/search?${params}`,{signal:AbortSignal.timeout(9000)});
   const data=await response.json() as {city?:string;entries?:DirectoryAtm[]};
   if(!response.ok||!data.entries?.length)return false;
   setDirectory(data.entries);setOrigin(data.city||'tu ubicación');
   setDirectoryNotice(`El catálogo del mapa no respondió. Encontramos ${data.entries.length} direcciones de cajeros en ${data.city}; toca «Ver en el mapa» en una dirección para colocar su pin.`);
   return true;
  }catch{return false}
 };
 const locate=()=>{
  apifyRequestId.current++;setApifyLoading(false);setApifyEntries([]);setApifyStatus('');
  if(!navigator.geolocation){setError('Este navegador no permite consultar tu ubicación. También puedes buscar una ciudad arriba.');return}
  setLoading(true);setError('');setDirectoryNotice('');setDirectory([]);setSelected(null);setMapError('');
  navigator.geolocation.getCurrentPosition(async({coords})=>{
   const center={lat:coords.latitude,lon:coords.longitude};setPosition(center);setOrigin('tu ubicación');
   const manual:Point[]=verifiedAtms.filter(p=>Math.hypot((p.lat-center.lat)*111,(p.lon-center.lon)*111*Math.cos(center.lat*Math.PI/180))<=5).map(p=>({id:`verified/${p.id}`,lat:p.lat,lon:p.lon,tags:{name:p.name,operator:p.operator,'addr:street':p.address,source:p.source}}));
   try{
    const bounds=[center.lat-.06,center.lon-.06,center.lat+.06,center.lon+.06];
    const response=await fetch(`/api/atms/search?mode=points&bounds=${encodeURIComponent(bounds.join(','))}`,{signal:AbortSignal.timeout(28000)});
    const data=await response.json() as {points?:Point[];error?:string};
    if(!response.ok)throw new Error(data.error||'No pudimos consultar los cajeros cercanos.');
    setPoints([...manual,...(data.points||[])]);
    if(!(data.points||[]).length&&!manual.length){const found=await loadNearbyDirectory(center);if(!found)setError(data.error||'No hay cajeros registrados cerca de esta ubicación.');}
   }catch(problem){
    setPoints(manual);
    if(!manual.length&&await loadNearbyDirectory(center))setError('');
    else setError(problem instanceof Error?problem.message:'No pudimos consultar los cajeros cercanos; puedes reintentar o buscar una ciudad.');
   }
   finally{setLoading(false)}
  },()=>{setLoading(false);setError('No pudimos acceder a tu ubicación. Puedes buscar una ciudad sin activar el GPS.');},{enableHighAccuracy:false,timeout:15000,maximumAge:120000});
 };
 const distance=(point:Point)=>{if(!position)return 0;const rad=Math.PI/180;const a=Math.sin((point.lat-position.lat)*rad/2)**2+Math.cos(position.lat*rad)*Math.cos(point.lat*rad)*Math.sin((point.lon-position.lon)*rad/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(a)))};
 const query=filter.trim().replace(/!$/,'');const selectedBank=bank.replace(/!$/,'');
 const shown=points.filter(point=>{const text=Object.values(point.tags).join(' ');return matchesAtmNetwork(text,query)&&(bank==='Todos'||matchesAtmNetwork(text,selectedBank))}).sort((a,b)=>distance(a)-distance(b));
 const directoryNetworkText=(entry:DirectoryAtm)=>entry.bank|| (entry.source==='Servibanca'?`Servibanca ${SERVIBANCA_PARTICIPANTS.join(' ')}`:entry.source==='BBVA / Bancamía'?'BBVA Bancamía':'Davivienda DAVIbank');
 const shownDirectory=[...directory,...apifyEntries].filter(entry=>{
  const network=directoryNetworkText(entry);
  const text=`${entry.name} ${entry.city} ${entry.department} ${entry.address} ${entry.code} ${entry.source} ${network}`;
  return matchesAtmNetwork(text,query)&&(bank==='Todos'||matchesAtmNetwork(network,selectedBank));
 });
 const openDirectoryEntry=async(entry:DirectoryAtm)=>{
  setGeocodingId(entry.id);setError('');
  try{
   const delay=Math.max(0,1100-(Date.now()-lastAddressLookup.current));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));lastAddressLookup.current=Date.now();
   let point:Center&{label?:string};
   if(typeof entry.lat==='number'&&typeof entry.lon==='number')point={lat:entry.lat,lon:entry.lon};
   else{
    const params=new URLSearchParams({mode:'geocode',address:entry.address,city:entry.city,department:entry.department});
    const response=await fetch(`/api/atms/search?${params}`,{signal:AbortSignal.timeout(11000)});
    const data=await response.json() as {point?:Center&{label?:string};error?:string};
    if(!response.ok||!data.point)throw new Error(data.error||'No se pudo ubicar con precisión esta dirección.');
    point=data.point;
   }
   const recordPoint:Point={id:`directory/${entry.id}`,lat:point.lat,lon:point.lon,tags:{name:entry.name,operator:entry.bank||entry.source,'addr:street':entry.address,'addr:city':entry.city,'addr:state':entry.department,source:entry.source,'location:precision':entry.lat!==undefined?'proporcionada por la fuente':'aproximada','directions:query':[entry.name,entry.address,entry.city,entry.department,'Colombia'].filter(Boolean).join(', ')}};
   setPoints(previous=>[...previous.filter(item=>item.id!==recordPoint.id),recordPoint]);setPosition({lat:point.lat,lon:point.lon});setOrigin(`${entry.city}${entry.department?`, ${entry.department}`:''}`);setSelected(recordPoint);
  }catch(problem){setError(problem instanceof Error?problem.message:'No pudimos ubicar esa dirección. El enlace para abrirla en Google Maps sigue disponible.');}
  finally{setGeocodingId('')}
 };
 const mapSearchTerm=filter.trim()|| (bank==='Todos'?'cajeros automáticos':bank);
 const externalSearchUrl=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mapSearchTerm} ${origin||city} Colombia`)}`;

 return <section className="fin-atms">
  <div className="fin-panel">
   <span className="fin-eyebrow">EXPLORA PUNTOS EN COLOMBIA</span><h2>Cajeros en el mapa</h2>
   <p>Busca una ciudad o barrio sin compartir la ubicación de tu teléfono. También puedes usar tu ubicación cuando quieras.</p>
   <form className="fin-atm-city-search" onSubmit={loadCity}>
    <label className="fin-atm-search">Ciudad o barrio<input className="fin-atm-filter" value={city} onChange={event=>setCity(event.target.value)} placeholder="Ej. Medellín o Barranquilla" autoComplete="off"/></label>
    <button className="fin-primary fin-atm-locate" type="submit" disabled={loading||!city.trim()}>{loading?<LoaderCircle size={18} className="fin-spin"/>:<Search size={18}/>}Buscar en el mapa</button>
   </form>
   <label className="fin-atm-search">Filtrar por banco o red<input className="fin-atm-filter" value={filter} onChange={event=>setFilter(event.target.value)} placeholder="Ej. Bancolombia, Servibanca o Lulo"/></label>
   <div className="fin-atm-bank-list" aria-label="Filtrar por entidad">{banks.map(item=><button type="button" key={item} aria-pressed={bank===item} onClick={()=>{setBank(item);setSelected(null);if(position&&item!=='Todos'&&!directory.some(entry=>matchesAtmNetwork(`${directoryNetworkText(entry)} ${entry.name} ${entry.address}`,item)))void fetchApifyFallback(origin||city,item)}}>{item!=='Todos'&&item!=='Red Aval / ATH'&&<AccountLogoIcon name={item} className="fin-atm-bank-icon" fallback={<Landmark size={17}/>}/>}<span>{item}</span></button>)}</div>
   <button className="fin-secondary fin-atm-locate" type="button" onClick={locate} disabled={loading}><LocateFixed size={18}/>{loading?'Buscando…':'Usar mi ubicación'}</button>
   <p className="fin-atm-note">El mapa conserva su estilo propio. FINANZA consulta primero los directorios disponibles y, cuando no hay coincidencias para el banco o la ciudad, intenta usar el respaldo conectado en el servidor. También puedes abrir una dirección en Google Maps, sin API de pago.</p>
   {(apifyLoading||apifyStatus)&&<div className="fin-atm-apify-status" role="status">{apifyLoading&&<LoaderCircle size={16} className="fin-spin"/>}<span>{apifyStatus}</span></div>}
   {directoryNotice&&<div className="fin-atm-apify-status" role="status"><MapPin size={16}/><span>{directoryNotice}</span></div>}
   {error&&<div className="fin-atm-error" role="alert"><p>{error}</p>{!position&&city.trim()&&<a target="_blank" rel="noopener noreferrer" href={externalSearchUrl}>Buscar esta zona en Google Maps <ExternalLink size={16}/></a>}</div>}
   {position&&<div className="fin-atm-map-stage"><AtmInteractiveMap position={position} points={shown} onSelect={setSelected} onMapError={setMapError}/>
    {mapError&&<div className="fin-atm-map-error" role="alert"><strong>El mapa no pudo cargar las calles.</strong><span>Puedes abrir esta zona en Google Maps mientras lo volvemos a intentar.</span><a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/cajeros+autom%C3%A1ticos+${encodeURIComponent(origin||`${position.lat},${position.lon}`)}/@${position.lat},${position.lon},14z`}>Abrir zona en Google Maps <ExternalLink size={16}/></a></div>}
    {selected&&<div className="fin-atm-selected" role="dialog" aria-label="Detalle del cajero"><button type="button" className="fin-atm-selected-close" aria-label="Cerrar detalle" onClick={()=>setSelected(null)}>×</button><h3>{selected.tags.name||selected.tags.operator||selected.tags.brand||'Cajero automático'}</h3><p>{[selected.tags['addr:street'],selected.tags['addr:housenumber']].filter(Boolean).join(' ')||'Dirección no registrada en el mapa'} · {distance(selected).toFixed(1)} km {origin?`desde ${origin}`:''}</p><p>Entidad: {selected.tags.operator||selected.tags.brand||'No informada'}</p>{selected.tags['location:precision']==='aproximada'?<p>Pin aproximado a partir de la dirección del directorio. Confirma el punto en Google Maps antes de desplazarte.</p>:<p>Horario: {selected.tags.opening_hours||'No informado'} · Accesibilidad: {selected.tags.wheelchair==='yes'?'Indicada como accesible':selected.tags.wheelchair==='no'?'Indicada como no accesible':'Sin información'}</p>}<a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selected.tags['directions:query']||`${selected.lat},${selected.lon}`)}`}>Cómo llegar con Google Maps <ExternalLink size={16}/></a></div>}
   </div>}
   <p className="fin-atm-note">Mapa y datos: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">colaboradores de OpenStreetMap</a>. La cobertura y las direcciones dependen de los datos disponibles.</p>
  </div>
  {(directory.length>0||apifyEntries.length>0)&&<div className="fin-panel"><div className="fin-atm-results-heading"><h3>Ubicaciones encontradas</h3><span>{shownDirectory.length} cajeros</span></div><p>Resultados de los listados locales y, si fue necesario, del respaldo externo. Comprueba la vigencia de la dirección antes de desplazarte.</p><div className="fin-atm-directory-list">{shownDirectory.slice(0,directoryLimit).map(entry=>{const destination=[entry.name,entry.address,entry.city,entry.department,'Colombia'].filter(Boolean).join(', ');const mapsUrl=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;return <article className="fin-atm-directory-item" key={entry.id}><div className="fin-atm-directory-copy"><strong>{entry.name}</strong><small>{entry.address||'Dirección no proporcionada'} · {entry.city}{entry.department?`, ${entry.department}`:''}</small><small>{entry.source}{entry.sourceUrl&&<> · <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">Ver fuente <ExternalLink size={13}/></a></>}</small></div><div className="fin-atm-directory-actions"><button type="button" className="fin-secondary" disabled={geocodingId===entry.id||!entry.address&&!(typeof entry.lat==='number'&&typeof entry.lon==='number')} onClick={()=>void openDirectoryEntry(entry)}>{geocodingId===entry.id?<LoaderCircle size={16} className="fin-spin"/>:<MapPin size={16}/>}Ver en el mapa</button><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Cómo llegar <ExternalLink size={15}/></a></div></article>})}</div>{shownDirectory.length>directoryLimit&&<button className="fin-secondary fin-atm-more" type="button" onClick={()=>setDirectoryLimit(value=>value+40)}>Ver más ubicaciones ({shownDirectory.length-directoryLimit} restantes)</button>}<p className="fin-atm-note">Los pines se dibujan solo cuando la fuente entrega coordenadas o la dirección puede geocodificarse con precisión suficiente. Los listados locales conservan sus fechas de corte.</p></div>}
  {position&&<div className="fin-panel"><div className="fin-atm-results-heading"><h3>Cajeros con pin en el mapa</h3><span>{shown.length} puntos</span></div><p>{origin?`Resultados con coordenadas en ${origin}.`:'Resultados con coordenadas cerca de tu ubicación.'}</p>{networkForAtmEntity(bank)&&!['Lulo Bank','Nequi','dale!'].includes(bank)&&<p>{bank} tiene relación publicada con la red {networkForAtmEntity(bank)}. La compatibilidad y las tarifas dependen de cada cajero y tarjeta.</p>}<div className="fin-atm-results">{shown.map(point=><button key={point.id} onClick={()=>setSelected(point)} aria-pressed={selected?.id===point.id}><MapPin size={20}/><span><strong>{point.tags.name||point.tags.operator||point.tags.brand||'Cajero automático'}</strong><small>{[point.tags['addr:street'],point.tags['addr:housenumber']].filter(Boolean).join(' ')||'Dirección no registrada'} · {distance(point).toFixed(1)} km · {point.tags['location:precision']==='aproximada'?'Ubicación aproximada desde el directorio':`Fuente: ${point.tags.source||'OpenStreetMap'}`}</small></span></button>)}{!loading&&!shown.length&&<div className="fin-atm-empty"><p>El mapa está centrado. Las direcciones del directorio aparecen arriba; sus fuentes no publican coordenadas para dibujar todos esos pines.</p><a href={externalSearchUrl} target="_blank" rel="noopener noreferrer">Buscar cajeros en Google Maps <ExternalLink size={16}/></a></div>}</div></div>}
  <div className="fin-panel" hidden><h3>Fuentes de referencia</h3><p>Verifica direcciones, horarios y servicios directamente con cada entidad.</p><div className="fin-atm-official">{official.map(([name,link])=><a key={name} href={link} target="_blank" rel="noopener noreferrer">{name}<ExternalLink size={16}/></a>)}</div></div>
 </section>;
}
