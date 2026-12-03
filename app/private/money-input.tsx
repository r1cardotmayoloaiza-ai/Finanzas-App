"use client";
import {useState} from 'react';

type Props={name:string;defaultValue?:string|number;min?:string;max?:string;step?:string;required?:boolean;inputMode?:string};
export function formatPesos(value:string){return value.replace(/\D/g,'').replace(/^0+(?=\d)/,'').replace(/\B(?=(\d{3})+(?!\d))/g,'.')}
export function MoneyInput({name,defaultValue='',min,max,required}:Props){
 const [digits,setDigits]=useState(String(defaultValue).replace(/\D/g,''));
 return <><input type="text" inputMode="numeric" autoComplete="off" required={required} value={formatPesos(digits)} onChange={e=>{const el=e.currentTarget;const before=el.value.slice(0,el.selectionStart??el.value.length).replace(/\D/g,'').length;const raw=el.value.replace(/\D/g,'').replace(/^0+(?=\d)/,'');setDigits(raw);const n=Number(raw);el.setCustomValidity(raw&&((min!==undefined&&n<Number(min))||(max!==undefined&&n>Number(max))||!Number.isSafeInteger(n))?'Revisa el valor permitido.':'');requestAnimationFrame(()=>{let count=0,pos=0;const text=el.value;while(pos<text.length&&count<before){if(/\d/.test(text[pos]))count++;pos++}el.setSelectionRange(pos,pos)})}}/><input type="hidden" name={name} value={digits}/></>;
}
