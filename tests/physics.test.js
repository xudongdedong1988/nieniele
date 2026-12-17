import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSquishState, stepSquish, isSquishSettled, squishPose, squishTransform, dragToOffset, clamp,
} from '../src/squish-physics.js';

const simulate = (state, seconds, target, options = {}) => {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) stepSquish(state, 1 / 60, target, options);
  return state;
};

test('按住：弹簧升到目标附近，形变是横向变宽、纵向变矮', () => {
  const s = createSquishState();
  let peak = 0;
  for (let i = 0; i < 60; i++) {
    stepSquish(s, 1 / 60, 0.78);
    peak = Math.max(peak, s.amount);
  }
  assert.ok(s.amount > 0.7 && s.amount < 0.86, `amount=${s.amount}`);
  assert.ok(peak > 0.78, '应该带一点 Q 弹过冲');
  assert.ok(Number.isFinite(s.amount) && Number.isFinite(s.velocity));
  const pose = squishPose(s.amount);
  assert.ok(pose.scaleX > 1.18, `scaleX=${pose.scaleX}`);
  assert.ok(pose.scaleY < 0.82, `scaleY=${pose.scaleY}`);
  assert.equal(pose.rotate, 0);
});

test('松手：回弹、过冲后约 1 秒内回到静止，不会出现 NaN 或负值', () => {
  const s = createSquishState();
  simulate(s, 0.5, 0.78);
  let lowest = Infinity;
  let settledAt = -1;
  for (let i = 0; i < 180; i++) {
    stepSquish(s, 1 / 60, 0);
    lowest = Math.min(lowest, s.amount);
    if (settledAt < 0 && isSquishSettled(s, 0)) settledAt = i / 60;
    assert.ok(Number.isFinite(s.amount) && Number.isFinite(s.velocity));
  }
  assert.ok(lowest >= 0, '不能压到负值');
  assert.ok(settledAt > 0 && settledAt < 1.1, `settledAt=${settledAt}`);
  assert.ok(Math.abs(s.amount) < 0.004);
  assert.ok(isSquishSettled(s, 0));
});

test('两指加力：target 1.08 能把捏捏压得更宽更扁，但有上限', () => {
  const s = createSquishState();
  simulate(s, 1, 1.08);
  assert.ok(s.amount > 1.0 && s.amount <= 1.25);
  const pose = squishPose(s.amount);
  assert.ok(pose.scaleX > 1.25);
  assert.ok(pose.scaleY < 0.78);

  const extreme = createSquishState();
  simulate(extreme, 2, 5);
  assert.ok(extreme.amount <= 1.25, '最深不能超过 1.25');
  assert.ok(Number.isFinite(extreme.amount));
});

test('尊重减少动态效果：高阻尼不过冲、没有位移与旋转，幅度更小', () => {
  const s = createSquishState();
  let peak = 0;
  for (let i = 0; i < 60; i++) {
    stepSquish(s, 1 / 60, 0.5, { reduced: true });
    peak = Math.max(peak, s.amount);
  }
  assert.ok(s.amount > 0.45 && s.amount <= 0.52, `amount=${s.amount}`);
  assert.ok(peak < 0.58, `不应明显过冲，peak=${peak}`);
  const pose = squishPose(s.amount, 80, 60, true);
  assert.equal(pose.rotate, 0);
  assert.equal(pose.x, 0);
  assert.equal(pose.y, 0);
  assert.ok(pose.scaleX < 1 + 0.16 + 0.01);
  assert.ok(pose.scaleY > 0.86);
});

test('拖动：drabToOffset 有上限且对称；squishPose 有位移/旋转', () => {
  const right = dragToOffset(1000, 0, 360);
  const left = dragToOffset(-1000, 0, 360);
  assert.equal(right.x, 95);
  assert.equal(left.x, -95);
  assert.ok(right.y === 0 && left.y === 0);
  assert.equal(dragToOffset(0, 0).x, 0);

  const pose = squishPose(0.5, 60, 20);
  assert.ok(pose.rotate > 0);
  assert.ok(pose.x > 0);
  assert.ok(pose.y > 0);
  const transform = squishTransform(0.5, 60, 20);
  assert.match(transform, /^translate\(.+px, .+px\) rotate\(.+deg\) scale\(.+, .+\)$/);
});

test('stepSquish 对异常 dt / target 做钳制', () => {
  const s = createSquishState();
  stepSquish(s, 0, 1);
  assert.equal(s.amount, 0);
  stepSquish(s, 10, 0.5);
  assert.ok(Number.isFinite(s.amount));
  stepSquish(s, 1 / 60, Number.NaN);
  assert.ok(Number.isFinite(s.amount));
  assert.equal(clamp(5, 0, 1), 1);
});
