import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountBalances,accountOperationAmounts,orderAccountOperations} from '../lib/account-activity.mjs';

test('los saldos y movimientos respetan cada lado de transferencias y reversiones',()=>{
 const entries=[{account_id:'a',operation_id:'opening',amount_cop:1000},{account_id:'a',operation_id:'transfer',amount_cop:-300},{account_id:'b',operation_id:'transfer',amount_cop:300},{account_id:'a',operation_id:'reverse',amount_cop:300},{account_id:'b',operation_id:'reverse',amount_cop:-300}];
 assert.equal(accountBalances(entries).get('a'),1000n);assert.equal(accountBalances(entries).get('b'),0n);
 assert.equal(accountOperationAmounts(entries,'a').get('transfer'),-300n);assert.equal(accountOperationAmounts(entries,'b').get('transfer'),300n);
 assert.equal(accountOperationAmounts(entries,'a').get('reverse'),300n);assert.equal(accountOperationAmounts(entries,'b').get('reverse'),-300n);
});
test('el historial conserva el orden por fecha y hora de registro',()=>{
 const operations=[{id:'a',occurred_on:'2026-01-02',created_at:'2026-01-02T09:00:00Z'},{id:'b',occurred_on:'2026-01-01',created_at:'2026-01-03T09:00:00Z'},{id:'c',occurred_on:'2026-01-02',created_at:'2026-01-02T10:00:00Z'}];
 assert.deepEqual(orderAccountOperations(operations).map(x=>x.id),['c','a','b']);
});
