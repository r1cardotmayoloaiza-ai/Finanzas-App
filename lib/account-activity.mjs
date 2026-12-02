export function accountBalances(entries) {
  const totals=new Map();
  for (const entry of entries) totals.set(entry.account_id,(totals.get(entry.account_id)||0n)+BigInt(entry.amount_cop));
  return totals;
}
export function accountOperationAmounts(entries,accountId) {
  const totals=new Map();
  for (const entry of entries) if(entry.account_id===accountId) totals.set(entry.operation_id,(totals.get(entry.operation_id)||0n)+BigInt(entry.amount_cop));
  return totals;
}
export function orderAccountOperations(operations) {
  return [...operations].sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)||b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
}
