import {test} from 'node:test';import assert from 'node:assert/strict';import {financialSimulation as f} from '../lib/financial-simulation.mjs';
const p={principal:1000,contribution:100,rate:10,periods:2};
test('ahorro, interés simple y compuesto con aportes',()=>{assert.equal(f('savings',p),1200);assert.equal(f('simple',p),1200);assert.ok(Math.abs(f('compound',p)-1420)<1e-8)});
test('cuotas sin interés, rentabilidad y plazo de meta',()=>{assert.equal(f('loan',{...p,rate:0}),500);assert.equal(f('yield',{...p,contribution:1200}),20);assert.equal(f('goal',{...p,rate:1350}),4)});
test('rechaza amortización insuficiente y valores inválidos',()=>{assert.throws(()=>f('debt',{...p,contribution:100}));assert.throws(()=>f('loan',{...p,periods:0}));assert.throws(()=>f('savings',{...p,principal:-1}))});
