import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert/strict';
import { summarizeMovements, applyTransfer, liquidBalance } from '../lib/financial.mjs';
import { throws, strictEqual } from 'node:assert/strict';

test('accumulates actual movements chronologically and excludes transfers', () => {
  const result = summarizeMovements([
    { date: '2026-11-03', type: 'expense', amount: 35000 },
    { date: '2026-11-01', type: 'income', amount: 100000 },
    { date: '2026-11-03', type: 'expense', amount: 5000 },
    { date: '2026-11-02', type: 'transfer', amount: 20000 },
  ]);
  deepStrictEqual(result, { income: 100000, expenses: 40000, chart: [
    { d: '2026-11-01', ingresos: 100000, gastos: 0 },
    { d: '2026-11-03', ingresos: 100000, gastos: 40000 },
  ] });
});

test('transfers preserve total cash without mutating original accounts', () => {
  const accounts = [{ id: 'a', type: 'Bancaria', balance: 100000 }, { id: 'b', type: 'Efectivo', balance: 20000 }, { id: 'c', type: 'Tarjeta', balance: -30000 }];
  const result = applyTransfer(accounts, { sourceId: 'a', destinationId: 'b', amount: 35000 });
  deepStrictEqual(result.map(a => a.balance), [65000, 55000, -30000]);
  strictEqual(liquidBalance(result), 120000);
  strictEqual(accounts[0].balance, 100000);
  throws(() => applyTransfer(accounts, { sourceId: 'a', destinationId: 'a', amount: 1 }));
  throws(() => applyTransfer(accounts, { sourceId: 'a', destinationId: 'c', amount: 1 }));
  throws(() => applyTransfer(accounts, { sourceId: 'a', destinationId: 'b', amount: 1.5 }));
});

test('ignores invalid amounts and handles an empty period', () => {
  deepStrictEqual(summarizeMovements([{ date: '2026-01-01', type: 'expense', amount: -1 }, { date: '2026-01-01', type: 'income', amount: 1.5 }]), { income: 0, expenses: 0, chart: [] });
});
