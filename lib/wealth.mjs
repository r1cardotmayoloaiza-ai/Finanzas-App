// Signed account entries already contain reversals; obligations contain signed principal changes.
export function summarizeWealth(accounts,entries,obligations,obligationEntries){
 const accountKinds=new Map(accounts.map(x=>[x.id,x.kind]));
 let liquid=0n,cards=0n,receivable=0n,payable=0n;
 for(const entry of entries){const kind=accountKinds.get(entry.account_id);if(!kind)throw new Error('Cuenta no encontrada');const amount=BigInt(entry.amount_cop);if(kind==='credit_card')cards+=amount;else liquid+=amount}
 const kinds=new Map(obligations.map(x=>[x.id,x.kind]));
 for(const entry of obligationEntries){const kind=kinds.get(entry.obligation_id);if(!kind)throw new Error('Obligación no encontrada');const amount=BigInt(entry.principal_cop);if(kind==='receivable')receivable+=amount;else if(kind==='payable')payable+=amount;else throw new Error('Tipo de obligación desconocido')}
 return {liquid,cards,receivable,payable};
}
