export function summarizeMovements(movements: { date: string; type: string; amount: number }[]): { income: number; expenses: number; chart: { d: string; ingresos: number; gastos: number }[] };
export function applyTransfer<T extends { id: string; type: string; balance: number }>(accounts: T[], transfer: { sourceId: string; destinationId: string; amount: number }): T[];
export function liquidBalance(accounts: { type: string; balance: number }[]): number;
