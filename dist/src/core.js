/** 捏捏乐 · 纯逻辑：日期、次数、目标、最爱与分享文案。无 DOM、无存储副作用。 */

export const STORAGE_KEY = 'nieniele.profile.v1';
export const PROFILE_VERSION = 1;
export const DAILY_GOAL = 30;
export const DEEP_HOLD_MS = 800;
export const COMBO_WINDOW_MS = 1100;

/** 本机日历的 YYYY-MM-DD（不是 UTC 日期，过零点以访客自己的午夜为准）。 */
export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function defaultProfile(today = dateKey(), characterId = 'peach') {
  return {
    version: PROFILE_VERSION,
    daily: { date: today, count: 0 },
    total: 0,
    byCharacter: {},
    sound: true,
    character: characterId,
    mode: 'soft',
    crispy: { daily: { date: today, count: 0 }, total: 0, byCharacter: {} },
  };
}

function countOf(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function isDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * 把任何来源（旧版本、手改、损坏）的数据收拾成可用的档案。
 * 跨日时：只把「今日」计数归零，累计、各角色次数、偏好仍保留。
 */
export function normalizeProfile(raw, today = dateKey(), ids = null, crispyIds = null) {
  const fallback = defaultProfile(today, ids?.[0] ?? 'peach');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;

  const profile = defaultProfile(today, typeof raw.character === 'string' ? raw.character : fallback.character);
  if (ids && !ids.includes(profile.character)) profile.character = ids[0] ?? 'peach';
  profile.sound = typeof raw.sound === 'boolean' ? raw.sound : true;
  profile.mode = raw.mode === 'crispy' ? 'crispy' : 'soft';

  let sum = 0;
  if (raw.byCharacter && typeof raw.byCharacter === 'object' && !Array.isArray(raw.byCharacter)) {
    for (const [id, value] of Object.entries(raw.byCharacter)) {
      if (ids && !ids.includes(id)) continue;
      const c = countOf(value);
      if (c > 0) {
        profile.byCharacter[id] = c;
        sum += c;
      }
    }
  }
  profile.total = Math.max(countOf(raw.total), sum);

  const daily = raw.daily;
  if (daily && typeof daily === 'object' && isDateKey(daily.date)) {
    profile.daily.date = today;
    profile.daily.count = daily.date === today ? countOf(daily.count) : 0;
  }
  // 计数不可能多于累计。
  profile.daily.count = Math.min(profile.daily.count, profile.total);

  // v1.1：脆皮捏捏的独立统计。旧存档没有这段时保留默认的 0，不碰任何软模式数据。
  if (raw.crispy && typeof raw.crispy === 'object' && !Array.isArray(raw.crispy)) {
    let crispySum = 0;
    if (raw.crispy.byCharacter && typeof raw.crispy.byCharacter === 'object' && !Array.isArray(raw.crispy.byCharacter)) {
      for (const [id, value] of Object.entries(raw.crispy.byCharacter)) {
        if (crispyIds && !crispyIds.includes(id)) continue;
        if (!crispyIds && !/^[a-z0-9-]+$/.test(id)) continue;
        const c = countOf(value);
        if (c > 0) {
          profile.crispy.byCharacter[id] = c;
          crispySum += c;
        }
      }
    }
    profile.crispy.total = Math.max(countOf(raw.crispy.total), crispySum);
    const cdaily = raw.crispy.daily;
    if (cdaily && typeof cdaily === 'object' && isDateKey(cdaily.date)) {
      profile.crispy.daily.date = today;
      profile.crispy.daily.count = cdaily.date === today ? countOf(cdaily.count) : 0;
    }
    profile.crispy.daily.count = Math.min(profile.crispy.daily.count, profile.crispy.total);
  }
  return profile;
}

/** 跨日：把「今日」清零，保留全部累计与偏好。就地修改并返回 profile。 */
export function ensureToday(profile, today = dateKey()) {
  if (!profile.daily || profile.daily.date !== today) {
    profile.daily = { date: today, count: 0 };
  }
  if (!profile.crispy || typeof profile.crispy !== 'object') {
    profile.crispy = { daily: { date: today, count: 0 }, total: 0, byCharacter: {} };
  }
  if (!profile.crispy.byCharacter || typeof profile.crispy.byCharacter !== 'object') {
    profile.crispy.byCharacter = {};
  }
  if (!profile.crispy.daily || profile.crispy.daily.date !== today) {
    profile.crispy.daily = { date: today, count: 0 };
  }
  return profile;
}

/**
 * 记一下。amount 默认 1：按下时调用一次；同一次按住满 0.8 秒的「深捏」
 * 再调用一次（相当于一次按压最多 +2）。返回本次增量与是否刚好跨过今日目标
 * （只在跨过一次时 justFilled=true）。
 */
export function addSqueeze(profile, characterId, { amount = 1, today = dateKey() } = {}) {
  ensureToday(profile, today);
  const before = profile.daily.count;
  const n = Number(amount);
  const delta = Number.isFinite(n) ? Math.max(1, Math.min(2, Math.floor(n))) : 1;
  profile.daily.count = before + delta;
  profile.total = countOf(profile.total) + delta;
  profile.byCharacter[characterId] = countOf(profile.byCharacter[characterId]) + delta;
  const justFilled = before < DAILY_GOAL && profile.daily.count >= DAILY_GOAL;
  return { delta, count: profile.daily.count, justFilled };
}

/**
 * 脆皮捏捏：每捏碎一只 +1（今日、累计、角色次数各自独立）。重新裹壳不改变计数；
 * 按下 / 按住 / 裂纹本身不计脆响，只有真正碎开的那一下才算。
 */
export function addCrispBreak(profile, characterId, { today = dateKey() } = {}) {
  ensureToday(profile, today);
  profile.crispy.daily.count = countOf(profile.crispy.daily.count) + 1;
  profile.crispy.total = countOf(profile.crispy.total) + 1;
  profile.crispy.byCharacter[characterId] = countOf(profile.crispy.byCharacter[characterId]) + 1;
  return { delta: 1, count: profile.crispy.daily.count, total: profile.crispy.total };
}

export function goalState(count, goal = DAILY_GOAL) {
  const safe = Math.max(0, Math.floor(Number(count) || 0));
  return {
    count: safe,
    percent: Math.min(100, Math.round((safe / goal) * 100)),
    remaining: Math.max(0, goal - safe),
    full: safe >= goal,
  };
}

/** 今日最爱：被捏次数最多的一只；并列按展示顺序；都没捏过返回 null。 */
export function favoriteId(byCharacter, ids) {
  let best = null;
  let bestCount = 0;
  for (const id of ids) {
    const c = countOf(byCharacter?.[id]);
    if (c > bestCount) {
      best = id;
      bestCount = c;
    }
  }
  return best;
}

/** 分享文案：未捏过也能分享；不伪造成绩、不带任何个人资料。 */
export function buildShareText(profile, { characterName, url }) {
  if (profile?.mode === 'crispy') {
    const broken = countOf(profile?.crispy?.daily?.count);
    if (broken > 0) {
      return `我今天在捏捏乐捏碎了 ${broken} 只脆皮捏捏「${characterName}」，咔嚓一声超解压！来听个响，把烦恼捏碎 → ${url}`;
    }
    return `我在捏捏乐发现新玩法「脆皮捏捏」：按住${characterName}的糖壳，咔嚓碎开再揉软芯。来试一下 → ${url}`;
  }
  const count = countOf(profile?.daily?.count);
  if (count > 0) {
    return `我今天在捏捏乐捏了 ${count} 下软乎乎，现在正在捏「${characterName}」。来捏一下，把烦恼捏软 → ${url}`;
  }
  return `我在捏捏乐发现五只 Q 弹捏捏，打开就能捏。来捏一下，把烦恼捏软 → ${url}`;
}

export function formatDateChip(today) {
  const [, month, day] = today.split('-');
  return `${Number(month)}.${day}`;
}
