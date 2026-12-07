export type DebtPlanRow = { number:number; capital:number; interest:number; total:number; remaining:number };
export function monthlyRate(input:{type:string;rate:number;periodsPerYear?:number}):number;
export function amortization(input:{principal:number;months:number;monthlyInterest:number;method:string}):DebtPlanRow[];
export function extraPaymentScenario(input:{principal:number;months:number;monthlyInterest:number;extraPerMonth:number}):{baseline:DebtPlanRow[];scenario:DebtPlanRow[];baselineInterest:number;scenarioInterest:number;estimatedInterestSaved:number;monthsSaved:number};
