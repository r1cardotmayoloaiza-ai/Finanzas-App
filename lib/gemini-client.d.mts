export class GeminiError extends Error {code:string;status:number;constructor(code:string,status?:number)}
export function geminiMessage(error:unknown):string;
export function generateGeminiJson(apiKey:string,body:unknown,options?:{fetcher?:typeof fetch;timeoutMs?:number;models?:string[]}):Promise<Record<string,unknown>>;
