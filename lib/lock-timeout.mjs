export const LOCK_TIMEOUT_MS = 10 * 60 * 1000;
export function shouldLockAfterBackground(hiddenAt, now) {
  return Number.isFinite(hiddenAt) && Number.isFinite(now) && (now < hiddenAt || now - hiddenAt >= LOCK_TIMEOUT_MS);
}
