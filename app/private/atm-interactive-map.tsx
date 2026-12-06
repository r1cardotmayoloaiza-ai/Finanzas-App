"use client";
import {useEffect,useRef} from 'react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
type Point={id:string;lat:number;lon:number;tags:Record<string,string>};
export function AtmInteractiveMap({position,points,onSelect}:{position:{lat:number;lon:number};points:Point[];onSelect:(point:Point)=>void}){
 const element=useRef<HTMLDivElement>(null);const map=useRef<Leaflet.Map|null>(null);const markers=useRef<Leaflet.LayerGroup|null>(null);
 useEffect(()=>{let mounted=true;void import('leaflet').then(L=>{if(!mounted||!element.current)return;const instance=L.map(element.current,{zoomControl:true}).setView([position.lat,position.lon],14);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(instance);markers.current=L.layerGroup().addTo(instance);map.current=instance});return()=>{mounted=false;map.current?.remove();map.current=null;markers.current=null}},[position]);
 useEffect(()=>{let active=true;void import('leaflet').then(L=>{if(!active||!markers.current)return;markers.current.clearLayers();L.circleMarker([position.lat,position.lon],{radius:7,color:'#fff',fillColor:'#2469ef',fillOpacity:1,weight:3}).addTo(markers.current);points.forEach(p=>{const marker=L.circleMarker([p.lat,p.lon],{radius:9,color:'#fff',fillColor:'#05a982',fillOpacity:1,weight:3});marker.bindTooltip(p.tags.name||p.tags.operator||p.tags.brand||'Cajero');marker.on('click',()=>onSelect(p));marker.addTo(markers.current!)});});return()=>{active=false}},[points,position,onSelect]);
 return <div ref={element} className="fin-atm-map" aria-label="Mapa interactivo de cajeros"/>;
}
