"use client";

import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import Image from 'next/image';
import {LocateFixed,MapPin,ExternalLink,Landmark,Search,LoaderCircle,ChevronDown,ChevronUp} from 'lucide-react';
import {AccountLogoIcon,detectBankBrand} from './bank-logo';
import {matchesAtmNetwork,normalizeAtmText,SERVIBANCA_PARTICIPANTS,RED_AVAL_BANKS,networkForAtmEntity} from '../../lib/atm-networks.mjs';
import {AtmInteractiveMap} from './atm-interactive-map';
import {verifiedAtms} from '../../lib/verified-atms';

type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
type Center={lat:number;lon:number};
type Place={center:Center;bounds:[number,number,number,number];label:string};
type CitySuggestion={query:string;label:string;lat?:number;lon?:number};
type DirectoryAtm={id:string;name:string;city:string;department:string;address:string;code:string;source:string;sourceAsOf:string;sourceUrl:string;bank?:string;lat?:number;lon?:number;coordinateSource?:string;coordinatePrecision?:string;coordinateLabel?:string};
const banks=['Todos','Bancolombia','Nequi','dale!','Red Aval / ATH','Servibanca',...new Set([...SERVIBANCA_PARTICIPANTS,...RED_AVAL_BANKS,'BBVA','Banco W','Banco Mundo Mujer','Banco Santander','Citi','Nu','JFK Cooperativa Financiera'])];
const cityPresets=['Manizales','Bogotá','Medellín','Cali','Barranquilla','Cartagena','Pereira','Bucaramanga'];
const DEFAULT_CENTER:Center={lat:4.5709,lon:-74.2973};
const official=[['Bancolombia','https://www.bancolombia.com/puntos-de-atencion/buscar-en-mapa'],['DAVIbank / Davivienda','https://www.davibank.com/cajeros/lista-de-cajeros-automaticos'],['Banco de Bogotá','https://portalst.bancodebogota.com.co/s/minisitios/canales/index.html'],['BBVA','https://www.bbva.com.co/personas/servicios-digitales/cajeros.html'],['Banco de Occidente','https://www.bancodeoccidente.com.co/wps/wcm/connect/banco-de-occidente/85eb7bad-3810-4ec8-9477-8ff420e4e3fb/cajeros-banco-de-occidente.pdf?CVID=mAgxc7Z&MOD=AJPERES'],['Bancamía / red BBVA','https://www.bancamia.com.co/wp-content/uploads/2026/03/PLANTILLA-CAJEROS-BBVA.pdf'],['Western Union','https://www.westernunion.com/co/es/faq-agent-locations.html']];

type AtmNetworkInfo={name:string;participants:string[];url:string};
function networkInfoForPoint(point:Point):AtmNetworkInfo|null{
 const entity=point.tags.operator||point.tags.brand||'';
 const network=point.tags.network||'';
 const source=point.tags.source||'';
 const identity=normalizeAtmText(`${entity} ${network} ${source}`);
 const knownNetwork=networkForAtmEntity(entity);
 if(identity.includes('servibanca')||knownNetwork==='Servibanca')return{name:'Red Servibanca',participants:SERVIBANCA_PARTICIPANTS,url:'https://www.servibanca.com.co/entidades-participantes/quienes-son'};
 if(identity.includes('red aval')||identity.includes('ath')||knownNetwork==='Red Aval / ATH')return{name:'Red Aval / ATH',participants:RED_AVAL_BANKS,url:'https://www.grupoaval.com/BuscadordePuntosAval/'};
 if(identity.includes('bancolombia'))return{name:'Red Bancolombia',participants:['Bancolombia','Nequi'],url:'https://www.nequi.com.co/personas/usa-tu-plata/canales-nequi'};
 if(identity.includes('bbva')||identity.includes('bancamia'))return{name:'Red BBVA / Bancamía',participants:['BBVA','Bancamía'],url:'https://www.bbva.com.co/personas/servicios-digitales/cajeros.html'};
 return null;
}

function NetworkEntityChip({name}:{name:string}){
 const brand=detectBankBrand(name);
 return <span className="fin-atm-network-entity"><span className="fin-atm-network-logo">{brand?<Image src={`/bank-logos/${brand}.png`} alt="" width={24} height={24} sizes="24px"/>:<Landmark size={15}/>}</span><span>{name}</span></span>;
}

function AtmNetworkParticipants({point}:{point:Point}){
 const [expanded,setExpanded]=useState(false);
 const info=networkInfoForPoint(point);
 if(!info)return null;
 const visible=expanded?info.participants:info.participants.slice(0,6);
 return <section className="fin-atm-network-participants" aria-label={`Entidades participantes de ${info.name}`}>
  <div className="fin-atm-network-heading"><strong>Entidades de {info.name}</strong><span>{info.participants.length}</span></div>
  <div className="fin-atm-network-entities">{visible.map(name=><NetworkEntityChip key={name} name={name}/>)}</div>
  {info.participants.length>6&&<button type="button" className="fin-atm-network-toggle" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded?'Ver menos':'Ver todas las entidades'} {expanded?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>}
  <p>Los retiros, límites y tarifas dependen de tu entidad y producto. Confírmalos en pantalla antes de aceptar.</p>
  <a href={info.url} target="_blank" rel="noopener noreferrer">Consultar fuente oficial <ExternalLink size={13}/></a>
 </section>;
}

