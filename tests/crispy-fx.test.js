import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_CONTOUR, BASE_NORMALS, PEACH_BODY_D, CORE_DENT_LIMITS,
  pointInPolygon, clipSegmentToPolygon, clipPolylineToPolygon, clampPointToBody,
  buildCrackNetwork, buildShardSpecs, simulateShardFlight, buildRemnantPlates,
  createCoreDentState, resetCoreDentState, imprintCoreDent, kickCoreDentRelease,
  stepCoreDentSpring, isCoreDentSpringSettled, deformCoreContour, coreDeformedPath, buildDentCreases,
} from '../src/crispy-fx.js';
import { squishyById } from '../src/squishies.js';
import { crispyById } from '../src/crispy.js';

function numbersInPath(d) {
  return (String(d).match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

function pathBounds(d) {
  const nums = numbersInPath(d);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < nums.length; i += 2) {
    const x = nums[i];
    const y = nums[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`路径含非有限坐标: ${d}`);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { w: maxX - minX, h: maxY - minY };
}

test('桃形轮廓同步：PEACH_BODY_D 同时存在于软桃与糖壳 SVG，皮表锚点与凹口判定准确', () => {
  assert.ok(squishyById('peach').art.includes(PEACH_BODY_D));
  assert.ok(crispyById('sugar-peach').art.includes(PEACH_BODY_D));
  assert.equal(BASE_CONTOUR.length, 70);
  assert.equal(BASE_NORMALS.length, 70);
  assert.equal(pointInPolygon({ x: 160, y: 168 }, BASE_CONTOUR), true);
  assert.equal(pointInPolygon({ x: 160, y: 82 }, BASE_CONTOUR), false, '桃顶心凹口 (160,82) 在桃形体外');
  assert.equal(pointInPolygon({ x: 20, y: 20 }, BASE_CONTOUR), false);

  for (const raw of [{ x: 160, y: 20 }, { x: 5, y: 170 }, { x: 315, y: 150 }, { x: -40, y: -40 }]) {
    const p = clampPointToBody(raw, { insetPx: 8 });
    assert.equal(pointInPolygon(p, BASE_CONTOUR), true, `外部点 ${JSON.stringify(raw)} 应收进桃形内`);
  }
});

test('线段与折线多边形裁剪：跨边界线段被截断，桃顶凹口外的折线不外溢', () => {
  // 横穿左侧身体的水平线只保留桃形内区间，且两端贴近边界。
  const spans = clipSegmentToPolygon({ x: -50, y: 150 }, { x: 380, y: 150 });
  assert.equal(spans.length, 1);
  assert.ok(spans[0].start.x > 40 && spans[0].start.x < 62, `左交点 ${spans[0].start.x}`);
  assert.ok(spans[0].end.x > 258 && spans[0].end.x < 280, `右交点 ${spans[0].end.x}`);

  // 从桃外穿过左肩再穿出的折线必须被裁成内部段，段中点全部在桃形内。
  const pieces = clipPolylineToPolygon(
    [{ x: 10, y: 30 }, { x: 95, y: 105 }, { x: 185, y: 95 }, { x: 310, y: 20 }],
    BASE_CONTOUR,
    5,
  );
  assert.ok(pieces.length >= 1);
  for (const piece of pieces) {
    for (let i = 0; i < piece.length - 1; i++) {
      const mid = { x: (piece[i].x + piece[i + 1].x) / 2, y: (piece[i].y + piece[i + 1].y) / 2 };
      assert.equal(pointInPolygon(mid, BASE_CONTOUR), true);
    }
  }
});

test('裂纹网络：确定性、1→3 级规模递增、所有折线段中点 100% 在桃形内、ribbon 为闭合多边形', () => {
  const origins = [{ x: 160, y: 150 }, { x: 104, y: 118 }, { x: 220, y: 172 }, { x: 152, y: 226 }];
  let totalSegments = 0;
  for (const o of origins) {
    const nets = [1, 2, 3].map((level) => buildCrackNetwork({ origin: o, level, seed: 918 + level * 13, previousOrigins: [o] }));
    const again = buildCrackNetwork({ origin: o, level: 3, seed: 918 + 3 * 13, previousOrigins: [o] });
    assert.deepEqual(nets[2], again, '同种子同输入必须生成完全相同的裂纹');
    assert.equal(nets[0].origin && pointInPolygon(nets[0].origin, BASE_CONTOUR), true);

    for (let li = 0; li < 3; li++) {
      const net = nets[li];
      assert.equal(net.level, li + 1);
      for (const group of [net.mains, net.branches]) {
        for (const item of group) {
          assert.ok(item.d.startsWith('M') && item.d.endsWith('Z'), '裂纹 ribbon 是闭合多边形而非虚线描边');
          assert.ok(!item.d.includes('NaN') && !item.lineD.includes('NaN'));
          for (let i = 0; i < item.points.length - 1; i++) {
            const a = item.points[i];
            const b = item.points[i + 1];
            totalSegments += 1;
            const midAbs = { x: (a.x + b.x) / 2 + net.origin.x, y: (a.y + b.y) / 2 + net.origin.y };
            assert.equal(pointInPolygon(midAbs, BASE_CONTOUR), true, `裂纹段中点越界: ${JSON.stringify(midAbs)}`);
          }
        }
      }
    }
    assert.ok(nets[1].mains.length + nets[1].peeks.length > nets[0].mains.length + nets[0].peeks.length, '2 级比 1 级更密');
    assert.ok(nets[2].peeks.length > nets[1].peeks.length, '3 级粉芯透缝多于 2 级');
    assert.ok(nets[1].branches.some((b) => b.kind === 'link'), '2 级以上应有横向连接桥构成多边形壳块');
  }
  assert.ok(totalSegments > 750, `应覆盖足够多的裂纹段做裁剪验证，实测 ${totalSegments}`);
});

test('裂纹撕裂口：两端尖锐狭长（长宽比 ≥3），2 级 1 处、3 级 2 处且中心错开，不再聚成圆斑', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const n1 = buildCrackNetwork({ origin: { x: 150, y: 158 }, level: 1, seed });
    assert.equal(n1.chips.length, 0);
    const n2 = buildCrackNetwork({ origin: { x: 150, y: 158 }, level: 2, seed });
    assert.equal(n2.chips.length, 1);
    const n3 = buildCrackNetwork({ origin: { x: 150, y: 158 }, level: 3, seed });
    assert.equal(n3.chips.length, 2);
    for (const chip of n3.chips) {
      assert.ok(chip.length / chip.halfWidth >= 3.2, `撕裂口应狭长：${chip.length} / ${chip.halfWidth}`);
      const b = pathBounds(chip.d);
      assert.ok(b.w > 4 && b.h > 4);
    }
    const [c1, c2] = n3.chips;
    const sep = Math.hypot(c1.center.x - c2.center.x, c1.center.y - c2.center.y);
    assert.ok(sep >= 18, `两个撕裂口中心应错开，实测距离 ${sep.toFixed(1)}`);
  }
});

