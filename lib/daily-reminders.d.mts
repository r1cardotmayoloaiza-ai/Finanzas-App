export type ReminderSlot = 'morning'|'midmorning'|'midday'|'afternoon'|'lateafternoon'|'evening'|'night';
export const dailyMessages: Record<ReminderSlot,string[]>;
export function dailyMessage(date:string,slot:ReminderSlot,name?:string):string;
