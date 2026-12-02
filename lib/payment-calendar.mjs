export function scheduledDateForMonth(start,frequency,month){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 if(month<start.slice(0,7))return null;
 if(frequency==='once')return start.slice(0,7)===month?start:null;
 if(frequency!=='monthly')return null;
 const [year,m]=month.split('-').map(Number),day=Number(start.slice(8,10));
 const last=new Date(Date.UTC(year,m,0)).getUTCDate();
 return `${month}-${String(Math.min(day,last)).padStart(2,'0')}`;
}
export function availableForBills(accounts,entries,pockets){
 const liquid=new Set(accounts.filter(a=>a.kind!=='credit_card'&&!a.archived).map(a=>a.id));
 let total=0n;for(const e of entries)if(liquid.has(e.account_id))total+=BigInt(e.amount_cop);
 for(const p of pockets)if(liquid.has(p.account_id)&&!p.archived)total-=BigInt(p.reserved_cop);
 return total;
}