function directoryNetworkText(entry:DirectoryAtm){return entry.bank||(entry.source==='Servibanca'?`Servibanca ${SERVIBANCA_PARTICIPANTS.join(' ')}`:entry.source==='BBVA / Bancamía'?'BBVA Bancamía':'Davivienda DAVIbank')}
function pointFromDirectory(entry:DirectoryAtm,lat:number,lon:number,label=''):Point{
 const precision=entry.coordinatePrecision==='address'?'coincidencia de dirección':entry.coordinatePrecision==='poi'?'punto identificado por nombre':entry.coordinatePrecision==='approximate'?'aproximada':label?'geocodificada':'aproximada';
 return {id:`directory/${entry.id}`,lat,lon,tags:{name:entry.name,operator:entry.bank||entry.source,network:directoryNetworkText(entry),'addr:street':entry.address,'addr:city':entry.city,'addr:state':entry.department,source:entry.coordinateSource||entry.source,'location:precision':precision,'coordinate:label':label||entry.coordinateLabel||'','directions:query':[entry.name,entry.address,entry.city,entry.department,'Colombia'].filter(Boolean).join(', ')}}
}
function directPointAddress(point:Point){
 const tags=point.tags;
 const street=tags['addr:street']||'';
 const number=tags['addr:housenumber']||'';
 return tags['addr:full']||(street&&number?`${street} # ${number}`:street||number)||tags['coordinate:label']||'';
}

