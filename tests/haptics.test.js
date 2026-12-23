import test from 'node:test';
import assert from 'node:assert/strict';
import { createHaptics, HAPTIC_PATTERNS } from '../src/haptics.js';

test('触觉：支持 vibrate 时按模式发短震，裂纹轻、碎裂三拍', () => {
  const calls = [];
  const haptics = createHaptics({ vibrate: (pattern) => { calls.push(pattern); return true; } });
  assert.equal(haptics.supported, true);
  assert.equal(haptics.pulse('tick'), true);
  assert.equal(haptics.pulse('break'), true);
  assert.deepEqual(calls, [HAPTIC_PATTERNS.tick, HAPTIC_PATTERNS.break]);
  assert.ok(HAPTIC_PATTERNS.tick > 0 && HAPTIC_PATTERNS.tick <= 20, '裂纹震动应该短');
  assert.ok(Array.isArray(HAPTIC_PATTERNS.break) && HAPTIC_PATTERNS.break.length === 3, '碎裂应是三拍');
});

test('触觉：静音（enabled=false）与不支持时都不调用', () => {
  let called = 0;
  const haptics = createHaptics({ vibrate: () => { called += 1; return true; } });
  assert.equal(haptics.pulse('tick', false), false);
  assert.equal(called, 0);

  const none = createHaptics({});
  assert.equal(none.supported, false);
  assert.equal(none.pulse('break'), false);
  assert.equal(none.pulse('tick'), false);

  const empty = createHaptics(null);
  assert.equal(empty.supported, false);
  assert.equal(empty.pulse('break'), false);
});

test('触觉：vibrate 抛错 / 返回 false / 未知模式都静默，不打断玩法', () => {
  const throws = createHaptics({ vibrate: () => { throw new Error('blocked'); } });
  assert.doesNotThrow(() => throws.pulse('break'));
  assert.equal(throws.pulse('break'), false);

  const denied = createHaptics({ vibrate: () => false });
  assert.equal(denied.pulse('tick'), false);

  const haptics = createHaptics({ vibrate: () => true });
  assert.equal(haptics.pulse('no-such-pattern'), false);
});
