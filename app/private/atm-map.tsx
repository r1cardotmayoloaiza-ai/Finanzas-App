"use client";

import {useState,type FormEvent} from 'react';
import {LocateFixed,MapPin,ExternalLink,Landmark,Search,LoaderCircle} from 'lucide-react';
import {AccountLogoIcon} from './bank-logo';
import {matchesAtmNetwork,normalizeAtmText,SERVIBANCA_PARTICIPANTS,RED_AVAL_BANKS,networkForAtmEntity} from '../../lib/atm-networks.mjs';
import {AtmInteractiveMap} from './atm-interactive-map';
import {verifiedAtms} from '../../lib/verified-atms';

type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
type Center={lat:number;lon:number};
type Place={center:Center;bounds:[number,number,number,number];label:string};
type OsmItem={type:string;id:number;lat?:number;lon?:number;center?:Center;tags?:Record<string,string>};
const banks=['Todos','Bancolombia','Nequi','dale!','Red Aval / ATH','Servibanca',...new Set([...SERVIBANCA_PARTICIPANTS,...RED_AVAL_BANKS,'BBVA','Banco W','Banco Mundo Mujer','Banco Santander','Citi','Nu','JFK Cooperativa Financiera'])];
const official=[['Bancolombia','https://www.bancolombia.com/puntos-de-atencion/buscar-en-mapa'],['DAVIbank / Davivienda','https://www.davibank.com/cajeros/lista-de-cajeros-automaticos'],['Banco de Bogotá','https://portalst.bancodebogota.com.co/s/minisitios/canales/index.html'],['BBVA','https://www.bbva.com.co/personas/servicios-digitales/cajeros.html'],['Banco de Occidente','https://www.bancodeoccidente.com.co/wps/wcm/connect/banco-de-occidente/85eb7bad-3810-4ec8-9477-8ff420e4e3fb/cajeros-banco-de-occidente.pdf?CVID=mAgxc7Z&MOD=AJPERES'],['Bancamía / red BBVA','https://www.bancamia.com.co/wp-content/uploads/2026/03/PLANTILLA-CAJEROS-BBVA.pdf'],['Western Union','https://www.westernunion.com/co/es/faq-agent-locations.html']];

function asPoints(items:OsmItem[]):Point[]{
 return items.map(item=>({id:`${item.type}/${item.id}`,lat:item.lat??item.center?.lat,lon:item.lon??item.center?.lon,tags:item.tags||{}})).filter((item):item is Point=>typeof item.lat==='number'&&Number.isFinite(item.lat)&&typeof item.lon==='number'&&Number.isFinite(item.lon));
}

async function lookupPlace(query:string):Promise<Place>{
 const key=`fin-atm-place:${normalizeAtmText(query)}`;
 try{const cached=localStorage.getItem(key);if(cached){const value=JSON.parse(cached) as {saved:number;place:Place};if(Date.now()-value.saved<30*24*60*60*1000)return value.place}}catch{}
 const params=new URLSearchParams({format:'jsonv2',countrycodes:'co',addressdetails:'1',limit:'1',q:`${query}, Colombia`});
 const response=await fetch(`https://nominatim.openstreetmap.org/search?${params}`,{headers:{'Accept-Language':'es'},signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('No pudimos encontrar esa ciudad.');
 const results=await response.json() as {lat:string;lon:string;display_name:string;boundingbox?:string[]}[];
 const found=results[0];
 if(!found)throw new Error('No encontramos esa ciudad en Colombia. Revisa el nombre e inténtalo otra vez.');
 const bounds=found.boundingbox?.map(Number);
 const place:Place={center:{lat:Number(found.lat),lon:Number(found.lon)},bounds:bounds?.length===4&&bounds.every(Number.isFinite)?[bounds[0],bounds[2],bounds[1],bounds[3]]:[Number(found.lat)-.1,Number(found.lon)-.1,Number(found.lat)+.1,Number(found.lon)+.1],label:found.display_name};
 try{localStorage.setItem(key,JSON.stringify({saved:Date.now(),place}))}catch{}
 return place;
}

async function lookupAtms(bounds:Place['bounds']):Promise<Point[]>{
 const [south,west,north,east]=bounds;
 const box=`${south},${west},${north},${east}`;
 const cacheKey=`fin-atm-points:${box}`;
 try{const cached=localStorage.getItem(cacheKey);if(cached){const value=JSON.parse(cached) as {saved:number;points:Point[]};if(Date.now()-value.saved<6*60*60*1000)return value.points}}catch{}
 const query=`[out:json][timeout:30][bbox:${box}];(nwr["amenity"="atm"];nwr["amenity"="bank"]["atm"="yes"];);out center tags 500;`;
 let lastError:unknown;
 for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.nchc.org.tw/api/interpreter']){
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(35000)});
   if(!response.ok)continue;
   const data=await response.json() as {elements?:OsmItem[]};
   const points=asPoints(data.elements||[]);
   try{localStorage.setItem(cacheKey,JSON.stringify({saved:Date.now(),points}))}catch{}
   return points;
  }catch(error){lastError=error}
 }
 throw lastError instanceof Error?lastError:new Error('El servicio de cajeros no respondió. Inténtalo de nuevo en un momento.');
}

