"use client";

import Script from 'next/script';
import {useCallback,useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {ArrowUpRight,LocateFixed,MapPin,Search,LoaderCircle,Landmark,ExternalLink,Navigation,Info} from 'lucide-react';
import {AccountLogoIcon} from './bank-logo';

type LatLng={lat:number;lng:number};
type GooglePlace={id:string;displayName?:{text:string};formattedAddress?:string;location?:{lat:()=>number;lng:()=>number}};
type GoogleMapInstance={setCenter:(center:LatLng)=>void;setZoom:(zoom:number)=>void;fitBounds:(bounds:unknown)=>void;panTo:(center:LatLng)=>void};
type GoogleMarker={setMap:(map:GoogleMapInstance|null)=>void;addListener:(event:string,listener:()=>void)=>void};
type GoogleMapsApi={maps:{Map:new(element:HTMLElement,options:Record<string,unknown>)=>GoogleMapInstance;Marker:new(options:Record<string,unknown>)=>GoogleMarker;LatLngBounds:new()=>{extend:(point:LatLng)=>void};places:{Place:{searchByText:(request:Record<string,unknown>)=>Promise<{places?:GooglePlace[]}>}}}};
declare global{interface Window{google?:GoogleMapsApi}}

const BANKS=['Todos','Bancolombia','Davivienda','Itaú','Lulo Bank','Servibanca','Nequi','dale!','Banco de Bogotá','BBVA','Banco Caja Social','Banco Agrario','Banco de Occidente','Banco Popular','AV Villas','Bancoomeva','Bancamía','Banco Falabella'];
const NETWORK_SEARCH:Record<string,string[]>={
 'Lulo Bank':['Servibanca'],Itaú:['Servibanca'],'Bancoomeva':['Servibanca'],'Banco Falabella':['Servibanca'],'Banco Caja Social':['Servibanca'],'Banco Agrario':['Servibanca'],'Bancamía':['Servibanca'],BBVA:['Servibanca','Bancamía'],'Banco de Bogotá':['ATH','Red Aval'],'Banco de Occidente':['ATH','Red Aval'],'Banco Popular':['ATH','Red Aval'],'AV Villas':['ATH','Red Aval'],Nequi:['Bancolombia'], 'dale!':['ATH','Red Aval']
};
const DARK_MAP_STYLE=[
 {elementType:'geometry',stylers:[{color:'#17263c'}]},
 {elementType:'labels.text.fill',stylers:[{color:'#c2d2e8'}]},
 {elementType:'labels.text.stroke',stylers:[{color:'#101a2b'}]},
 {featureType:'administrative',elementType:'geometry.stroke',stylers:[{color:'#344964'}]},
 {featureType:'landscape.natural',elementType:'geometry',stylers:[{color:'#1b2b42'}]},
 {featureType:'poi',elementType:'geometry',stylers:[{color:'#20334d'}]},
 {featureType:'poi',elementType:'labels.text.fill',stylers:[{color:'#9eb2ce'}]},
 {featureType:'poi.business',stylers:[{visibility:'off'}]},
 {featureType:'road',elementType:'geometry',stylers:[{color:'#2b405c'}]},
 {featureType:'road',elementType:'geometry.stroke',stylers:[{color:'#142238'}]},
 {featureType:'road.highway',elementType:'geometry',stylers:[{color:'#3b577b'}]},
 {featureType:'transit',elementType:'geometry',stylers:[{color:'#314967'}]},
 {featureType:'water',elementType:'geometry',stylers:[{color:'#0c1a2c'}]},
];
const MARKER_ICON={path:'M12 2C7.03 2 3 6.03 3 11c0 6.75 9 15 9 15s9-8.25 9-15c0-4.97-4.03-9-9-9zm0 12.25A3.25 3.25 0 1 1 12 7.75a3.25 3.25 0 0 1 0 6.5z',fillColor:'#15c8aa',fillOpacity:1,strokeColor:'#e5fff9',strokeWeight:1.5,scale:1.45,anchor:{x:12,y:25}};

function mapQuery(bank:string,searchTerm:string,city:string){const typed=searchTerm.trim();const entity=typed||bank;const location=city.trim();const phrase=typed?(/cajero|atm/i.test(typed)?typed:`cajeros automáticos ${typed}`):entity==='Todos'?'cajeros automáticos':`cajeros automáticos ${entity}`;return `${phrase} en ${location}, Colombia`;}
function bankAliases(entity:string){const normalized=entity.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();const match=Object.entries(NETWORK_SEARCH).find(([name])=>normalized.includes(name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase()));return match?.[1]||[];}
function mapsDirections(place:GooglePlace){const lat=place.location?.lat(),lng=place.location?.lng();const params=new URLSearchParams({api:'1',destination:lat!==undefined&&lng!==undefined?`${lat},${lng}`:`${place.displayName?.text||'cajero automático'}, ${place.formattedAddress||'Colombia'}`});if(place.id)params.set('destination_place_id',place.id);return `https://www.google.com/maps/dir/?${params.toString()}`;}

export function GoogleAtmMap({apiKey}:{apiKey:string}){
 const mapElement=useRef<HTMLDivElement|null>(null),map=useRef<GoogleMapInstance|null>(null),markers=useRef<GoogleMarker[]>([]),searchSequence=useRef(0);
 const [scriptReady,setScriptReady]=useState(false),[city,setCity]=useState(''),[bank,setBank]=useState('Todos'),[searchTerm,setSearchTerm]=useState(''),[places,setPlaces]=useState<GooglePlace[]>([]),[selected,setSelected]=useState<GooglePlace|null>(null),[loading,setLoading]=useState(false),[locating,setLocating]=useState(false),[error,setError]=useState(''),[mapMessage,setMapMessage]=useState(''),[mapReady,setMapReady]=useState(false);
 const scriptUrl=useMemo(()=>`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&libraries=places&language=es&region=CO`,[apiKey]);

 useEffect(()=>{
  if(!scriptReady||!mapElement.current||!window.google?.maps)return;
  try{map.current=new window.google.maps.Map(mapElement.current,{center:{lat:4.5709,lng:-74.2973},zoom:5,styles:DARK_MAP_STYLE,backgroundColor:'#101b2d',mapTypeControl:false,streetViewControl:false,fullscreenControl:true,zoomControl:true,clickableIcons:false,gestureHandling:'greedy'});setMapReady(true);setMapMessage('Colombia · Busca por ciudad o usa tu ubicación');}
  catch{setError('No se pudo iniciar el mapa de Google. Revisa que Maps JavaScript API esté activa para esta clave.');}
 },[scriptReady]);

 const runSearch=useCallback(async(term:string,center?:LatLng,bankOverride=bank,queryOverride=searchTerm)=>{
  const googleApi=window.google;if(!googleApi?.maps?.places?.Place){setError('Google Maps todavía está cargando. Inténtalo de nuevo en unos segundos.');return;}
  const sequence=++searchSequence.current;setLoading(true);setError('');setSelected(null);setPlaces([]);markers.current.forEach(marker=>marker.setMap(null));markers.current=[];
  try{
   const selectedBank=queryOverride.trim()||(bankOverride==='Todos'?'':bankOverride);
   const aliases=selectedBank?bankAliases(selectedBank):[];
   const location=center?'cerca de mí':city.trim()||'Colombia';
   const queries=[term,...aliases.map(alias=>`cajeros automáticos ${alias} en ${location}, Colombia`)].filter((item,index,array)=>array.indexOf(item)===index);
   const foundById=new Map<string,GooglePlace>();let lastSearchError:unknown=null;
   for(const textQuery of queries){
    const request:Record<string,unknown>={textQuery,fields:['id','displayName','formattedAddress','location'],includedType:'atm',useStrictTypeFiltering:true,language:'es',region:'CO',maxResultCount:20};
    if(center)request.locationBias={circle:{center,radius:30000}};
    try{const response=await googleApi.maps.places.Place.searchByText(request);for(const place of response.places||[])if(place.id)foundById.set(place.id,place);}
    catch(problem){lastSearchError=problem;}
   }
   if(sequence!==searchSequence.current)return;
   if(!foundById.size&&lastSearchError)throw lastSearchError;
   const found=[...foundById.values()];
   const located=found.filter(place=>place.location&&Number.isFinite(place.location.lat())&&Number.isFinite(place.location.lng()));
   setPlaces(located);
   if(!located.length){setMapMessage(`Búsqueda: ${term}`);setError(`Google Maps no devolvió cajeros con ubicación para “${selectedBank||searchTerm||'todos los bancos'}” en ${city||'esta zona'}. Prueba con el nombre de la red asociada o una ciudad cercana.`);return;}
   const bounds=new googleApi.maps.LatLngBounds();
   const nextMarkers=located.map(place=>{const point={lat:place.location!.lat(),lng:place.location!.lng()};bounds.extend(point);const marker=new googleApi.maps.Marker({map:map.current,position:point,title:place.displayName?.text||'Cajero automático',icon:MARKER_ICON,optimized:true});marker.addListener('click',()=>{setSelected(place);map.current?.panTo(point)});return marker;});
   markers.current=nextMarkers;
   if(located.length===1){map.current?.setCenter({lat:located[0].location!.lat(),lng:located[0].location!.lng()});map.current?.setZoom(16);}else map.current?.fitBounds(bounds);
   setMapMessage(`${located.length} ${located.length===1?'punto encontrado':'puntos encontrados'} · ${center?'cerca de tu ubicación':city||'Colombia'}`);
  }catch(problem){if(sequence!==searchSequence.current)return;const message=problem instanceof Error?problem.message:'';setError(message.includes('REQUEST_DENIED')||message.includes('not authorized')?'Google rechazó la solicitud. Revisa Places API (New), la facturación y los dominios autorizados para la clave.':'No pudimos consultar cajeros en Google Maps. Comprueba tu conexión y vuelve a intentarlo.');}
  finally{if(sequence===searchSequence.current)setLoading(false);}
 },[bank,city,searchTerm]);

 const submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();if(!city.trim()&&!searchTerm.trim()&&bank==='Todos'){setError('Escribe una ciudad o un banco para buscar.');return}const destination=city.trim()||'Colombia';const term=mapQuery(bank,searchTerm,destination);void runSearch(term);};
 const chooseBank=(next:string)=>{setBank(next);setSearchTerm('');if(city.trim())void runSearch(mapQuery(next,'',city),undefined,next,'');};
 const locate=()=>{if(!navigator.geolocation){setError('Este navegador no permite consultar la ubicación. Busca una ciudad para continuar.');return}setLocating(true);setError('');navigator.geolocation.getCurrentPosition(({coords})=>{const center={lat:coords.latitude,lng:coords.longitude};setLocating(false);setCity('Mi ubicación');map.current?.setCenter(center);map.current?.setZoom(14);void runSearch(mapQuery(bank,searchTerm,'cerca de mí'),center);},()=>{setLocating(false);setError('No pudimos acceder a tu ubicación. Revisa el permiso o busca una ciudad.');},{enableHighAccuracy:false,timeout:15000,maximumAge:120000});};

 if(!apiKey)return <section className="fin-atms"><div className="fin-panel fin-google-setup"><span className="fin-eyebrow">MAPA GOOGLE · CONFIGURACIÓN PENDIENTE</span><h2>Activa los cajeros en el mapa</h2><p>La interfaz está lista; falta una clave de Google Maps Platform para cargar el mapa y buscar cajeros reales.</p><ol><li>Crea una clave en Google Cloud y activa <strong>Maps JavaScript API</strong> y <strong>Places API (New)</strong>.</li><li>Asocia una cuenta de facturación y limita la clave por HTTP a tu dominio de FINANZA.</li><li>En Vercel agrega <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> en Production y Preview, guarda y crea un nuevo deployment.</li></ol><a className="fin-google-console" href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noopener noreferrer">Abrir credenciales de Google Cloud <ExternalLink size={16}/></a><p className="fin-atm-note">La clave de Maps para navegador se verá en las solicitudes del cliente. Protégela con restricciones de dominio y de API; no pegues aquí una clave privada de servidor.</p></div></section>;

 return <section className="fin-atms fin-google-atms">
  <Script src={scriptUrl} strategy="afterInteractive" onReady={()=>setScriptReady(true)} onError={()=>setError('No cargó Google Maps. Verifica la clave y que Maps JavaScript API esté habilitada.')} />
  <div className="fin-panel fin-google-atm-panel">
   <div className="fin-google-heading"><div><span className="fin-eyebrow">FINANZA · CAJEROS EN COLOMBIA</span><h2>Encuentra tu próximo punto</h2><p>Busca una ciudad y explora los cajeros que Google tiene registrados.</p></div><span className="fin-google-live"><i/> GOOGLE MAPS</span></div>
   <form className="fin-google-search" onSubmit={submit}>
    <label className="fin-atm-search"><span>Ciudad o municipio</span><input className="fin-atm-filter" value={city} onChange={event=>setCity(event.target.value)} placeholder="Ej. Salamina, Caldas" autoComplete="address-level2"/></label>
    <label className="fin-atm-search"><span>Banco o red</span><input className="fin-atm-filter" value={searchTerm} onChange={event=>setSearchTerm(event.target.value)} placeholder="Ej. Itaú, Lulo o Servibanca" autoComplete="off"/></label>
    <button className="fin-primary fin-google-search-button" type="submit" disabled={loading||!mapReady}>{loading?<LoaderCircle size={18} className="fin-spin"/>:<Search size={18}/>}<span>{loading?'Buscando':mapReady?'Buscar cajeros':'Cargando mapa'}</span></button>
   </form>
   <div className="fin-atm-bank-list fin-google-bank-list" aria-label="Buscar por banco o red">{BANKS.map(item=><button type="button" key={item} aria-pressed={bank===item} onClick={()=>chooseBank(item)}>{item!=='Todos'&&<AccountLogoIcon name={item} className="fin-atm-bank-icon" fallback={<Landmark size={17}/>}/>}<span>{item}</span></button>)}</div>
   {bankAliases(searchTerm.trim()||bank).length>0&&<p className="fin-atm-note">Si Google no encuentra cajeros con el nombre del banco, también busca en {bankAliases(searchTerm.trim()||bank).join(' / ')}. Los resultados se identifican como aparezcan en Google.</p>}
   <div className="fin-google-map-tools"><button className="fin-secondary fin-atm-locate" type="button" onClick={locate} disabled={locating||loading||!mapReady}>{locating?<LoaderCircle size={18} className="fin-spin"/>:<LocateFixed size={18}/>}<span>{locating?'Ubicando…':'Usar mi ubicación'}</span></button><span className="fin-google-map-status" aria-live="polite">{mapReady?mapMessage:'Preparando mapa…'}</span></div>
   <p className="fin-atm-note">La ubicación del teléfono solo se comparte con Google al pulsar «Usar mi ubicación».</p>
   {error&&<div className="fin-atm-error" role="alert"><p>{error}</p>{city&&<a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery(bank,searchTerm,city))}`} target="_blank" rel="noopener noreferrer">Ver búsqueda en Google Maps <ExternalLink size={15}/></a>}</div>}
   <div className="fin-google-map-shell"><div ref={mapElement} className="fin-atm-map fin-google-map" role="application" aria-label="Mapa de Google de cajeros automáticos en Colombia"/>
    {!mapReady&&<div className="fin-google-map-loading"><span className="fin-google-map-orbit"><MapPin size={24}/></span><strong>Cargando mapa de Colombia</strong><small>Las ubicaciones aparecerán aquí al buscar</small></div>}
    {selected&&<article className="fin-atm-selected fin-google-place-card" aria-live="polite"><button type="button" className="fin-atm-selected-close" aria-label="Cerrar detalle del cajero" onClick={()=>setSelected(null)}>×</button><span className="fin-google-place-kicker"><MapPin size={14}/> PUNTO SELECCIONADO</span><h3>{selected.displayName?.text||'Cajero automático'}</h3><p>{selected.formattedAddress||'Google no entregó una dirección para este punto.'}</p><a href={mapsDirections(selected)} target="_blank" rel="noopener noreferrer"><Navigation size={17}/> Cómo llegar con Google Maps <ArrowUpRight size={16}/></a></article>}
   </div>
   <div className="fin-google-attribution"><Info size={15}/><span>Mapa y ubicaciones proporcionados por Google Maps. La cobertura y los datos de cada cajero pueden variar.</span></div>
  </div>
  {(places.length>0||error)&&<div className="fin-panel fin-google-results"><div className="fin-atm-results-heading"><div><span className="fin-eyebrow">RESULTADOS DE GOOGLE</span><h3>Cajeros encontrados</h3></div><span>{places.length} {places.length===1?'punto':'puntos'}</span></div>{places.length? <div className="fin-atm-results">{places.map(place=><button type="button" key={place.id} onClick={()=>{setSelected(place);if(place.location){map.current?.panTo({lat:place.location.lat(),lng:place.location.lng()});map.current?.setZoom(16)}}} aria-pressed={selected?.id===place.id}><MapPin size={19}/><span><strong>{place.displayName?.text||'Cajero automático'}</strong><small>{place.formattedAddress||'Dirección no informada por Google'}</small></span><ArrowUpRight size={16}/></button>)}</div>:<div className="fin-google-empty"><span><Search size={18}/></span><p>Prueba otra escritura del banco, su red de cajeros o una ciudad cercana.</p></div>}</div>}
 </section>;
}
