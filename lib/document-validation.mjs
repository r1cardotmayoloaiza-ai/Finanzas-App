// Basic size and signature check; this does not scan for malware or prove a file is safe.
export const MAX_DOCUMENT_BYTES=5*1024*1024;
const starts=(bytes,signature)=>signature.every((value,index)=>bytes[index]===value);
export function validateDocument(bytes,declaredType){
 if(!(bytes instanceof Uint8Array)||bytes.length===0||bytes.length>MAX_DOCUMENT_BYTES)throw new Error('El archivo debe tener entre 1 byte y 5 MiB.');
 const png=bytes.length>=33&&starts(bytes,[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00,0x00,0x00,0x0d,0x49,0x48,0x44,0x52]);
 const jpeg=bytes.length>=5&&starts(bytes,[0xff,0xd8,0xff])&&bytes[bytes.length-2]===0xff&&bytes[bytes.length-1]===0xd9;
 const tail=bytes.subarray(Math.max(0,bytes.length-1024));
 const eof=Array.from({length:Math.max(0,tail.length-4)},(_,i)=>i).some(i=>starts(tail.subarray(i),[0x25,0x25,0x45,0x4f,0x46]));
 const pdf=bytes.length>=10&&starts(bytes,[0x25,0x50,0x44,0x46,0x2d])&&eof;
 const type=png?'image/png':jpeg?'image/jpeg':pdf?'application/pdf':null;
 if(!type||type!==declaredType)throw new Error('El formato del archivo no coincide o no está permitido.');
 return {type,size:bytes.length};
}
