export function savingsByMonth(events:{created_at:string;amount_cop:number|string;kind:'deposit'|'withdrawal'}[]):{month:string;deposited:bigint;withdrawn:bigint}[];
export function savingsMonthLabel(month:string):string;
