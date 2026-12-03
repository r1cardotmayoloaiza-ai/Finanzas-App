import {test} from 'node:test';import assert from 'node:assert/strict';import {savingsByMonth,savingsMonthLabel} from '../lib/savings-months.mjs';
test('agrupa aportes y retiros por mes en hora de Bogotá, incluso en medianoche UTC',()=>{
 const result=savingsByMonth([{kind:'deposit',amount_cop:'50000',created_at:'2026-03-01T02:00:00Z'},{kind:'deposit',amount_cop:30000,created_at:'2026-03-01T05:00:00Z'},{kind:'withdrawal',amount_cop:10000,created_at:'2026-03-20T12:00:00Z'}]);
 assert.deepEqual(result,[{month:'2026-03',deposited:30000n,withdrawn:10000n},{month:'2026-02',deposited:50000n,withdrawn:0n}]);assert.match(savingsMonthLabel('2026-03'),/marzo.*2026/);
});
