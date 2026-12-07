export type PlanningAccount={id:string;liquid:boolean;balance:number};
export type Reserve={id:string;amount:number};
export type Commitment={id:string;amount:number;paid:number;due:string};
export type Allocation={reserveId:string;commitmentId:string;amount:number};
export function calculateAvailable(input:{accounts:PlanningAccount[];reserves:Reserve[];commitments:Commitment[];allocations?:Allocation[];asOf:string;horizon:string}):{liquid:number;reserved:number;pending:number;covered:number;uncovered:number;available:number;asOf:string;horizon:string;accounts:PlanningAccount[];commitments:(Commitment&{remaining:number})[]};
export function projectCash(input:{opening:number;events:{date:string;kind:'expected_income'|'commitment';amount:number;paid?:boolean}[];asOf:string;horizon:string}):{opening:number;projected:number;events:{date:string;balance:number;kind:string;amount:number}[];deficit:{date:string;balance:number;kind:string;amount:number}[]};
export function salesProgress(input:{target:number;sales:{date:string;amount:number;status:'collected'|'credit'|'returned'|'cancelled'}[];start:string;end:string;asOf:string;workingDays:number[];holidays?:string[]}):{total:number;target:number;percentage:number|null;remaining:number;businessDays:number;dailyNeeded:number|null};
