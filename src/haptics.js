/** 触觉反馈：安卓 `navigator.vibrate`。不支持（如 iOS Safari）就静默跳过，不影响玩法。 */

export const HAPTIC_PATTERNS = Object.freeze({
  tick: 12,                 // 裂纹升一级：轻轻一下
  break: [26, 28, 46],     // 咔嚓碎开：短促的三拍
});

/**
 * 把 navigator 包一层，方便测试，也保证任何异常都不会打断玩法。
 * `enabled` 由调用方传入（跟随页面现有的音效开关）。
 */
export function createHaptics(target) {
  const supported = Boolean(target && typeof target.vibrate === 'function');
  return {
    supported,
    pulse(kind, enabled = true) {
      if (!enabled || !supported) return false;
      const pattern = HAPTIC_PATTERNS[kind];
      if (pattern === undefined) return false;
      try {
        return target.vibrate(pattern) === true;
      } catch {
        return false;
      }
    },
  };
}
