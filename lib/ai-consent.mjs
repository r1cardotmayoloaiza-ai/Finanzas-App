export function hasProcessingConsent(body){
 return body!==null&&typeof body==='object'&&!Array.isArray(body)&&body.consentToProcessing===true;
}