test('壳片规格与弹道：正常 16 片、减少动态恒 4 片；前段爆发快、至少 1 次触地弹跳、永不穿地、末帧精确归零', () => {
  const staticSpecs = buildShardSpecs({ count: 16, reduced: true, seed: 1 });
  assert.equal(staticSpecs.length, 4, '减少动态无论默认 count 传多少都给 4 片静态壳');
  assert.ok(staticSpecs.every((s) => s.reduced && s.bounces.length === 0));

  const S = 440;
  for (let seed = 1; seed <= 25; seed++) {
    const specs = buildShardSpecs({ count: 16, seed, origins: [{ x: 130, y: 130 }, { x: 200, y: 175 }] });
    assert.equal(specs.length, 16);
    const ends = [];
    for (const spec of specs) {
      assert.ok(spec.floorY >= 83 && spec.floorY <= 92, '落点高度都在桃尖以下的舞台地面带');
      const sim = simulateShardFlight(spec, { stageSize: S });
      assert.ok(sim.bounces.length >= 1, `${spec.id} 至少落地弹跳一次`);
      assert.ok(sim.frames.length > 10);
      assert.ok(sim.frames.every((f) => Number.isFinite(f.dx) && Number.isFinite(f.dy) && Number.isFinite(f.rot)));
      for (const f of sim.frames) {
        const absY = spec.floorY + (f.dy / S) * 100;
        assert.ok(absY <= spec.floorY + 1e-6, `碎片穿透地面：absY=${absY} floorY=${spec.floorY}`);
      }
      const last = sim.frames[sim.frames.length - 1];
      assert.equal(last.dx, 0);
      assert.equal(last.dy, 0);
      ends.push(sim.endX);
    }
    ends.sort((a, b) => a - b);
    assert.ok(ends[0] >= 14 && ends[ends.length - 1] <= 86, `碎片散布在舞台内（14%–86%），实测 ${ends[0]}..${ends[15]}`);
    assert.ok(ends[ends.length - 1] - ends[0] >= 40, `落点横向总跨度应 ≥40% 舞台宽，实测 ${(ends[15] - ends[0]).toFixed(1)}`);
  }
});

test('残壳多边形：默认 10 片、带壳壁横截面 band 与内断面线、索引合法', () => {
  const plates = buildRemnantPlates({ count: 10, seed: 2026 });
  assert.ok(plates.length >= 8 && plates.length <= 12);
  assert.equal(new Set(plates.map((p) => p.id)).size, plates.length);
  for (const p of plates) {
    assert.ok(p.d.startsWith('M') && p.d.endsWith('Z'));
    assert.ok(p.bandD.startsWith('M') && p.bandD.endsWith('Z'));
    assert.ok(p.innerLineD.startsWith('M'));
    assert.ok(Number.isInteger(p.contourIndex) && p.contourIndex >= 0 && p.contourIndex < BASE_CONTOUR.length);
    assert.ok(Math.hypot(p.outward.x, p.outward.y) > 0.9 && Math.hypot(p.outward.x, p.outward.y) < 1.1);
  }
});

