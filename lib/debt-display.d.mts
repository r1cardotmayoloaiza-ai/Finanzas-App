export function initialInstallment<T extends {date:string;done:boolean}>(items:T[],today:string):T|null;
export function debtCountdown(date:string,now:number):{expired:boolean;days:number;hours:number;minutes:number;seconds:number}|null;
