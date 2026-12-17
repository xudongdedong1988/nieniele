import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY, PROFILE_VERSION, DAILY_GOAL,
  dateKey, defaultProfile, normalizeProfile, ensureToday, addSqueeze,
  goalState, favoriteId, buildShareText, formatDateChip,
} from '../src/core.js';

const IDS = ['peach', 'mochi', 'toast', 'pudding', 'octopus'];

test('dateKey 用本机日历，跨月/天都补零', () => {
  assert.equal(dateKey(new Date(2026, 11, 17, 23, 59, 59)), '2026-12-17');
  assert.equal(dateKey(new Date(2027, 0, 3, 0, 0, 1)), '2027-01-03');
  assert.equal(formatDateChip('2026-12-17'), '12.17');
  assert.equal(formatDateChip('2027-01-03'), '1.03');
});

test('默认档案：干净的今日 0、累计 0、音效开、默认桃气包', () => {
  const p = defaultProfile('2026-12-17');
  assert.deepEqual(p, {
    version: PROFILE_VERSION,
    daily: { date: '2026-12-17', count: 0 },
    total: 0,
    byCharacter: {},
    sound: true,
    character: 'peach',
  });
  assert.equal(STORAGE_KEY, 'nieniele.profile.v1');
  assert.equal(DAILY_GOAL, 30);
});

test('normalizeProfile：损坏数据不白屏，未知角色被丢弃，坏计数归零', () => {
  assert.deepEqual(normalizeProfile(null, '2026-12-17', IDS), defaultProfile('2026-12-17'));
  assert.deepEqual(normalizeProfile('not-json', '2026-12-17', IDS), defaultProfile('2026-12-17'));
  assert.deepEqual(normalizeProfile([], '2026-12-17', IDS), defaultProfile('2026-12-17'));

  const p = normalizeProfile({
    daily: { date: '2026-12-17', count: 7.9 },
    total: -5,
    byCharacter: { peach: 4, mochi: '3', ghost: 99, toast: -8 },
    sound: 'loud',
    character: 'ghost',
  }, '2026-12-17', IDS);
  assert.equal(p.daily.count, 7);
  assert.equal(p.byCharacter.peach, 4);
  assert.equal(p.byCharacter.mochi, 3);
  assert.equal(p.byCharacter.ghost, undefined);
  assert.equal(p.byCharacter.toast, undefined);
  assert.equal(p.sound, true);
  assert.equal(p.character, 'peach');
  assert.equal(p.total, 7, 'total 至少不小于各角色之和');
});

test('normalizeProfile：隔日把今日计数清零，累计与偏好保留', () => {
  const p = normalizeProfile({
    daily: { date: '2026-12-16', count: 30 },
    total: 48,
    byCharacter: { peach: 20, mochi: 28 },
    sound: false,
    character: 'mochi',
  }, '2026-12-17', IDS);
  assert.deepEqual(p.daily, { date: '2026-12-17', count: 0 });
  assert.equal(p.total, 48);
  assert.deepEqual(p.byCharacter, { peach: 20, mochi: 28 });
  assert.equal(p.sound, false);
  assert.equal(p.character, 'mochi');
});

test('ensureToday：只重置今日，不碰累计', () => {
  const p = defaultProfile('2026-12-16');
  p.daily.count = 19;
  p.total = 40;
  p.byCharacter.peach = 40;
  ensureToday(p, '2026-12-17');
  assert.deepEqual(p.daily, { date: '2026-12-17', count: 0 });
  assert.equal(p.total, 40);
  assert.equal(p.byCharacter.peach, 40);
  ensureToday(p, '2026-12-17');
  assert.equal(p.daily.date, '2026-12-17');
});

test('addSqueeze：今日 / 累计 / 每只次数一起加，默认 +1', () => {
  const p = defaultProfile('2026-12-17');
  const r1 = addSqueeze(p, 'peach', { today: '2026-12-17' });
  assert.deepEqual(r1, { delta: 1, count: 1, justFilled: false });
  const r2 = addSqueeze(p, 'mochi', { today: '2026-12-17' });
  assert.equal(r2.count, 2);
  assert.equal(p.total, 2);
  assert.deepEqual(p.byCharacter, { peach: 1, mochi: 1 });
});

