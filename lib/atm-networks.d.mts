export const SERVIBANCA_PARTICIPANTS: string[];
export const RED_AVAL_BANKS: string[];
export function normalizeAtmText(value: string): string;
export function matchesAtmNetwork(text: string, query: string): boolean;
export function networkForAtmEntity(entity: string): string | null;
