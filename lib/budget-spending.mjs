// Only expenses and card purchases affect spending; reversals retain their signed entries.
export function budgetSpending(operations,originals,entries){
 const originalKinds=new Map(originals.map(row=>[row.id,row.kind]));
 const eligible=new Set();
 for(const op of operations){
  if(op.kind==='expense'||op.kind==='card_purchase')eligible.add(op.id);
  else if(op.kind==='reversal'){
   if(!op.reverses_id||!originalKinds.has(op.reverses_id))throw new Error('No se pudo comprobar una reversión');
   if(['expense','card_purchase'].includes(originalKinds.get(op.reverses_id)))eligible.add(op.id);
  }
 }
 const seen=new Set();let total=0n;
 for(const entry of entries)if(eligible.has(entry.operation_id)){total-=BigInt(entry.amount_cop);seen.add(entry.operation_id)}
 for(const id of eligible)if(!seen.has(id))throw new Error('Faltan registros para calcular los gastos');
 return total;
}
