import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { monthlyRate, amortization, progress } from '../lib/debt-calculations.mjs';
test('conversión efectiva anual y nominal con capitalización explícita',()=>{
 assert.ok(Math.abs(monthlyRate({type:'effective_annual',rate:Math.pow(1.01,12)-1})-.01)<1e-12);
 assert.ok(Math.abs(monthlyRate({type:'nominal_annual',rate:.12,periodsPerYear:12})-.01)<1e-12);
 assert.throws(()=>monthlyRate({type:'nominal_annual',rate:.12}));
 assert.throws(()=>monthlyRate({type:'none',rate:.01}));
});
test('amortización sin interés, cuota fija y capital constante concilian',()=>{
 for(const opts of [{principal:1001,months:12,monthlyInterest:0,method:'fixed_payment'},{principal:1000000,months:12,monthlyInterest:.02,method:'fixed_payment'},{principal:1000000,months:12,monthlyInterest:.02,method:'fixed_principal'}]) {
  const rows=amortization(opts); assert.equal(rows.at(-1).remaining,0); assert.equal(rows.reduce((s,x)=>s+x.capital,0),opts.principal);
  assert.ok(rows.every(x=>x.total===x.capital+x.interest && x.remaining>=0));
 }
 assert.throws(()=>amortization({principal:100,months:0,monthlyInterest:0,method:'fixed_payment'}));
});
test('progreso se calcula solo a partir del capital',()=>{
 assert.deepEqual(progress(10000000,6000000),{paid:4000000,paidPercent:40,pendingPercent:60});
 assert.throws(()=>progress(100,101));
});

test('un abono adicional reduce plazo e intereses sin modificar el escenario base', async()=>{
 const {extraPaymentScenario}=await import('../lib/debt-calculations.mjs');
 const result=extraPaymentScenario({principal:1000000,months:12,monthlyInterest:.02,extraPerMonth:30000});
 assert.ok(result.monthsSaved>0);assert.ok(result.estimatedInterestSaved>0);
 assert.equal(result.scenario.at(-1).remaining,0);
 assert.equal(result.scenario.reduce((s,x)=>s+x.capital,0),1000000);
 const none=extraPaymentScenario({principal:1200000,months:12,monthlyInterest:0,extraPerMonth:0});
 assert.equal(none.monthsSaved,0);assert.equal(none.estimatedInterestSaved,0);
 assert.throws(()=>extraPaymentScenario({principal:100,months:12,monthlyInterest:0,extraPerMonth:-1}));
});
