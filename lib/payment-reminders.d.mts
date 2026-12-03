export const REMINDER_OFFSETS: number[];
export function addDays(date:string,days:number):string;
export function remindersForDay(payment:{starts_on:string;frequency:string;archived:boolean},day:string):{due:string;offset:number}[];
export function allowedPushEndpoint(endpoint:string):boolean;
