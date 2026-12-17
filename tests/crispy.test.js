import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRISP_BREAK_AT, CRISP_TAP, CRISP_HOLD_RATE, CRISP_TWO_FINGER, CRISP_LEVELS, CRISP_MAX_LEVEL,
  crispLevelFor, createCrispState, resetCrispState, addCrispPressure, crispFramePressure, crispTap,
} from '../src/crispy-rules.js';
import { CRISPY_SQUISHIES, CRISPY_DEFAULT_ID, crispyById } from '../src/crispy.js';

test('脆壳数值：阈值 25 / 50 / 75，满 100 碎；等级函数边界正确', () => {
  assert.equal(CRISP_BREAK_AT, 100);
  assert.equal(CRISP_TAP, 20);
  assert.equal(CRISP_HOLD_RATE, 62);
  assert.equal(CRISP_TWO_FINGER, 1.8);
  assert.deepEqual(CRISP_LEVELS, [25, 50, 75]);
  assert.equal(CRISP_MAX_LEVEL, 3);
  assert.equal(crispLevelFor(0), 0);
  assert.equal(crispLevelFor(24.9), 0);
  assert.equal(crispLevelFor(25), 1);
  assert.equal(crispLevelFor(49.9), 1);
  assert.equal(crispLevelFor(50), 2);
  assert.equal(crispLevelFor(74.9), 2);
  assert.equal(crispLevelFor(75), 3);
  assert.equal(crispLevelFor(100), 3);
  assert.equal(crispLevelFor('bad'), 0);
});

test('一次按下 +20；连续 5 下敲碎（前 4 下不碎），经过三级裂纹', () => {
  const s = createCrispState();
  const levels = [];
  for (let i = 1; i <= 4; i++) {
    const r = addCrispPressure(s, crispTap());
    assert.equal(s.broken, false, `第 ${i} 下不应碎`);
    assert.equal(s.pressure, i * 20);
    levels.push(r.level);
  }
  assert.deepEqual(levels, [0, 1, 2, 3], '第 4 下是 80，已跨过 75 到第 3 级');
  const last = addCrispPressure(s, crispTap());
  assert.equal(last.justBroke, true);
  assert.equal(s.broken, true);
  assert.equal(s.pressure, 100);
  assert.deepEqual(last.newLevels, [], '第 5 下从第 3 级直接到 100 碎裂');
  const after = addCrispPressure(s, crispTap());
  assert.equal(after.justBroke, false, '碎后不再重复 justBroke');
  assert.equal(s.pressure, 100);
});

test('按住不放：约 1.29 秒碎（20 + 62/s）；跨等级返回新增等级', () => {
  const s = createCrispState();
  addCrispPressure(s, crispTap());
  const seen = new Set();
  let seconds = 0;
  while (!s.broken && seconds < 3) {
    const r = addCrispPressure(s, crispFramePressure(1 / 60, 1));
    for (const level of r.newLevels) seen.add(level);
    seconds += 1 / 60;
  }
  assert.equal(s.broken, true);
  assert.ok(seconds > 1.2 && seconds < 1.4, `按住破壳时间 ${seconds.toFixed(3)}s`);
  assert.deepEqual([...seen].sort(), [1, 2, 3]);
});

test('双指加压更快；crispFramePressure 对异常 dt 钳制', () => {
  const one = crispFramePressure(0.04, 1);
  const two = crispFramePressure(0.04, 2);
  assert.ok(Math.abs(one - 62 * 0.04) < 1e-9);
  assert.ok(Math.abs(two - one * 1.8) < 1e-9);
  // dt 上限 0.25 秒：吞掉切后台的巨大时间差，同时保证 4fps 以上按真实时间加压。
  assert.ok(crispFramePressure(10, 1) <= 62 * 0.25 + 1e-9);
  assert.equal(crispFramePressure(-5, 1), 0);
  assert.equal(crispFramePressure('x', 1), 0);
});

test('一次跨过多级（+80）也会报告所有新增等级并在 100 截断碎裂', () => {
  const s = createCrispState();
  s.pressure = 25;
  s.level = crispLevelFor(25);
  const r = addCrispPressure(s, 80);
  assert.deepEqual(r.newLevels, [2, 3]);
  assert.equal(r.justBroke, true);
  assert.equal(s.pressure, 100);
  assert.equal(s.broken, true);
});

test('resetCrispState：回到 0 / level 0 / 未碎', () => {
  const s = createCrispState();
  addCrispPressure(s, 100);
  assert.equal(s.broken, true);
  resetCrispState(s);
  assert.deepEqual(s, { pressure: 0, level: 0, broken: false });
});

/* ---------- 糖壳桃桃美术契约 ---------- */

