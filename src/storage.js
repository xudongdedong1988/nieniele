/** 同源 localStorage 的薄封装：失败一律不抛，页面不能因为存档坏掉而白屏。 */
import { STORAGE_KEY, dateKey, defaultProfile, normalizeProfile } from './core.js';

export function readProfile(storage, { today = dateKey(), ids = null, crispyIds = null } = {}) {
  try {
    if (!storage) return defaultProfile(today, ids?.[0] ?? 'peach');
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile(today, ids?.[0] ?? 'peach');
    return normalizeProfile(JSON.parse(raw), today, ids, crispyIds);
  } catch {
    return defaultProfile(today, ids?.[0] ?? 'peach');
  }
}

export function writeProfile(profile, storage) {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

/** 取得 localStorage 本身也可能抛（隐私模式 / 沙箱 iframe），统一返回 null。 */
export function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
