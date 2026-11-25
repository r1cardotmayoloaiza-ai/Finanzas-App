import { test } from 'node:test';
import { deepStrictEqual, throws } from 'node:assert/strict';
import { debtPayment, availableFunds } from '../lib/ledger.mjs';

test('separates principal and interest for a debt payment', () => {
  deepStrictEqual(debtPayment({ principalOutstanding: 8000000, principal: 400000, interest: 100000 }), { principalOutstanding: 7600000, cashOut: 500000, interestExpense: 100000, feesExpense: 0 });
  throws(() => debtPayment({ principalOutstanding: 100, principal: 101, interest: 0 }));
  throws(() => debtPayment({ principalOutstanding: 100, principal: 0.5, interest: 0 }));
});

test('subtracts reservations and pending commitments once', () => {
  deepStrictEqual(availableFunds({ liquid: 1000000, reserved: 300000, pendingCommitments: 200000 }), { liquid: 1000000, reserved: 300000, available: 700000, pendingCommitments: 200000, projected: 500000 });
  throws(() => availableFunds({ liquid: 100, reserved: 101, pendingCommitments: 0 }));
});
