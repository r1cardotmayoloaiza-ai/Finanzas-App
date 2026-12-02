import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduledDateForMonth,availableForBills} from '../lib/payment-calendar.mjs';
test('los pagos mensuales ajustan días al final de mes y respetan la fecha inicial',()=>{
 assert.equal(scheduledDateForMonth('2024-01-31','monthly','2024-02'),'2024-02-29');
 assert.equal(scheduledDateForMonth('2024-01-31','monthly','2025-02'),'2025-02-28');
 assert.equal(scheduledDateForMonth('2024-01-31','monthly','2023-12'),null);
 assert.equal(scheduledDateForMonth('2024-01-31','once','2024-02'),null);
 assert.equal(scheduledDateForMonth('2024-01-31','once','2024-01'),'2024-01-31');
});
test('disponible actual descuenta reservas y excluye tarjetas y cuentas archivadas',()=>{
 const accounts=[{id:'a',kind:'bank',archived:false},{id:'b',kind:'credit_card',archived:false},{id:'c',kind:'bank',archived:true}];
 assert.equal(availableForBills(accounts,[{account_id:'a',amount_cop:1000},{account_id:'b',amount_cop:-900},{account_id:'c',amount_cop:500}],[{account_id:'a',reserved_cop:250,archived:false}]),750n);
});
