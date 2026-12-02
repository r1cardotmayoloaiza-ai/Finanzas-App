import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCK_TIMEOUT_MS, shouldLockAfterBackground } from '../lib/lock-timeout.mjs';

test('bloquea al volver después de diez minutos, sin bloquear antes', () => {
  assert.equal(shouldLockAfterBackground(1000, 1000 + LOCK_TIMEOUT_MS - 1), false);
  assert.equal(shouldLockAfterBackground(1000, 1000 + LOCK_TIMEOUT_MS), true);
  assert.equal(shouldLockAfterBackground(1000, 1000 + LOCK_TIMEOUT_MS + 1), true);
  assert.equal(shouldLockAfterBackground(1000, 999), true);
});
