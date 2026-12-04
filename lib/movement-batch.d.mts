export function saveMovementBatch<T extends {saved:boolean}>(items:T[], post:(item:T)=>PromiseLike<{error:unknown}>, onSaved:(count:number)=>void):Promise<void>;