test('软芯塑性凹痕：按压形成持久内缩；松手有回弹过冲；弹簧稳定后回到零摆动平衡形状而非原圆桃', () => {
  const s = createCoreDentState();
  imprintCoreDent(s, { x: 108, y: 120, strength: 14 });
  imprintCoreDent(s, { x: 214, y: 128, strength: 12 });
  imprintCoreDent(s, { x: 92, y: 182, strength: 10 });

  const equilibriumD = coreDeformedPath(s, { wobble: 0 });
  const deformed = deformCoreContour(s, { wobble: 0 });
  // 内缩定义：轮廓点沿外法线方向位移为负。
  const inwardDepths = deformed.map((p, i) => -(p.dx * BASE_NORMALS[i].x + p.dy * BASE_NORMALS[i].y));
  assert.ok(Math.max(...inwardDepths) >= 10, `按压后轮廓应有 ≥10 SVG 单位内缩，实测 ${Math.max(...inwardDepths).toFixed(2)}`);
  assert.ok(buildDentCreases(s).length === s.dents.length);

  // 松手后马上积分若干帧：应出现向外回弹（wobble < 0），形状随之变化。
  kickCoreDentRelease(s, 1.4, false);
  let minWobble = Infinity;
  for (let i = 0; i < 8; i++) {
    stepCoreDentSpring(s, 1 / 60);
    minWobble = Math.min(minWobble, s.wobble);
  }
  assert.ok(minWobble < -0.02, `松手应有回弹过冲（wobble 变负），实测 ${minWobble}`);
  assert.notEqual(coreDeformedPath(s), equilibriumD, '回弹过程中轮廓围绕平衡形状摆动');

  // 继续积分到静止（上限 5 秒），凹痕深度和位置完全保留。
  let steps = 8;
  while (!isCoreDentSpringSettled(s) && steps < 300) {
    stepCoreDentSpring(s, 1 / 60);
    steps += 1;
  }
  assert.equal(isCoreDentSpringSettled(s), true, `弹簧应在 5 秒内稳定（实际 ${(steps / 60).toFixed(2)}s）`);
  assert.equal(s.wobble, 0);
  assert.equal(coreDeformedPath(s), equilibriumD, '稳定后形状与零摆动凹痕平衡形状逐字节一致（凹痕留存）');
  assert.notEqual(coreDeformedPath(s), coreDeformedPath(createCoreDentState()), '绝不会弹回没捏过的圆桃');
});

test('软芯凹痕上限与容错：相近凹痕合并不超上限；高频猛揉 120 次也不穿模、不产生 NaN', () => {
  const s = createCoreDentState();
  for (let i = 0; i < 120; i++) {
    imprintCoreDent(s, { x: 70 + (i * 37) % 180, y: 75 + (i * 53) % 170, strength: 24 });
    for (let k = 0; k < 4; k++) stepCoreDentSpring(s, 1 / 60);
  }
  assert.ok(s.dents.length <= CORE_DENT_LIMITS.maxDents, `凹痕数 ${s.dents.length} 不超过 ${CORE_DENT_LIMITS.maxDents}`);
  for (const d of s.dents) assert.ok(d.depth <= CORE_DENT_LIMITS.maxDentDepth && Number.isFinite(d.depth));
  const def = deformCoreContour(s);
  for (const p of def) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(Math.hypot(p.x - 160, p.y - 168) >= 38, '轮廓点不会被拉穿桃心');
  }
  // 防局部打结：任意相邻轮廓点的间距不得塌缩到接近 0（不交叉）。
  let minAdj = Infinity;
  for (let i = 0; i < def.length; i++) {
    const q = def[(i + 1) % def.length];
    minAdj = Math.min(minAdj, Math.hypot(q.x - def[i].x, q.y - def[i].y));
  }
  assert.ok(minAdj >= 2.2, `相邻轮廓点最小间距应 ≥2.2 SVG 单位（实测 ${minAdj.toFixed(2)}），不折叠自交`);

  // 减少动态效果：高阻尼单调收敛、无负向回弹过冲，凹痕依然留存。
  const sr = createCoreDentState();
  imprintCoreDent(sr, { x: 120, y: 120, strength: 12 });
  kickCoreDentRelease(sr, 1.5, true);
  let reducedSteps = 0;
  let minReducedWobble = Infinity;
  while (!stepCoreDentSpring(sr, 1 / 60, { reduced: true }) && reducedSteps < 60) {
    minReducedWobble = Math.min(minReducedWobble, sr.wobble);
    reducedSteps += 1;
  }
  assert.equal(isCoreDentSpringSettled(sr), true, '减少动态下 1 秒内收敛静止');
  assert.ok(minReducedWobble >= 0, `减少动态下不应有向外回弹过冲，实测最小 wobble ${minReducedWobble}`);

  // NaN / 非法输入不破坏状态，reset 完整归零。
  imprintCoreDent(sr, { x: NaN, y: 'bad', strength: 'abc' });
  assert.ok(Number.isFinite(sr.wobble));
  resetCoreDentState(sr);
  assert.deepEqual(sr, { dents: [], wobble: 0, wobbleVelocity: 0, imprints: 0 });
  assert.equal(coreDeformedPath(sr).startsWith('M 160 96'), true);
});
