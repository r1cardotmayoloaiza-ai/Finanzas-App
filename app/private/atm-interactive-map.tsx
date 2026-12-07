"use client";

import {useEffect,useRef,useState} from 'react';
import type {Map as MapLibreMap,GeoJSONSource} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
type MapApi=typeof import('maplibre-gl');
const SOURCE='fin-atm-points';

function featureCollection(points:Point[]){return {type:'FeatureCollection' as const,features:points.map(point=>({type:'Feature' as const,geometry:{type:'Point' as const,coordinates:[point.lon,point.lat]},properties:{id:point.id}}))}}

export function AtmInteractiveMap({position,points,onSelect,onMapError,mapGestureMode}:{position:{lat:number;lon:number};points:Point[];onSelect:(point:Point)=>void;onMapError:(message:string)=>void;mapGestureMode:boolean}){
 const element=useRef<HTMLDivElement>(null);
 const map=useRef<MapLibreMap|null>(null);
 const api=useRef<MapApi|null>(null);
 const [ready,setReady]=useState(false);
 const select=useRef(onSelect);
 const reportError=useRef(onMapError);
 const pointsRef=useRef(points);pointsRef.current=points;
 useEffect(()=>{select.current=onSelect},[onSelect]);
 useEffect(()=>{reportError.current=onMapError},[onMapError]);

 useEffect(()=>{
  let mounted=true;let loaded=false;let timeout:ReturnType<typeof setTimeout>|undefined;let attributionObserver:MutationObserver|undefined;
  void import('maplibre-gl').then(module=>{
   if(!mounted||!element.current)return;
   api.current=module;
   setReady(false);
   module.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs',import.meta.url).toString());
   const instance=new module.Map({container:element.current,style:'https://tiles.openfreemap.org/styles/fiord',transformStyle:(_previousStyle,nextStyle)=>{for(const source of Object.values(nextStyle.sources??{})){if('attribution'in source&&typeof source.attribution==='string')source.attribution=source.attribution.replace(/(?:<a[^>]*>)?\s*OpenFreeMap\s*(?:<\/a>)?/gi,'').trim()}return nextStyle},center:[position.lon,position.lat],zoom:15,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,dragPan:true,touchZoomRotate:true,cooperativeGestures:true});
   instance.addControl(new module.AttributionControl({compact:true}),'bottom-right');
   instance.addControl(new module.NavigationControl({showCompass:false,visualizePitch:false}),'top-right');
   instance.addControl(new module.GeolocateControl({positionOptions:{enableHighAccuracy:true},trackUserLocation:true}),'top-right');
   instance.on('load',()=>{
    loaded=true;if(timeout)clearTimeout(timeout);instance.resize();
    const attribution=instance.getContainer().querySelector<HTMLDetailsElement>('.maplibregl-ctrl-attrib');if(attribution){attribution.open=false;attribution.classList.remove('maplibregl-compact-show');const inner=attribution.querySelector('.maplibregl-ctrl-attrib-inner');if(inner){const removeOptionalBrand=()=>{inner.querySelectorAll('a').forEach(link=>{if(/openfreemap/i.test(link.textContent||''))link.remove()});const walker=document.createTreeWalker(inner,NodeFilter.SHOW_TEXT);let node:Node|null;while((node=walker.nextNode())){const current=node.nodeValue||'';const cleaned=current.replace(/OpenFreeMap\s*/gi,'');if(cleaned!==current)node.nodeValue=cleaned}};attributionObserver=new MutationObserver(removeOptionalBrand);attributionObserver.observe(inner,{childList:true,subtree:true});removeOptionalBrand()}}
    instance.addSource(SOURCE,{type:'geojson',data:featureCollection(pointsRef.current),cluster:true,clusterMaxZoom:13,clusterRadius:48});
    instance.addLayer({id:'fin-atm-clusters',type:'circle',source:SOURCE,filter:['has','point_count'],paint:{'circle-color':['step',['get','point_count'],'#16c6a6',20,'#1789dd',100,'#2464e8'],'circle-radius':['step',['get','point_count'],20,20,25,100,31],'circle-stroke-color':'#d9fff7','circle-stroke-width':2,'circle-opacity':0.96}});
    instance.addLayer({id:'fin-atm-cluster-count',type:'symbol',source:SOURCE,filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-font':['Open Sans Bold','Arial Unicode MS Bold'],'text-size':13},paint:{'text-color':'#ffffff'}});
    instance.addLayer({id:'fin-atm-point',type:'circle',source:SOURCE,filter:['!', ['has','point_count']],paint:{'circle-color':'#11c9ad','circle-radius':9,'circle-stroke-color':'#f4fffd','circle-stroke-width':2,'circle-opacity':0.98}});
    instance.on('click','fin-atm-clusters',event=>{
     const feature=event.features?.[0];if(!feature)return;
     const clusterId=feature.properties?.cluster_id;const coordinates=(feature.geometry as GeoJSON.Point).coordinates as [number,number];
     const source=instance.getSource(SOURCE) as GeoJSONSource|undefined;if(clusterId===undefined||!source?.getClusterExpansionZoom)return;
     void source.getClusterExpansionZoom(Number(clusterId)).then(zoom=>instance.easeTo({center:coordinates,zoom,duration:420})).catch(()=>{});
    });
    instance.on('click','fin-atm-point',event=>{
     const id=String(event.features?.[0]?.properties?.id||'');const point=pointsRef.current.find(item=>item.id===id);if(point)select.current(point);
    });
    for(const layer of ['fin-atm-clusters','fin-atm-point']){
     instance.on('mouseenter',layer,()=>{instance.getCanvas().style.cursor='pointer'});
     instance.on('mouseleave',layer,()=>{instance.getCanvas().style.cursor=''});
    }
    map.current=instance;setReady(true);reportError.current('');
   });
   instance.on('error',event=>{if(!loaded&&event.error)reportError.current('No cargaron los datos del mapa. Comprueba la conexión e inténtalo otra vez.')});
   map.current=instance;
   timeout=setTimeout(()=>{if(!loaded)reportError.current('El mapa está tardando demasiado en cargar. Puedes abrir esta zona en Google Maps.')},18000);
  }).catch(()=>reportError.current('No se pudo iniciar el mapa en este dispositivo. Puedes abrir esta zona en Google Maps.'));
  return()=>{mounted=false;if(timeout)clearTimeout(timeout);attributionObserver?.disconnect();setReady(false);map.current?.remove();map.current=null;api.current=null};
 },[position.lat,position.lon]);

 useEffect(()=>{
  if(!ready||!map.current)return;
  if(mapGestureMode)map.current.cooperativeGestures.disable();
  else map.current.cooperativeGestures.enable();
 },[mapGestureMode,ready]);

 useEffect(()=>{
  const instance=map.current;if(!instance||!ready)return;
  const source=instance.getSource(SOURCE) as GeoJSONSource|undefined;if(!source)return;
  source.setData(featureCollection(points));
  if(points.length){
   const currentBounds=instance.getBounds();const allVisible=points.every(point=>currentBounds.contains([point.lon,point.lat]));
   if(!allVisible){
    const MapLibre=api.current;if(!MapLibre)return;
    const bounds=new MapLibre.LngLatBounds();
    points.forEach(point=>bounds.extend([point.lon,point.lat]));
    instance.fitBounds(bounds,{padding:{top:64,right:56,bottom:64,left:56},maxZoom:14,duration:500});
   }
  }
 },[points,position,ready]);

 return <div ref={element} className="fin-atm-map" aria-label="Mapa interactivo de cajeros"/>;
}
