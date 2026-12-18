export function initialInstallment(items, today) {
  if (!items.length) return null;
  const current = items.find(x => x.date.slice(0, 7) === today.slice(0, 7));
  return items.find(x => !x.done) || current || items[items.length - 1];
}
export function debtCountdown(date, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const deadline = Date.parse(`${date}T23:59:59-05:00`);
  if (!Number.isFinite(deadline)) return null;
  const total = Math.max(0, Math.floor((deadline - now) / 1000));
  return { expired: now > deadline, days: Math.floor(total / 86400), hours: Math.floor(total % 86400 / 3600), minutes: Math.floor(total % 3600 / 60), seconds: total % 60 };
}
