import {test} from 'node:test';import assert from 'node:assert/strict';import {budgetSpending} from '../lib/budget-spending.mjs';
test('incluye gastos y compras, resta reversiones y excluye transferencias y pagos',()=>{
 const ops=[{id:'a',kind:'expense',reverses_id:null},{id:'b',kind:'card_purchase',reverses_id:null},{id:'c',kind:'reversal',reverses_id:'old'},{id:'d',kind:'reversal',reverses_id:'payment'}];
 assert.equal(budgetSpending(ops,[{id:'old',kind:'expense'},{id:'payment',kind:'card_payment'}],[{operation_id:'a',amount_cop:-200},{operation_id:'b',amount_cop:-300},{operation_id:'c',amount_cop:80},{operation_id:'d',amount_cop:100}]),420n);
});
test('rechaza reversiones o asientos faltantes',()=>{assert.throws(()=>budgetSpending([{id:'x',kind:'reversal',reverses_id:'missing'}],[],[]));assert.throws(()=>budgetSpending([{id:'x',kind:'expense',reverses_id:null}],[],[]))});
