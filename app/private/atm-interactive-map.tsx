"use client";

import {useEffect,useRef,useState} from 'react';
import type {Map as MapLibreMap} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
type MapApi=typeof import('maplibre-gl');

export function AtmInteractiveMap({position,points,onSelect,onMapError}:{position:{lat:number;lon:number};points:Point[];onSelect:(point:Point)=>void;onMapError:(message:string)=>void}){
 const element=useRef<HTMLDivElement>(null);
 const map=useRef<MapLibreMap|null>(null);
 const api=useRef<MapApi|null>(null);
 const markers=useRef<InstanceType<MapApi['Marker']>[]>([]);
 const [ready,setReady]=useState(false);
 const select=useRef(onSelect);
 const reportError=useRef(onMapError);
 useEffect(()=>{select.current=onSelect},[onSelect]);
 useEffect(()=>{reportError.current=onMapError},[onMapError]);

 useEffect(()=>{
  let mounted=true;let loaded=false;let timeout:ReturnType<typeof setTimeout>|undefined;
  void import('maplibre-gl').then(module=>{
   if(!mounted||!element.current)return;
   api.current=module;
   setReady(false);
   module.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs',import.meta.url).toString());
   const instance=new module.Map({
    container:element.current,
    style:'https://tiles.openfreemap.org/styles/fiord',
    center:[position.lon,position.lat],
    zoom:15,
    attributionControl:{compact:true},
    dragRotate:false,
    pitchWithRotate:false,
    touchPitch:false,
    dragPan:true,
    touchZoomRotate:true,
    cooperativeGestures:false,
   });
   instance.addControl(new module.NavigationControl({showCompass:false,visualizePitch:false}),'top-right');
   instance.addControl(new module.GeolocateControl({positionOptions:{enableHighAccuracy:true},trackUserLocation:true}),'top-right');
   instance.on('load',()=>{loaded=true;if(timeout)clearTimeout(timeout);instance.resize();setReady(true);reportError.current('')});
   instance.on('error',event=>{if(!loaded&&event.error)reportError.current('No cargaron los datos del mapa. Comprueba la conexión e inténtalo otra vez.')});
   map.current=instance;
   timeout=setTimeout(()=>{if(!loaded)reportError.current('El mapa está tardando demasiado en cargar. Puedes abrir esta zona en Google Maps.')},18000);
  }).catch(()=>reportError.current('No se pudo iniciar el mapa en este dispositivo. Puedes abrir esta zona en Google Maps.'));
  return()=>{mounted=false;if(timeout)clearTimeout(timeout);setReady(false);markers.current.forEach(marker=>marker.remove());markers.current=[];map.current?.remove();map.current=null;api.current=null};
 },[position.lat,position.lon]);

 useEffect(()=>{
  const instance=map.current;
  if(!instance||!api.current||!ready)return;
  const maplibre=api.current;
  markers.current.forEach(marker=>marker.remove());
  markers.current=[];
  points.forEach(point=>{
   const marker=document.createElement('button');
   marker.type='button';
   marker.className='fin-atm-map-marker';
   marker.setAttribute('aria-label',`Ver ${point.tags.name||point.tags.operator||point.tags.brand||'cajero automático'}`);
   marker.title=point.tags.name||point.tags.operator||point.tags.brand||'Cajero automático';
   marker.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="M8 7h8v5H8zM8 16h3m2 0h3"/></svg>';
   marker.addEventListener('click',()=>select.current(point));
   markers.current.push(new maplibre.Marker({element:marker,anchor:'bottom'}).setLngLat([point.lon,point.lat]).addTo(instance));
  });
  if(points.length){
   const currentBounds=instance.getBounds();
   const allVisible=points.every(point=>currentBounds.contains([point.lon,point.lat]));
   if(!allVisible){
    const bounds=new maplibre.LngLatBounds();
    points.forEach(point=>bounds.extend([point.lon,point.lat]));
    instance.fitBounds(bounds,{padding:{top:64,right:56,bottom:64,left:56},maxZoom:14,duration:500});
   }
  }
 },[points,position,ready]);

 return <div ref={element} className="fin-atm-map" aria-label="Mapa interactivo de cajeros"/>;
}
