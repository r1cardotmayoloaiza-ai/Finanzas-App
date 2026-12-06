"use client";
import {useEffect,useRef,useState} from 'react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
export function AtmInteractiveMap({position,points,onSelect}:{position:{lat:number;lon:number};points:Point[];onSelect:(point:Point)=>void}){
 const element=useRef<HTMLDivElement>(null);const map=useRef<Leaflet.Map|null>(null);const markers=useRef<Leaflet.LayerGroup|null>(null);const [ready,setReady]=useState(0);
 useEffect(()=>{let mounted=true;void import('leaflet').then(L=>{if(!mounted||!element.current)return;const instance=L.map(element.current,{zoomControl:true}).setView([position.lat,position.lon],14);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(instance);markers.current=L.layerGroup().addTo(instance);map.current=instance;setReady(n=>n+1)});return()=>{mounted=false;map.current?.remove();map.current=null;markers.current=null}},[position]);
 useEffect(()=>{let active=true;void import('leaflet').then(L=>{if(!active||!markers.current)return;markers.current.clearLayers();L.circleMarker([position.lat,position.lon],{radius:7,color:'#fff',fillColor:'#2469ef',fillOpacity:1,weight:3}).addTo(markers.current);points.forEach(p=>{const marker=L.marker([p.lat,p.lon],{icon:L.divIcon({className:'fin-atm-map-marker',html:'<span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="3" width="14" height="18" rx="2" stroke="white" stroke-width="1.7"/><path d="M8 7h8v5H8zM8 16h3m2 0h3" stroke="white" stroke-width="1.5" stroke-linecap="round"/></svg></span>',iconSize:[40,46],iconAnchor:[20,40]}),title:p.tags.name||p.tags.operator||p.tags.brand||'Cajero'});marker.on('click',()=>onSelect(p));marker.addTo(markers.current!)});});return()=>{active=false}},[points,position,onSelect,ready]);
 return <div ref={element} className="fin-atm-map" aria-label="Mapa interactivo de cajeros"/>;
}
