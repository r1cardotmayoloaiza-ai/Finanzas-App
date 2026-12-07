type Entry={account_id:string;operation_id:string;amount_cop:number};
type Operation={id:string;occurred_on:string;created_at:string};
export function accountBalances(entries:Entry[]):Map<string,bigint>;
export function accountOperationAmounts(entries:Entry[],accountId:string):Map<string,bigint>;
export function orderAccountOperations<T extends Operation>(operations:T[]):T[];
