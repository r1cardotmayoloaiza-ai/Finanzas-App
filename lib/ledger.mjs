/** Pure financial projections in whole pesos. No database or side effects. */
function validAmount(value, name, allowZero = false) {
  if (!Number.isSafeInteger(value) || value < (allowZero ? 0 : 1)) throw new Error(`${name} debe ser un entero válido en pesos.`);
}

export function debtPayment({ principalOutstanding, principal, interest, fees = 0 }) {
  validAmount(principalOutstanding, 'Saldo de capital', true);
  validAmount(principal, 'Abono a capital', true);
  validAmount(interest, 'Intereses', true);
  validAmount(fees, 'Cargos', true);
  if (principal > principalOutstanding) throw new Error('El abono excede el capital pendiente.');
  const cashOut = principal + interest + fees;
  if (!Number.isSafeInteger(cashOut) || cashOut <= 0) throw new Error('El pago total no es válido.');
  return { principalOutstanding: principalOutstanding - principal, cashOut, interestExpense: interest, feesExpense: fees };
}

export function availableFunds({ liquid, reserved, pendingCommitments }) {
  for (const [key, value] of Object.entries({ liquid, reserved, pendingCommitments })) validAmount(value, key, true);
  if (reserved > liquid) throw new Error('Las reservas no pueden exceder el saldo líquido.');
  return { liquid, reserved, available: liquid - reserved, pendingCommitments, projected: liquid - reserved - pendingCommitments };
}
