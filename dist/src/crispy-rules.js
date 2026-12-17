/** 脆皮捏捏 · 纯规则：按压累积糖壳压力、三级裂纹阈值、碎裂判定。
 *  不碰 DOM、不读时间，方便 Node 单测与真实浏览器共用同一套数值。 */

export const CRISP_BREAK_AT = 100;
export const CRISP_TAP = 20;
export const CRISP_HOLD_RATE = 62; // 每秒
export const CRISP_TWO_FINGER = 1.8;
export const CRISP_LEVELS = [25, 50, 75];
export const CRISP_MAX_LEVEL = CRISP_LEVELS.length;

export function crispLevelFor(pressure) {
  const p = Math.max(0, Number(pressure) || 0);
  let level = 0;
  for (const threshold of CRISP_LEVELS) {
    if (p >= threshold) level += 1;
  }
  return Math.min(level, CRISP_MAX_LEVEL);
}

export function createCrispState() {
  return { pressure: 0, level: 0, broken: false };
}

export function resetCrispState(state) {
  state.pressure = 0;
  state.level = 0;
  state.broken = false;
  return state;
}

/** 给糖壳增加 amount 压力（0–100 封顶）。返回本帧新跨过的裂纹等级与是否刚好碎裂。 */
export function addCrispPressure(state, amount) {
  const before = { pressure: state.pressure, level: state.level, broken: state.broken };
  if (state.broken) {
    return { before, pressure: state.pressure, level: state.level, newLevels: [], justBroke: false };
  }
  const delta = Math.max(0, Number(amount) || 0);
  state.pressure = Math.min(CRISP_BREAK_AT, state.pressure + delta);
  const level = crispLevelFor(state.pressure);
  const newLevels = [];
  for (let next = before.level + 1; next <= level; next++) newLevels.push(next);
  state.level = level;
  const justBroke = state.pressure >= CRISP_BREAK_AT;
  if (justBroke) state.broken = true;
  return {
    before,
    pressure: state.pressure,
    level: state.level,
    newLevels,
    justBroke: justBroke && !before.broken,
  };
}

/** 这一帧按住应该增加多少压力：按住越久/双指越多，糖壳受压越快。
 *  dt 上限 0.25 秒：既能吞掉切后台/断点带来的巨大时间差，又能让 4fps 以上的
 *  任何设备都按真实经过时间加压——否则低帧率下糖壳会「敲不碎」。 */
export function crispFramePressure(dt, pointers = 1) {
  const seconds = Math.min(Math.max(Number(dt) || 0, 0), 0.25);
  const multiplier = pointers >= 2 ? CRISP_TWO_FINGER : 1;
  return CRISP_HOLD_RATE * seconds * multiplier;
}

/** 一次按下（tap）立即增加的压力，重复点按也能把糖壳敲碎。 */
export function crispTap() {
  return CRISP_TAP;
}