export function AtmMap(){
 const [position,setPosition]=useState<Center|null>(null),[points,setPoints]=useState<Point[]>([]),[selected,setSelected]=useState<Point|null>(null),[filter,setFilter]=useState(''),[city,setCity]=useState(''),[loading,setLoading]=useState(false),[error,setError]=useState(''),[bank,setBank]=useState('Todos'),[origin,setOrigin]=useState(''),[mapError,setMapError]=useState('');
 const loadCity=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();const query=city.trim();if(!query)return;
  setLoading(true);setError('');setSelected(null);setMapError('');setPoints([]);
  try{
   const place=await lookupPlace(query);setPosition(place.center);setOrigin(place.label.split(',').slice(0,2).join(', '));
   const [south,west,north,east]=place.bounds;const area=(north-south)*(east-west);
   const safeBounds:Place['bounds']=area>1.5?[place.center.lat-.12,place.center.lon-.12,place.center.lat+.12,place.center.lon+.12]:place.bounds;
   const results=await lookupAtms(safeBounds);
   const known=verifiedAtms.filter(point=>point.lat>=safeBounds[0]&&point.lat<=safeBounds[2]&&point.lon>=safeBounds[1]&&point.lon<=safeBounds[3]).map(point=>({id:`verified/${point.id}`,lat:point.lat,lon:point.lon,tags:{name:point.name,operator:point.operator,'addr:street':point.address,source:point.source}}));
   setPoints([...known,...results]);
   if(!results.length&&!known.length)setError('No encontramos cajeros etiquetados en los datos disponibles para esta zona. Prueba con otro barrio o una ciudad cercana.');
  }catch(problem){setPosition(null);setPoints([]);setError(problem instanceof Error?problem.message:'No pudimos consultar esta ciudad. Inténtalo de nuevo.');}
  finally{setLoading(false)}
 };
 const locate=()=>{
  if(!navigator.geolocation){setError('Este navegador no permite consultar tu ubicación. También puedes buscar una ciudad arriba.');return}
  setLoading(true);setError('');setSelected(null);setMapError('');
  navigator.geolocation.getCurrentPosition(async({coords})=>{
   const center={lat:coords.latitude,lon:coords.longitude};setPosition(center);setOrigin('tu ubicación');
   const manual:Point[]=verifiedAtms.filter(p=>Math.hypot((p.lat-center.lat)*111,(p.lon-center.lon)*111*Math.cos(center.lat*Math.PI/180))<=5).map(p=>({id:`verified/${p.id}`,lat:p.lat,lon:p.lon,tags:{name:p.name,operator:p.operator,'addr:street':p.address,source:p.source}}));
   try{setPoints([...manual,...await lookupAtms([center.lat-.06,center.lon-.06,center.lat+.06,center.lon+.06])])}catch{setPoints(manual);setError('No pudimos consultar los cajeros cercanos; puedes reintentar o buscar otra ciudad.');}
   finally{setLoading(false)}
  },()=>{setLoading(false);setError('No pudimos acceder a tu ubicación. Puedes buscar una ciudad sin activar el GPS.');},{enableHighAccuracy:false,timeout:15000,maximumAge:120000});
 };
 const distance=(point:Point)=>{if(!position)return 0;const rad=Math.PI/180;const a=Math.sin((point.lat-position.lat)*rad/2)**2+Math.cos(position.lat*rad)*Math.cos(point.lat*rad)*Math.sin((point.lon-position.lon)*rad/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(a)))};
 const query=filter.trim().replace(/!$/,'');const selectedBank=bank.replace(/!$/,'');
 const shown=points.filter(point=>{const text=Object.values(point.tags).join(' ');return matchesAtmNetwork(text,query)&&(bank==='Todos'||matchesAtmNetwork(text,selectedBank))}).sort((a,b)=>distance(a)-distance(b));

 return <section className="fin-atms">
  <div className="fin-panel">
   <span className="fin-eyebrow">EXPLORA PUNTOS EN COLOMBIA</span><h2>Cajeros en el mapa</h2>
   <p>Busca una ciudad o barrio sin compartir la ubicación de tu teléfono. También puedes usar tu ubicación cuando quieras.</p>
   <form className="fin-atm-city-search" onSubmit={loadCity}>
    <label className="fin-atm-search">Ciudad o barrio<input className="fin-atm-filter" value={city} onChange={event=>setCity(event.target.value)} placeholder="Ej. Medellín o Barranquilla" autoComplete="off"/></label>
    <button className="fin-primary fin-atm-locate" type="submit" disabled={loading||!city.trim()}>{loading?<LoaderCircle size={18} className="fin-spin"/>:<Search size={18}/>}Buscar en el mapa</button>
   </form>
   <label className="fin-atm-search">Filtrar por banco o red<input className="fin-atm-filter" value={filter} onChange={event=>setFilter(event.target.value)} placeholder="Ej. Bancolombia, Servibanca o Lulo"/></label>
   <div className="fin-atm-bank-list" aria-label="Filtrar por entidad">{banks.map(item=><button type="button" key={item} aria-pressed={bank===item} onClick={()=>{setBank(item);setSelected(null)}}>{item!=='Todos'&&item!=='Red Aval / ATH'&&<AccountLogoIcon name={item} className="fin-atm-bank-icon" fallback={<Landmark size={17}/>}/>}<span>{item}</span></button>)}</div>
   <button className="fin-secondary fin-atm-locate" type="button" onClick={locate} disabled={loading}><LocateFixed size={18}/>{loading?'Buscando…':'Usar mi ubicación'}</button>
   <p className="fin-atm-note">La búsqueda por ciudad consulta OpenStreetMap y Overpass. El GPS solo se usa si eliges el botón de ubicación. Los filtros relacionan bancos con redes compartidas cuando hay una relación publicada; no confirman tarifas ni disponibilidad de cada tarjeta.</p>
   {error&&<p className="fin-atm-error" role="alert">{error}</p>}
   {position&&<div className="fin-atm-map-stage"><AtmInteractiveMap position={position} points={shown} onSelect={setSelected} onMapError={setMapError}/>
    {mapError&&<div className="fin-atm-map-error" role="alert"><strong>El mapa no pudo cargar las calles.</strong><span>Puedes abrir esta zona en Google Maps mientras lo volvemos a intentar.</span><a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/cajeros+autom%C3%A1ticos+${encodeURIComponent(origin||`${position.lat},${position.lon}`)}/@${position.lat},${position.lon},14z`}>Abrir zona en Google Maps <ExternalLink size={16}/></a></div>}
    {selected&&<div className="fin-atm-selected" role="dialog" aria-label="Detalle del cajero"><button type="button" className="fin-atm-selected-close" aria-label="Cerrar detalle" onClick={()=>setSelected(null)}>×</button><h3>{selected.tags.name||selected.tags.operator||selected.tags.brand||'Cajero automático'}</h3><p>{[selected.tags['addr:street'],selected.tags['addr:housenumber']].filter(Boolean).join(' ')||'Dirección no registrada en el mapa'} · {distance(selected).toFixed(1)} km {origin?`desde ${origin}`:''}</p><p>Entidad: {selected.tags.operator||selected.tags.brand||'No informada'}</p><p>Horario: {selected.tags.opening_hours||'No informado'} · Accesibilidad: {selected.tags.wheelchair==='yes'?'Indicada como accesible':selected.tags.wheelchair==='no'?'Indicada como no accesible':'Sin información'}</p><a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat}%2C${selected.lon}`}>Cómo llegar con Google Maps <ExternalLink size={16}/></a></div>}
   </div>}
   <p className="fin-atm-note">Mapa y datos: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">colaboradores de OpenStreetMap</a>. La cobertura y las direcciones dependen de los datos disponibles.</p>
  </div>
  {position&&<div className="fin-panel"><div className="fin-atm-results-heading"><h3>Cajeros encontrados</h3><span>{shown.length} puntos</span></div><p>{origin?`Resultados en ${origin}.`:'Puntos cercanos a tu ubicación.'}</p>{(bank==='Lulo Bank'||['lulo','lulo bank'].includes(normalizeAtmText(filter.trim())))&&<p>Lulo Bank participa en Servibanca. Se muestran los cajeros etiquetados como Servibanca disponibles en el mapa; el directorio oficial permite confirmar cuáles están activos. Confirma las condiciones del retiro en Lulo antes de ir.</p>}{networkForAtmEntity(bank)&&!['Lulo Bank','Nequi','dale!'].includes(bank)&&<p>{bank} tiene relación publicada con la red {networkForAtmEntity(bank)}. El mapa solo muestra cajeros con datos de ubicación disponibles y no confirma costos ni aceptación de cada tarjeta.</p>}{(bank==='Nequi'||normalizeAtmText(filter.trim())==='nequi')&&<p>Nequi informa retiros en cajeros Bancolombia. Los corresponsales son puntos distintos y no se muestran como cajeros.</p>}{(bank==='dale!'||normalizeAtmText(filter.trim())==='dale')&&<p>Se muestran puntos asociados a Red Aval / ATH cuando los datos del mapa los identifican. Confirma las condiciones antes de retirar.</p>}<div className="fin-atm-results">{shown.map(point=><button key={point.id} onClick={()=>setSelected(point)} aria-pressed={selected?.id===point.id}><MapPin size={20}/><span><strong>{point.tags.name||point.tags.operator||point.tags.brand||'Cajero automático'}</strong><small>{[point.tags['addr:street'],point.tags['addr:housenumber']].filter(Boolean).join(' ')||'Dirección no registrada'} · {distance(point).toFixed(1)} km · {origin?`desde ${origin}`:'de distancia'} · Tarjetas: {point.tags['payment:visa']==='yes'?'Visa ':''}{point.tags['payment:mastercard']==='yes'?'Mastercard':''}{point.tags['payment:visa']!=='yes'&&point.tags['payment:mastercard']!=='yes'?'Sin información':''}</small></span></button>)}{!loading&&!shown.length&&<p>No hay puntos que coincidan con los filtros en esta zona.</p>}</div></div>}
  <div className="fin-panel" hidden><h3>Fuentes de referencia</h3><p>Verifica direcciones, horarios y servicios directamente con cada entidad.</p><div className="fin-atm-official">{official.map(([name,link])=><a key={name} href={link} target="_blank" rel="noopener noreferrer">{name}<ExternalLink size={16}/></a>)}</div></div>
 </section>;
}
