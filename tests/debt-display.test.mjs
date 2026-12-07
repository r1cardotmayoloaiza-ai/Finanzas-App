import test from 'node:test';
import assert from 'node:assert/strict';
import {initialInstallment,debtCountdown} from '../lib/debt-display.mjs';
test('muestra la cuota del mes y conserva su estado',()=>{const items=[{date:'2026-11-20',done:false},{date:'2026-12-20',done:true},{date:'2027-01-20',done:false}];assert.equal(initialInstallment(items,'2026-12-03'),items[1]);assert.equal(initialInstallment(items,'2026-10-03'),items[0]);assert.equal(initialInstallment([],'2026-10-03'),null)});
test('el contador termina al finalizar el día en Bogotá',()=>{let x=debtCountdown('2026-12-20',Date.parse('2026-12-21T04:59:49Z'));assert.deepEqual(x,{expired:false,days:0,hours:0,minutes:0,seconds:10});assert.equal(debtCountdown('2026-12-20',Date.parse('2026-12-21T05:00:00Z')).expired,true);assert.equal(debtCountdown('x',0),null)});
