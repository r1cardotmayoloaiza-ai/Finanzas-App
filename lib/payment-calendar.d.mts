export function scheduledDatesForMonth(start:string,frequency:string,month:string):string[];
export function scheduledDateForMonth(start:string,frequency:string,month:string):string|null;
export function availableForBills(accounts:{id:string;kind:string;archived:boolean}[],entries:{account_id:string;amount_cop:number|string}[],pockets:{account_id:string;reserved_cop:number|string;archived:boolean}[]):bigint;