test('深捏：同一次按压两次调用合计 +2；跨过 30 只庆祝一次', () => {
  const p = defaultProfile('2026-12-17');
  p.daily.count = 28;
  p.total = 28;
  p.byCharacter.peach = 28;
  const first = addSqueeze(p, 'peach', { amount: 1, today: '2026-12-17' }); // 按下 +1 → 29
  assert.equal(first.justFilled, false);
  const deep = addSqueeze(p, 'peach', { amount: 1, today: '2026-12-17' }); // 深捏奖励 +1 → 30
  assert.deepEqual(deep, { delta: 1, count: 30, justFilled: true });
  const after = addSqueeze(p, 'peach', { amount: 1, today: '2026-12-17' });
  assert.equal(after.count, 31);
  assert.equal(after.justFilled, false, '满格之后继续捏不再触发庆祝');
  assert.equal(p.total, 31);
  assert.equal(p.byCharacter.peach, 31);
});

test('addSqueeze：一次 amount:2 也可以从 29 直接跨过 30', () => {
  const p = defaultProfile('2026-12-17');
  p.daily.count = 29;
  p.total = 29;
  p.byCharacter.toast = 29;
  const r = addSqueeze(p, 'toast', { amount: 2, today: '2026-12-17' });
  assert.equal(r.delta, 2);
  assert.equal(r.count, 31);
  assert.equal(r.justFilled, true);
  assert.equal(p.total, 31);
});

test('addSqueeze：跨日自动清零今日但累计继续', () => {
  const p = defaultProfile('2026-12-16');
  p.daily.count = 30;
  p.total = 30;
  p.byCharacter.peach = 30;
  const r = addSqueeze(p, 'peach', { today: '2026-12-17' });
  assert.equal(p.daily.date, '2026-12-17');
  assert.equal(p.daily.count, 1);
  assert.equal(p.total, 31);
  assert.equal(r.justFilled, false);
});

test('goalState：0 / 中途 / 满格 / 超出都安全', () => {
  assert.deepEqual(goalState(0), { count: 0, percent: 0, remaining: 30, full: false });
  assert.deepEqual(goalState(12), { count: 12, percent: 40, remaining: 18, full: false });
  assert.deepEqual(goalState(30), { count: 30, percent: 100, remaining: 0, full: true });
  assert.deepEqual(goalState(48), { count: 48, percent: 100, remaining: 0, full: true });
  assert.equal(goalState(-3).count, 0);
  assert.equal(goalState('abc').count, 0);
});

test('favoriteId：次数最多的一只；并列按展示顺序；全零为 null', () => {
  assert.equal(favoriteId({}, IDS), null);
  assert.equal(favoriteId({ peach: 0, mochi: 0 }, IDS), null);
  assert.equal(favoriteId({ peach: 2, mochi: 5, toast: 5 }, IDS), 'mochi');
  assert.equal(favoriteId({ peach: 5, mochi: 2 }, IDS), 'peach');
  assert.equal(favoriteId({ unknown: 99, toast: 1 }, IDS), 'toast');
});

test('buildShareText：有数字时含今日次数、当前角色与链接；0 次也能分享', () => {
  const p = defaultProfile('2026-12-17');
  p.daily.count = 12;
  const text = buildShareText(p, { characterName: '桃气包', url: 'https://example.test/' });
  assert.match(text, /12 下/);
  assert.match(text, /桃气包/);
  assert.match(text, /https:\/\/example\.test\//);
  const empty = buildShareText(p, { characterName: '桃气包', url: 'https://example.test/' });
  assert.doesNotMatch(buildShareText(defaultProfile('2026-12-17'), { characterName: '桃气包', url: 'https://example.test/' }), /\d+ 下/);
  assert.match(buildShareText(defaultProfile('2026-12-17'), { characterName: '桃气包', url: 'https://example.test/' }), /https:\/\/example\.test\//);
  assert.ok(empty.length > 10);
});
