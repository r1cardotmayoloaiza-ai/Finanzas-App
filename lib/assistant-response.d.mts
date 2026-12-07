export type AssistantAction={kind:'expense'|'income'|'contact_payment'|'calendar'|'budget'|'goals'|'debts'|'savings'|'movements';amount:number|null;description:string};
export function sanitizeAssistantResponse(data:unknown):{reply:string;action:AssistantAction|null}|null;