export function AtmMap(){
 const [position,setPosition]=useState<Center|null>(DEFAULT_CENTER),[points,setPoints]=useState<Point[]>([]),[directory,setDirectory]=useState<DirectoryAtm[]>([]),[selected,setSelected]=useState<Point|null>(null),[addressDetails,setAddressDetails]=useState<{id:string;address:string;nearby:boolean;loading:boolean}|null>(null),[filter,setFilter]=useState(''),[city,setCity]=useState('Manizales'),[cityFocused,setCityFocused]=useState(false),[citySuggestions,setCitySuggestions]=useState<CitySuggestion[]>([]),[suggestionLoading,setSuggestionLoading]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[bank,setBank]=useState('Todos'),[origin,setOrigin]=useState('Colombia'),[mapError,setMapError]=useState(''),[geocodingId,setGeocodingId]=useState('');
 const [mapGestureMode,setMapGestureMode]=useState(false);
 const [pointLimit,setPointLimit]=useState(40);
 const lastAddressLookup=useRef(0);
 const mapStageRef=useRef<HTMLDivElement|null>(null);
 const pointsRef=useRef(points);pointsRef.current=points;
 const geocodedDirectory=useRef(new Map<string,Center&{label?:string}>());
 const reverseAddressCache=useRef(new Map<string,string>());
 const [directoryLimit,setDirectoryLimit]=useState(40);
 useEffect(()=>{
  const query=city.trim();if(!cityFocused||query.length<2){setCitySuggestions([]);setSuggestionLoading(false);return}
  let active=true;const controller=new AbortController();
  const normalized=normalizeAtmText(query);
  const local=cityPresets.filter(name=>normalizeAtmText(name).startsWith(normalized)).map(name=>({query:name,label:name}));
  const timer=setTimeout(()=>{
   setSuggestionLoading(true);
   void fetch(`/api/atms/search?mode=suggest&q=${encodeURIComponent(query)}`,{signal:controller.signal}).then(async response=>{
    const data=await response.json() as {suggestions?:CitySuggestion[]};
    if(!active)return;
    const unique=new Map<string,CitySuggestion>();
    [...local,...(data.suggestions||[])].forEach(item=>{const key=normalizeAtmText(item.query);if(key&&!unique.has(key))unique.set(key,item)});
    setCitySuggestions([...unique.values()].slice(0,6));
   }).catch(()=>{if(active)setCitySuggestions(local.slice(0,6))}).finally(()=>{if(active)setSuggestionLoading(false)});
  },240);
  return()=>{active=false;clearTimeout(timer);controller.abort()};
 },[city,cityFocused]);
 useEffect(()=>{
  let active=true;
  setLoading(true);
  const bounds=[-5.5,-82,13.5,-66.5];
  const params=`mode=points&bounds=${encodeURIComponent(bounds.join(','))}`;
  void (async()=>{
   try{
    const response=await fetch(`/api/atms/search?${params}`,{cache:'no-store',signal:AbortSignal.timeout(18000)});
    const data=await response.json() as {points?:Point[];directoryCoordinateCount?:number;error?:string};
    if(!response.ok)throw new Error(data.error||'No se pudo cargar el mapa nacional.');
    if(!active)return;
    const localPoints=data.points||[];setPoints(localPoints);
    if(!localPoints.length)setError(data.error||'El directorio nacional no tiene ubicaciones con coordenadas.');
    else if(typeof data.directoryCoordinateCount!=='number')setError(`El servicio solo devolvió ${localPoints.length.toLocaleString('es-CO')} ubicaciones y no informó el total del directorio. Puede estar usando un catálogo desactualizado.`);
    else if(localPoints.length<data.directoryCoordinateCount)setError(`El servicio entregó ${localPoints.length.toLocaleString('es-CO')} de ${data.directoryCoordinateCount.toLocaleString('es-CO')} ubicaciones con coordenadas.`);
    else setError('');
   }catch(problem){if(active&&!pointsRef.current.length)setError(problem instanceof Error?problem.message:'No pudimos cargar los cajeros de Colombia.');}
   finally{if(active)setLoading(false)}
  })();
  return()=>{active=false};
 },[]);
 const pinDirectoryEntries=useCallback(async(entries:DirectoryAtm[],center?:Center)=>{
  const query=filter.trim();const selectedBank=bank.replace(/!$/,'');
  const candidates=entries.filter(entry=>{const network=directoryNetworkText(entry);const text=`${entry.name} ${entry.city} ${entry.department} ${entry.address} ${entry.code} ${entry.source} ${network}`;return matchesAtmNetwork(text,query)&&(bank==='Todos'||matchesAtmNetwork(network,selectedBank))});
  const geocoded=candidates.filter(entry=>typeof entry.lat==='number'&&typeof entry.lon==='number');
  const toResolve=candidates.filter(entry=>typeof entry.lat!=='number'||typeof entry.lon!=='number').slice(0,20);
  const work=[...geocoded,...toResolve];
  if(!work.length)return 0;
  let added=0;
  const additions:Point[]=[];
  for(const entry of work){
   try{
    let point:Center&{label?:string};
    if(typeof entry.lat==='number'&&typeof entry.lon==='number')point={lat:entry.lat,lon:entry.lon,label:entry.coordinateLabel};
    else{
     const key=normalizeAtmText(`${entry.address}|${entry.city}|${entry.department}`);
     let stored:string|null=null;try{if(typeof window!=='undefined')stored=window.localStorage.getItem(`fin-atm-geocode:${key}`)}catch{}
     let cached=geocodedDirectory.current.get(key);
     if(!cached&&stored){try{cached=JSON.parse(stored) as Center&{label?:string};geocodedDirectory.current.set(key,cached)}catch{try{window.localStorage.removeItem(`fin-atm-geocode:${key}`)}catch{}}}
     if(cached)point=cached;
     else{
      const delay=Math.max(0,1100-(Date.now()-lastAddressLookup.current));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));lastAddressLookup.current=Date.now();
     const params=new URLSearchParams({mode:'geocode',name:entry.name,address:entry.address,city:entry.city,department:entry.department});
      const response=await fetch(`/api/atms/search?${params}`,{signal:AbortSignal.timeout(11000)});
      const data=await response.json() as {point?:Center&{label?:string};error?:string};
      if(!response.ok||!data.point)continue;
      point=data.point;geocodedDirectory.current.set(key,point);try{window.localStorage.setItem(`fin-atm-geocode:${key}`,JSON.stringify(point))}catch{}
     }
    }
    if(center&&Math.hypot((point.lat-center.lat)*111,(point.lon-center.lon)*111*Math.cos(center.lat*Math.PI/180))>30)continue;
   const pin=pointFromDirectory(entry,point.lat,point.lon,point.label);
    additions.push(pin);added++;
   }catch{continue}
  }
  if(additions.length){setPoints(current=>[...current.filter(item=>!additions.some(pin=>pin.id===item.id)),...additions]);setError('')}
  return added;
 },[bank,filter]);
 useEffect(()=>{
  if(!position||!directory.length||!directory.some(entry=>normalizeAtmText(entry.city)===normalizeAtmText(origin.split(',')[0])))return;
  let active=true;
  const timer=setTimeout(()=>{
   void pinDirectoryEntries(directory,position).then(added=>{
    if(!active)return;
    if(added)setError('');
    else if(!pointsRef.current.some(point=>{const text=Object.values(point.tags).join(' ');return matchesAtmNetwork(text,filter.trim())&&(bank==='Todos'||matchesAtmNetwork(text,bank.replace(/!$/,'')))})){
     const hasCandidates=directory.some(entry=>{
      const network=directoryNetworkText(entry);const text=`${entry.name} ${entry.city} ${entry.department} ${entry.address} ${entry.code} ${entry.source} ${network}`;
      return matchesAtmNetwork(text,filter.trim())&&(bank==='Todos'||matchesAtmNetwork(network,bank.replace(/!$/,'')));
     });
     setError(hasCandidates?`El directorio tiene direcciones en ${origin||'esta ciudad'}, pero no logró convertirlas en coordenadas para poner pines.`:`No hay cajeros de ${bank} en el directorio cargado para ${origin||'esta ciudad'}.`);
    }
   }).catch(()=>{if(active&&!pointsRef.current.length)setError('No pudimos ubicar las direcciones del directorio en el mapa.');});
  },350);
  return()=>{active=false;clearTimeout(timer)};
 },[bank,directory,filter,origin,pinDirectoryEntries,position]);
 const searchCity=async(queryValue:string,suggestion?:CitySuggestion)=>{
  const query=queryValue.trim();if(!query)return;
  setCity(query);setCityFocused(false);setCitySuggestions([]);
  setLoading(true);setError('');setSelected(null);setMapError('');setPoints([]);setDirectory([]);setOrigin(query);setDirectoryLimit(40);setPointLimit(40);
  let directoryCount=0;
  try{
   const directoryResponse=await fetch(`/api/atms/search?mode=directory&city=${encodeURIComponent(query)}`,{signal:AbortSignal.timeout(10000)});
   const directoryData=await directoryResponse.json() as {entries?:DirectoryAtm[];error?:string};
   let localEntries:DirectoryAtm[]=[];
   if(directoryResponse.ok){localEntries=directoryData.entries||[];setDirectory(localEntries);directoryCount=localEntries.length}
   let place:Place|undefined;
   if(typeof suggestion?.lat==='number'&&Number.isFinite(suggestion.lat)&&typeof suggestion.lon==='number'&&Number.isFinite(suggestion.lon)){
    const padding=.12;place={center:{lat:suggestion.lat,lon:suggestion.lon},bounds:[suggestion.lat-padding,suggestion.lon-padding,suggestion.lat+padding,suggestion.lon+padding],label:suggestion.label};
   }else{
    const response=await fetch(`/api/atms/search?q=${encodeURIComponent(query)}`,{signal:AbortSignal.timeout(28000)});
    const data=await response.json() as {place?:Place;error?:string};
    if(!response.ok||!data.place)throw new Error(data.error||'No pudimos buscar esa ciudad. Inténtalo de nuevo.');
    place=data.place;
   }
   setPosition(place.center);setOrigin(place.label.split(',').slice(0,2).join(', '));
   window.setTimeout(()=>mapStageRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),180);
   const [south,west,north,east]=place.bounds;const area=(north-south)*(east-west);
   const safeBounds:Place['bounds']=area>1.5?[place.center.lat-.12,place.center.lon-.12,place.center.lat+.12,place.center.lon+.12]:place.bounds;
   const known:Point[]=verifiedAtms.filter(point=>point.lat>=safeBounds[0]&&point.lat<=safeBounds[2]&&point.lon>=safeBounds[1]&&point.lon<=safeBounds[3]).map(point=>({id:`verified/${point.id}`,lat:point.lat,lon:point.lon,tags:{name:point.name,operator:point.operator,'addr:street':point.address,source:point.source}}));
   setPoints(known);
   void (async()=>{
    let combined:Point[]=[...known];
    try{
     const baseParams=`mode=points&bounds=${encodeURIComponent(safeBounds.join(','))}`;
     const localResponse=await fetch(`/api/atms/search?${baseParams}`,{cache:'no-store',signal:AbortSignal.timeout(10000)});
     const localData=await localResponse.json() as {points?:Point[];error?:string};
     if(!localResponse.ok)throw new Error(localData.error||'No pudimos consultar el directorio local.');
     combined=[...known,...(localData.points||[])];setPoints(combined);
     const osmResponse=await fetch(`/api/atms/search?${baseParams}&source=osm`,{cache:'no-store',signal:AbortSignal.timeout(28000)});
     const osmData=await osmResponse.json() as {points?:Point[];error?:string};
     if(!osmResponse.ok)throw new Error(osmData.error||'No pudimos consultar OpenStreetMap.');
     combined=[...new Map([...combined,...(osmData.points||[])].map(point=>[point.id,point])).values()];setPoints(combined);
     const textForFilter=(point:Point)=>Object.values(point.tags).join(' ');
     const visible=combined.some(point=>matchesAtmNetwork(textForFilter(point),filter.trim().replace(/!$/,''))&&(bank==='Todos'||matchesAtmNetwork(textForFilter(point),bank.replace(/!$/,''))));
     const matchingDirectory=localEntries.filter(entry=>{const network=directoryNetworkText(entry);const text=`${entry.name} ${entry.city} ${entry.department} ${entry.address} ${entry.code} ${entry.source} ${network}`;return matchesAtmNetwork(text,filter.trim())&&(bank==='Todos'||matchesAtmNetwork(network,bank))});
     if(visible||matchingDirectory.length)setError('');
     else setError(osmData.error||`No encontramos cajeros de ${bank==='Todos'?'esa zona':bank} con ubicación publicada.`);
    }catch(problem){setPoints(combined);setError(problem instanceof Error?`El mapa de ${place.label.split(',').slice(0,2).join(', ')} está listo, pero no pudimos cargar todos los pines: ${problem.message}`:'El mapa está listo, pero no pudimos cargar los pines.');}
   })();
  }catch(problem){setPosition(null);setPoints([]);setOrigin(query);setError(directoryCount?`No pudimos centrar el mapa ahora. Encontramos ${directoryCount} direcciones del directorio abajo; puedes abrir cualquiera en Google Maps.`:problem instanceof Error?problem.message:'No pudimos buscar esa ciudad. Revisa el nombre e inténtalo de nuevo.');}
  finally{setLoading(false)}
 };
 const loadCity=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();void searchCity(city)};
 const showAllColombia=async()=>{
  setLoading(true);setError('');setSelected(null);setMapError('');setDirectory([]);setDirectoryLimit(40);setPointLimit(40);setBank('Todos');setFilter('');setCity('');setOrigin('Colombia');
  const center={lat:4.5709,lon:-74.2973};const bounds=[-5.5,-82,13.5,-66.5];
  try{
   const params=new URLSearchParams({mode:'points',bounds:bounds.join(',')});
   const response=await fetch(`/api/atms/search?${params}`,{cache:'no-store',signal:AbortSignal.timeout(18000)});
   const data=await response.json() as {points?:Point[];directoryCoordinateCount?:number;error?:string};
   if(!response.ok)throw new Error(data.error||'No se pudieron cargar los cajeros del directorio nacional.');
   const local=data.points||[];const known=verifiedAtms.map(point=>({id:`verified/${point.id}`,lat:point.lat,lon:point.lon,tags:{name:point.name,operator:point.operator,'addr:street':point.address,source:point.source}}));
   const all=[...new Map([...local,...known].map(point=>[point.id,point])).values()];setPoints(all);setPosition(center);
   if(!local.length)setError(data.error||'El servicio nacional no devolvió cajeros con coordenadas.');
   else if(typeof data.directoryCoordinateCount!=='number')setError(`El servicio solo devolvió ${local.length.toLocaleString('es-CO')} ubicaciones y no informó el total del directorio. Puede estar usando una versión desactualizada del catálogo.`);
   else if(local.length<data.directoryCoordinateCount)setError(`El servicio entregó ${local.length.toLocaleString('es-CO')} de ${data.directoryCoordinateCount.toLocaleString('es-CO')} ubicaciones con coordenadas. Vuelve a cargar el catálogo para completar los pines.`);
   else setError('');
   window.setTimeout(()=>mapStageRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),180);
  }catch(problem){setError(problem instanceof Error?problem.message:'No se pudieron cargar los cajeros nacionales.')}
  finally{setLoading(false)}
 };
 const locate=()=>{
  if(!navigator.geolocation){setError('Este navegador no permite consultar tu ubicación. También puedes buscar una ciudad arriba.');return}
  setLoading(true);setError('');setDirectory([]);setSelected(null);setMapError('');
  navigator.geolocation.getCurrentPosition(async({coords})=>{
   const center={lat:coords.latitude,lon:coords.longitude};setPosition(center);setOrigin('tu ubicación');
   const manual:Point[]=verifiedAtms.filter(p=>Math.hypot((p.lat-center.lat)*111,(p.lon-center.lon)*111*Math.cos(center.lat*Math.PI/180))<=5).map(p=>({id:`verified/${p.id}`,lat:p.lat,lon:p.lon,tags:{name:p.name,operator:p.operator,'addr:street':p.address,source:p.source}}));
   try{
    const bounds=[center.lat-.06,center.lon-.06,center.lat+.06,center.lon+.06];
    const params=`mode=points&bounds=${encodeURIComponent(bounds.join(','))}`;
    const localResponse=await fetch(`/api/atms/search?${params}`,{cache:'no-store',signal:AbortSignal.timeout(10000)});
    const localData=await localResponse.json() as {points?:Point[];error?:string};
    if(!localResponse.ok)throw new Error(localData.error||'No pudimos consultar el directorio local.');
    const localPoints=[...manual,...(localData.points||[])];setPoints(localPoints);
    const osmResponse=await fetch(`/api/atms/search?${params}&source=osm`,{cache:'no-store',signal:AbortSignal.timeout(28000)});
    const osmData=await osmResponse.json() as {points?:Point[];error?:string};
    if(!osmResponse.ok)throw new Error(osmData.error||'No pudimos consultar OpenStreetMap.');
    const allPoints=[...new Map([...localPoints,...(osmData.points||[])].map(point=>[point.id,point])).values()];setPoints(allPoints);
    const visible=allPoints.some(point=>{const text=Object.values(point.tags).join(' ');return matchesAtmNetwork(text,filter.trim().replace(/!$/,''))&&(bank==='Todos'||matchesAtmNetwork(text,bank.replace(/!$/,'')))});
    const reverseResponse=await fetch(`/api/atms/search?mode=reverse&lat=${center.lat}&lon=${center.lon}`,{signal:AbortSignal.timeout(11000)});
    const reverseData=await reverseResponse.json() as {city?:string;department?:string;error?:string};
    if(reverseResponse.ok&&reverseData.city){
     const directoryResponse=await fetch(`/api/atms/search?mode=directory&city=${encodeURIComponent(reverseData.city)}`,{signal:AbortSignal.timeout(10000)});
     const directoryData=await directoryResponse.json() as {entries?:DirectoryAtm[]};const localEntries=directoryData.entries||[];setDirectory(localEntries);setOrigin(`${reverseData.city}${reverseData.department?`, ${reverseData.department}`:''}`);
     if(!visible)setError(osmData.error||`No encontramos cajeros publicados cerca de ${reverseData.city}.`);else setError('');
    }else if(!visible)setError(reverseData.error||osmData.error||'No encontramos cajeros ni una ciudad cercana para consultar el directorio.');
   }catch(problem){setError(problem instanceof Error?problem.message:'No pudimos consultar los cajeros cercanos; puedes reintentar o buscar una ciudad.')}
   finally{setLoading(false)}
  },()=>{setLoading(false);setError('No pudimos acceder a tu ubicación. Puedes buscar una ciudad sin activar el GPS.');},{enableHighAccuracy:false,timeout:15000,maximumAge:120000});
 };
 const distance=(point:Point)=>{if(!position)return 0;const rad=Math.PI/180;const a=Math.sin((point.lat-position.lat)*rad/2)**2+Math.cos(position.lat*rad)*Math.cos(point.lat*rad)*Math.sin((point.lon-position.lon)*rad/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(a)))};
 const query=filter.trim().replace(/!$/,'');const selectedBank=bank.replace(/!$/,'');
 const shown=points.filter(point=>{const text=Object.values(point.tags).join(' ');return matchesAtmNetwork(text,query)&&(bank==='Todos'||matchesAtmNetwork(text,selectedBank))}).sort((a,b)=>distance(a)-distance(b));
 const shownDirectory=directory.filter(entry=>{
  const network=directoryNetworkText(entry);
  const text=`${entry.name} ${entry.city} ${entry.department} ${entry.address} ${entry.code} ${entry.source} ${network}`;
  return matchesAtmNetwork(text,query)&&(bank==='Todos'||matchesAtmNetwork(network,selectedBank));
 });
 const selectPoint=(point:Point)=>{
  setSelected(point);
  const direct=directPointAddress(point);
  if(direct){setAddressDetails({id:point.id,address:direct,nearby:Boolean(point.tags['coordinate:label']&&!point.tags['addr:full']&&!point.tags['addr:street']),loading:false});return}
  const cached=reverseAddressCache.current.get(point.id);
  if(cached){setAddressDetails({id:point.id,address:cached,nearby:true,loading:false});return}
  setAddressDetails({id:point.id,address:'',nearby:true,loading:true});
  void (async()=>{
   try{
    const delay=Math.max(0,1100-(Date.now()-lastAddressLookup.current));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));lastAddressLookup.current=Date.now();
    const params=new URLSearchParams({mode:'reverse',lat:String(point.lat),lon:String(point.lon)});
    const response=await fetch(`/api/atms/search?${params}`,{signal:AbortSignal.timeout(11000)});
    const data=await response.json() as {address?:string;label?:string};
    const address=data.address||data.label||'';
    if(address)reverseAddressCache.current.set(point.id,address);
    setAddressDetails(current=>current?.id===point.id?{id:point.id,address,nearby:true,loading:false}:current);
   }catch{setAddressDetails(current=>current?.id===point.id?{id:point.id,address:'',nearby:true,loading:false}:current)}
  })();
 };
 const openDirectoryEntry=async(entry:DirectoryAtm)=>{
  setGeocodingId(entry.id);setError('');
  try{
   const delay=Math.max(0,1100-(Date.now()-lastAddressLookup.current));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));lastAddressLookup.current=Date.now();
   let point:Center&{label?:string};
   if(typeof entry.lat==='number'&&typeof entry.lon==='number')point={lat:entry.lat,lon:entry.lon};
   else{
    const params=new URLSearchParams({mode:'geocode',name:entry.name,address:entry.address,city:entry.city,department:entry.department});
    const response=await fetch(`/api/atms/search?${params}`,{signal:AbortSignal.timeout(11000)});
    const data=await response.json() as {point?:Center&{label?:string};error?:string};
    if(!response.ok||!data.point)throw new Error(data.error||'No se pudo ubicar con precisión esta dirección.');
    point=data.point;
   }
   const recordPoint=pointFromDirectory(entry,point.lat,point.lon,point.label);
   setPoints(previous=>[...previous.filter(item=>item.id!==recordPoint.id),recordPoint]);setPosition({lat:point.lat,lon:point.lon});setOrigin(`${entry.city}${entry.department?`, ${entry.department}`:''}`);setSelected(recordPoint);
  }catch(problem){setError(problem instanceof Error?problem.message:'No pudimos ubicar esa dirección. El enlace para abrirla en Google Maps sigue disponible.');}
  finally{setGeocodingId('')}
 };
 const mapSearchTerm=filter.trim()|| (bank==='Todos'?'cajeros automáticos':bank);
 const externalSearchUrl=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mapSearchTerm} ${origin||city} Colombia`)}`;

 return <section className="fin-atms">
  <div className="fin-panel">
   <span className="fin-eyebrow">CAJEROS</span><h2>¿Dónde necesitas retirar?</h2>
   <form className="fin-atm-city-search" onSubmit={loadCity}>
    <div className="fin-atm-city-field"><label className="fin-atm-search">Ciudad o municipio<input className="fin-atm-filter" value={city} onChange={event=>setCity(event.target.value)} onFocus={()=>setCityFocused(true)} onBlur={()=>setTimeout(()=>setCityFocused(false),140)} placeholder="Escribe una ciudad" autoComplete="off" required aria-autocomplete="list" aria-expanded={cityFocused&&citySuggestions.length>0} aria-controls="fin-atm-city-suggestions"/></label>{cityFocused&&city.trim().length>=2&&<div className="fin-atm-suggestions" id="fin-atm-city-suggestions" role="listbox">{suggestionLoading&&<span className="fin-atm-suggestions-status">Buscando municipios…</span>}{citySuggestions.map(item=><button type="button" role="option" key={item.query} onMouseDown={event=>event.preventDefault()} onClick={()=>void searchCity(item.query,item)}><MapPin size={16}/><span>{item.label}<small>Ver cajeros en el mapa</small></span></button>)}{!suggestionLoading&&!citySuggestions.length&&<span className="fin-atm-suggestions-status">Sin coincidencias; presiona Buscar para consultar esta ciudad.</span>}</div>}</div>
    <button className="fin-primary fin-atm-locate" type="submit" disabled={loading||!city.trim()}>{loading?<LoaderCircle size={18} className="fin-spin"/>:<Search size={18}/>}Buscar</button>
   </form>
   <div className="fin-atm-city-shortcuts" aria-label="Ciudades principales">{['Manizales','Bogotá','Medellín','Cali','Barranquilla'].map(name=><button type="button" key={name} aria-pressed={normalizeAtmText(city)===normalizeAtmText(name)} onClick={()=>void searchCity(name)}>{name}</button>)}</div>
   <div className="fin-atm-quick-actions"><button className="fin-secondary fin-atm-locate" type="button" onClick={locate} disabled={loading}><LocateFixed size={17}/>{loading?'Buscando…':'Mi ubicación'}</button><button className="fin-secondary fin-atm-locate fin-atm-country-button" type="button" onClick={()=>void showAllColombia()} disabled={loading}><MapPin size={17}/>Todo Colombia</button></div>
   <div className="fin-atm-bank-section"><div className="fin-atm-bank-heading"><strong>Banco o red</strong><span>Selecciona: {bank}</span></div><label className="fin-atm-search">Buscar banco<input className="fin-atm-filter" value={filter} onChange={event=>setFilter(event.target.value)} placeholder="Ej. Bancolombia, Servibanca o Lulo"/></label><div className="fin-atm-bank-list" aria-label="Filtrar por entidad">{banks.map(item=><button type="button" key={item} aria-pressed={bank===item} onClick={()=>{setBank(item);setSelected(null);setError('')}}>{item!=='Todos'&&item!=='Red Aval / ATH'&&<AccountLogoIcon name={item} className="fin-atm-bank-icon" fallback={<Landmark size={17}/>}/>}<span>{item}</span></button>)}</div></div>
   {error&&<div className="fin-atm-error" role="alert"><p>{error}</p>{!position&&city.trim()&&<a target="_blank" rel="noopener noreferrer" href={externalSearchUrl}>Buscar esta zona en Google Maps <ExternalLink size={16}/></a>}</div>}
   {position&&<><div className="fin-atm-map-toolbar"><span className="fin-atm-map-count">{shown.length.toLocaleString('es-CO')} {shown.length===1?'cajero':'cajeros'} cargados</span><button className="fin-atm-map-gesture-toggle" type="button" aria-pressed={mapGestureMode} onClick={()=>setMapGestureMode(value=>!value)}>{mapGestureMode?'Deslizar página':'Mover mapa'}</button></div><div className="fin-atm-map-stage" ref={mapStageRef}><AtmInteractiveMap position={position} points={shown} onSelect={selectPoint} onMapError={setMapError} mapGestureMode={mapGestureMode}/>
    {mapError&&<div className="fin-atm-map-error" role="alert"><strong>El mapa no pudo cargar las calles.</strong><span>Puedes abrir esta zona en Google Maps mientras lo volvemos a intentar.</span><a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/cajeros+autom%C3%A1ticos+${encodeURIComponent(origin||`${position.lat},${position.lon}`)}/@${position.lat},${position.lon},14z`}>Abrir zona en Google Maps <ExternalLink size={16}/></a></div>}
    {selected&&<div className="fin-atm-selected" role="dialog" aria-label="Detalle del cajero"><button type="button" className="fin-atm-selected-close" aria-label="Cerrar detalle" onClick={()=>setSelected(null)}>×</button><div className="fin-atm-selected-heading"><AccountLogoIcon name={selected.tags.operator||selected.tags.brand||selected.tags.name||'Cajero'} className="fin-atm-selected-icon" fallback={<Landmark size={20}/>} /><h3>{selected.tags.name||selected.tags.operator||selected.tags.brand||'Cajero automático'}</h3></div><p>{addressDetails?.id===selected.id?(addressDetails.address|| (addressDetails.loading?'Buscando dirección…':'Dirección cercana no disponible')):directPointAddress(selected)||'Dirección no registrada en el mapa'} · {distance(selected).toFixed(1)} km {origin?`desde ${origin}`:''}</p>{addressDetails?.id===selected.id&&addressDetails.nearby&&addressDetails.address&&<p className="fin-atm-note">Dirección cercana estimada; confirma el punto antes de desplazarte.</p>}<p>Entidad: {selected.tags.operator||selected.tags.brand||'No informada'}</p><AtmNetworkParticipants key={selected.id} point={selected}/>{selected.tags['location:precision']==='aproximada'?<p>Pin aproximado a partir de la dirección del directorio. Confirma el punto en Google Maps antes de desplazarte.</p>:selected.tags['location:precision']==='geocodificada'?<p>Ubicación obtenida al geocodificar la dirección del directorio. Confirma el punto en Google Maps antes de desplazarte.</p>:selected.tags['location:precision']==='coincidencia de dirección'?<p>Coincidencia de dirección. Confirma el sitio en Google Maps antes de desplazarte.</p>:selected.tags['location:precision']==='punto identificado por nombre'?<p>Punto identificado por nombre y ciudad; puede no señalar la entrada exacta. Confirma la ubicación en Google Maps.</p>:<p>Horario: {selected.tags.opening_hours||'No informado'} · Accesibilidad: {selected.tags.wheelchair==='yes'?'Indicada como accesible':selected.tags.wheelchair==='no'?'Indicada como no accesible':'Sin información'}</p>}<a target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selected.tags['directions:query']||`${selected.lat},${selected.lon}`)}`}>Cómo llegar con Google Maps <ExternalLink size={16}/></a></div>}
   </div></>}
   <p className="fin-atm-note fin-atm-map-caption">Las direcciones pueden variar según la información disponible. Confirma el destino antes de desplazarte.</p>
  </div>
  {directory.length>0&&<div className="fin-panel"><div className="fin-atm-results-heading"><h3>Ubicaciones encontradas</h3><span>{shownDirectory.length} cajeros</span></div><p>Resultados de los listados disponibles. Comprueba la vigencia de la dirección antes de desplazarte.</p><div className="fin-atm-directory-list">{shownDirectory.slice(0,directoryLimit).map(entry=>{const destination=[entry.name,entry.address,entry.city,entry.department,'Colombia'].filter(Boolean).join(', ');const mapsUrl=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;return <article className="fin-atm-directory-item" key={entry.id}><div className="fin-atm-directory-copy"><strong>{entry.name}</strong><small>{entry.address||'Dirección no proporcionada'} · {entry.city}{entry.department?`, ${entry.department}`:''}</small><small>{entry.source}{entry.sourceUrl&&<> · <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">Ver fuente <ExternalLink size={13}/></a></>}</small></div><div className="fin-atm-directory-actions"><button type="button" className="fin-secondary" disabled={geocodingId===entry.id||!entry.address&&!(typeof entry.lat==='number'&&typeof entry.lon==='number')} onClick={()=>void openDirectoryEntry(entry)}>{geocodingId===entry.id?<LoaderCircle size={16} className="fin-spin"/>:<MapPin size={16}/>}Ver en el mapa</button><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Cómo llegar <ExternalLink size={15}/></a></div></article>})}</div>{shownDirectory.length>directoryLimit&&<button className="fin-secondary fin-atm-more" type="button" onClick={()=>setDirectoryLimit(value=>value+40)}>Ver más ubicaciones ({shownDirectory.length-directoryLimit} restantes)</button>}<p className="fin-atm-note">Los pines se dibujan solo cuando la fuente entrega coordenadas o la dirección puede geocodificarse con precisión suficiente. Los listados locales conservan sus fechas de corte.</p></div>}
  {position&&shown.length>0&&<div className="fin-panel">
   <div className="fin-atm-results-heading"><h3>Cajeros en el mapa</h3><span>{shown.length} puntos</span></div>
   <p>{origin?`Cajeros ubicados en ${origin}.`:'Cajeros ubicados cerca de tu ubicación.'}</p>
   {networkForAtmEntity(bank)&&!['Lulo Bank','Nequi','dale!'].includes(bank)&&<p>{bank} tiene relación publicada con la red {networkForAtmEntity(bank)}. La compatibilidad y las tarifas dependen de cada cajero y tarjeta.</p>}
   <div className="fin-atm-results">{shown.slice(0,pointLimit).map(point=><button key={point.id} onClick={()=>selectPoint(point)} aria-pressed={selected?.id===point.id}>
    <AccountLogoIcon name={point.tags.operator||point.tags.brand||point.tags.name||'Cajero'} className="fin-atm-result-icon" fallback={<MapPin size={19}/>} /><span><strong>{point.tags.name||point.tags.operator||point.tags.brand||'Cajero automático'}</strong><small>{directPointAddress(point)||'Toca para consultar la dirección'} · {distance(point).toFixed(1)} km · {point.tags['location:precision']==='aproximada'?'Ubicación aproximada desde el directorio':'Ubicación publicada'}</small></span>
   </button>)}</div>{shown.length>pointLimit&&<button className="fin-secondary fin-atm-more" type="button" onClick={()=>setPointLimit(value=>value+40)}>Ver más cajeros ({(shown.length-pointLimit).toLocaleString('es-CO')} restantes)</button>}
  </div>}
  <div className="fin-panel" hidden><h3>Fuentes de referencia</h3><p>Verifica direcciones, horarios y servicios directamente con cada entidad.</p><div className="fin-atm-official">{official.map(([name,link])=><a key={name} href={link} target="_blank" rel="noopener noreferrer">{name}<ExternalLink size={16}/></a>)}</div></div>
 </section>;
}
