"use client";

import {useEffect,useRef,useState} from 'react';
import type {Map as MapLibreMap} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
type MapApi=typeof import('maplibre-gl');

export function AtmInteractiveMap({position,points,onSelect}:{position:{lat:number;lon:number};points:Point[];onSelect:(point:Point)=>void}){
 const element=useRef<HTMLDivElement>(null);
 const map=useRef<MapLibreMap|null>(null);
 const api=useRef<MapApi|null>(null);
 const markers=useRef<InstanceType<MapApi['Marker']>[]>([]);
 const [ready,setReady]=useState(false);
 const select=useRef(onSelect);
 useEffect(()=>{select.current=onSelect},[onSelect]);

 useEffect(()=>{
  let mounted=true;
  void import('maplibre-gl').then(module=>{
   if(!mounted||!element.current)return;
   api.current=module;
   setReady(false);
   const instance=new module.Map({
    container:element.current,
    style:'https://tiles.openfreemap.org/styles/fiord',
    center:[position.lon,position.lat],
    zoom:15,
    attributionControl:{compact:true},
    dragRotate:false,
    pitchWithRotate:false,
    touchPitch:false,
    cooperativeGestures:true,
   });
   instance.addControl(new module.NavigationControl({showCompass:false,visualizePitch:false}),'top-right');
   instance.addControl(new module.GeolocateControl({positionOptions:{enableHighAccuracy:true},trackUserLocation:true}),'top-right');
   instance.on('load',()=>{instance.resize();setReady(true)});
   map.current=instance;
  }).catch(()=>{});
  return()=>{mounted=false;setReady(false);markers.current.forEach(marker=>marker.remove());markers.current=[];map.current?.remove();map.current=null;api.current=null};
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
 },[points,position,ready]);

 return <div ref={element} className="fin-atm-map" aria-label="Mapa interactivo de cajeros"/>;
}
