const bogotaMonth = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit'});
export function savingsByMonth(events){
 const grouped=new Map();
 for(const event of events){
  const date=new Date(event.created_at);if(!Number.isFinite(date.getTime()))continue;
  const parts=bogotaMonth.formatToParts(date),year=parts.find(p=>p.type==='year')?.value,month=parts.find(p=>p.type==='month')?.value;if(!year||!month)continue;
  const key=`${year}-${month}`,value=BigInt(event.amount_cop),item=grouped.get(key)||{month:key,deposited:0n,withdrawn:0n};
  if(event.kind==='deposit')item.deposited+=value;else if(event.kind==='withdrawal')item.withdrawn+=value;else continue;
  grouped.set(key,item);
 }
 return [...grouped.values()].sort((a,b)=>b.month.localeCompare(a.month));
}
export function savingsMonthLabel(month){const [year,number]=month.split('-').map(Number);return new Intl.DateTimeFormat('es-CO',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,number-1,1)))}
