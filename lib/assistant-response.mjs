const kinds=new Set(['expense','income','contact_payment','calendar','budget','goals','debts','savings','movements']);
export function sanitizeAssistantResponse(data){
 if(!data||typeof data!=='object'||typeof data.reply!=='string'||!data.reply.trim())return null;
 const result={reply:data.reply.trim().slice(0,4000),action:null};
 const a=data.action;
 if(a&&typeof a==='object'&&kinds.has(a.kind)){
  const amount=Number(a.amount);result.action={kind:a.kind,amount:Number.isSafeInteger(amount)&&amount>0&&amount<=9000000000000?amount:null,description:typeof a.description==='string'?a.description.trim().slice(0,120):''};
 }
 return result;
}
