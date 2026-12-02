import {test} from 'node:test';import assert from 'node:assert/strict';import {summarizeWealth} from '../lib/wealth.mjs';
test('separa tarjetas, efectivo y obligaciones, incluyendo reversiones firmadas',()=>{
 const result=summarizeWealth([{id:'bank',kind:'bank'},{id:'card',kind:'credit_card'}],[{account_id:'bank',amount_cop:1000000},{account_id:'bank',amount_cop:-50000},{account_id:'card',amount_cop:-200000},{account_id:'card',amount_cop:50000}],[{id:'r',kind:'receivable'},{id:'p',kind:'payable'}],[{obligation_id:'r',principal_cop:100000},{obligation_id:'p',principal_cop:300000},{obligation_id:'p',principal_cop:-50000}]);
 assert.deepEqual(result,{liquid:950000n,cards:-150000n,receivable:100000n,payable:250000n});assert.equal(result.liquid+result.cards+result.receivable-result.payable,650000n);
});
test('rechaza referencias inexistentes en vez de presentar datos incompletos',()=>{assert.throws(()=>summarizeWealth([],[{account_id:'x',amount_cop:1}],[],[]));assert.throws(()=>summarizeWealth([],[],[],[{obligation_id:'x',principal_cop:1}]))});
