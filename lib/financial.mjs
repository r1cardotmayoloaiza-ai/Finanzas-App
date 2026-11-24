/** Totals and cumulative history from recorded movements, without interpolation. */
export function summarizeMovements(movements) {
  let income = 0;
  let expenses = 0;
  const byDate = new Map();
  for (const movement of movements) {
    if (!Number.isSafeInteger(movement.amount) || movement.amount <= 0) continue;
    if (movement.type !== 'income' && movement.type !== 'expense') continue;
    const day = byDate.get(movement.date) ?? { income: 0, expense: 0 };
    day[movement.type] += movement.amount;
    byDate.set(movement.date, day);
    if (movement.type === 'income') income += movement.amount;
    else expenses += movement.amount;
  }
  let accumulatedIncome = 0;
  let accumulatedExpense = 0;
  const chart = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, day]) => {
    accumulatedIncome += day.income;
    accumulatedExpense += day.expense;
    return { d: date, ingresos: accumulatedIncome, gastos: accumulatedExpense };
  });
  return { income, expenses, chart };
}

/** An internal transfer moves existing cash and is never income or expense. */
export function applyTransfer(accounts, { sourceId, destinationId, amount }) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('El valor debe ser un número entero positivo.');
  if (sourceId === destinationId) throw new Error('Selecciona dos cuentas diferentes.');
  const source = accounts.find(account => account.id === sourceId);
  const destination = accounts.find(account => account.id === destinationId);
  if (!source || !destination) throw new Error('No se encontró una de las cuentas.');
  if (source.type === 'Tarjeta' || destination.type === 'Tarjeta') throw new Error('Los pagos de tarjeta requieren una operación específica.');
  if (!Number.isSafeInteger(source.balance) || !Number.isSafeInteger(destination.balance)) throw new Error('El saldo de la cuenta no es válido.');
  if (!Number.isSafeInteger(source.balance - amount) || !Number.isSafeInteger(destination.balance + amount)) throw new Error('El saldo excede el límite permitido.');
  return accounts.map(account => account.id === sourceId ? { ...account, balance: account.balance - amount } : account.id === destinationId ? { ...account, balance: account.balance + amount } : account);
}

export function liquidBalance(accounts) {
  return accounts.filter(account => account.type !== 'Tarjeta').reduce((total, account) => total + account.balance, 0);
}
