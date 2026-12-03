"use client";
import {useState} from 'react';
import {Package} from 'lucide-react';
import {MaterialAssets} from './material-assets';
const format=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
export function PrivateWealth({url,publicKey}:{url:string;publicKey:string;onNavigate?:(view:string)=>void}){
 const [total,setTotal]=useState<bigint|null>(null);
 return <div className="fin-wealth-wrap"><section className="fin-wealth-hero"><div className="fin-wealth-hero-top"><div><span className="fin-wealth-kicker">EL VALOR DE TUS BIENES</span><h2>Tu patrimonio material</h2></div><Package size={28}/></div><div className="fin-wealth-total-row"><div><small>Valor de venta estimado</small><strong className="fin-money">{total===null?'—':format.format(total)}</strong></div></div><p>Una referencia de lo que podrías recibir al vender tus bienes. El precio final depende de su estado y del mercado.</p></section><MaterialAssets url={url} publicKey={publicKey} onTotal={setTotal}/></div>;
}
