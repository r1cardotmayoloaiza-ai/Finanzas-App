export function scheduledDatesForMonth(start,frequency,month){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<start.slice(0,7))return [];
 if(frequency==='once')return start.slice(0,7)===month?[start]:[];
 const [year,m]=month.split('-').map(Number),last=new Date(Date.UTC(year,m,0)).getUTCDate();
 if(frequency==='monthly')return [`${month}-${String(Math.min(Number(start.slice(8,10)),last)).padStart(2,'0')}`];
 const interval=frequency==='weekly'?7:frequency==='fortnightly'?15:0;if(!interval)return [];
 const base=Date.parse(`${start}T00:00:00Z`);if(!Number.isFinite(base))return [];
 const out=[];for(let d=1;d<=last;d++){const date=`${month}-${String(d).padStart(2,'0')}`,days=(Date.parse(`${date}T00:00:00Z`)-base)/86400000;if(days>=0&&days%interval===0)out.push(date)}return out;
}
export function scheduledDateForMonth(start,frequency,month){return scheduledDatesForMonth(start,frequency,month)[0]||null}
export function availableForBills(accounts,entries,pockets){
 const liquid=new Set(accounts.filter(a=>a.kind!=='credit_card'&&!a.archived).map(a=>a.id));
 let total=0n;for(const e of entries)if(liquid.has(e.account_id))total+=BigInt(e.amount_cop);
 for(const p of pockets)if(liquid.has(p.account_id)&&!p.archived)total-=BigInt(p.reserved_cop);
 return total;
}