const HEX = /^#[0-9a-fA-F]{6}$/;
function luminance(hex) {
  const h = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('糖壳桃桃：唯一脆皮角色，数据字段与内芯引用正确', () => {
  assert.equal(CRISPY_DEFAULT_ID, 'sugar-peach');
  assert.equal(CRISPY_SQUISHIES.length, 1);
  const s = CRISPY_SQUISHIES[0];
  assert.equal(s.id, 'sugar-peach');
  assert.equal(s.name, '糖壳桃桃');
  assert.equal(s.coreId, 'peach');
  assert.equal(s.en, 'CRUNCHY PEACH');
  assert.equal(s.tagline, '敲一敲，咔嚓脆');
  assert.equal(s.flavor, '焦糖糖壳');
  assert.equal(s.phrases.length, 4);
  assert.equal(new Set(s.phrases).size, 4);
  for (const p of s.phrases) assert.ok(p.length >= 2 && p.length <= 14, p);
  assert.equal(crispyById('sugar-peach').name, '糖壳桃桃');
  assert.equal(crispyById('unknown').id, 'sugar-peach');
  for (const key of ['accent', 'accentDeep', 'soft', 'stageA', 'stageB', 'glow']) assert.match(s.theme[key], HEX, key);
  assert.ok(Array.isArray(s.theme.confetti) && s.theme.confetti.length >= 3);
  for (const c of [...s.theme.confetti, ...s.crust]) assert.match(c, HEX);
  assert.equal(s.crust.length, 4);
  assert.notEqual(s.theme.accent, '#FF86A8', '应为不同的糖壳主题色，不是旧桃气包换名');
});

test('糖壳桃桃：主题色对比度（浅底、soft、stageB）均 ≥ 4.5:1', () => {
  const s = CRISPY_SQUISHIES[0];
  for (const bg of ['#FFF7EC', '#FFFDF8', s.theme.soft, s.theme.stageB]) {
    const ratio = contrast(s.theme.accentDeep, bg);
    assert.ok(ratio >= 4.5, `${s.theme.accentDeep} on ${bg} = ${ratio.toFixed(2)}`);
  }
  assert.ok(contrast('#3E2D27', '#FFF7EC') >= 7);
});

test('糖壳桃桃：内联 SVG 契约齐全、id 带前缀、无外链与脏类名', () => {
  const s = CRISPY_SQUISHIES[0];
  const art = s.art.trim();
  assert.ok(art.startsWith('<svg') && art.endsWith('</svg>'));
  assert.ok(art.includes('class="squishy-art crispy-art"'));
  assert.ok(art.includes('viewBox="0 0 320 320"'));
  assert.ok(art.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(art.includes('aria-hidden="true"'));
  const classes = [...art.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));
  for (const c of ['sq-face', 'sq-eye--left', 'sq-eye--right', 'sq-blush', 'sq-mouth--rest', 'sq-mouth--o']) {
    assert.ok(classes.includes(c), `缺少 ${c}`);
  }
  for (const reserved of ['sq-cracks', 'crispy-cracks', 'crack-layer']) {
    assert.equal(art.includes(reserved), false, `不应占用动态类名 ${reserved}`);
  }
  const ids = [...art.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 4);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => id.startsWith('sugar-peach-')), '所有 id 带 sugar-peach- 前缀');
  for (const bad of ['<script', '<style', '<image', '<foreignObject', 'javascript:', '@import', 'url(http', 'href="http', '<text']) {
    assert.equal(art.includes(bad), false, `不应包含 ${bad}`);
  }
  assert.equal(/\son[a-z]+\s*=/i.test(art), false, '不应有内联事件');
  assert.ok(art.length > 3000);
});

test('addCrispPressure：NaN / 负数 / 非数字都不会产生 NaN 压力', () => {
  const s = createCrispState();
  assert.equal(addCrispPressure(s, NaN).pressure, 0);
  assert.equal(addCrispPressure(s, -50).pressure, 0);
  assert.equal(addCrispPressure(s, 'abc').pressure, 0);
  assert.equal(addCrispPressure(s, undefined).pressure, 0);
  assert.ok(Number.isFinite(s.pressure));
  assert.equal(s.broken, false);
});

test('低帧率下按住仍按真实时间碎（20fps / 15fps 不应显著变慢）', () => {
  for (const fps of [60, 30, 20, 15]) {
    const s = createCrispState();
    addCrispPressure(s, crispTap());
    const step = 1 / fps;
    let seconds = 0;
    while (!s.broken && seconds < 5) {
      addCrispPressure(s, crispFramePressure(step, 1));
      seconds += step;
    }
    assert.equal(s.broken, true, `${fps}fps 应能敲碎`);
    assert.ok(seconds > 1.2 && seconds < 1.45, `${fps}fps 破壳时间 ${seconds.toFixed(3)}s 应接近 1.29s`);
  }
});
