/**
 * 脆皮捏捏视觉与形变纯函数模块（零 DOM、零依赖、Node 与浏览器共用）。
 * 只产出几何坐标、SVG path 字符串、弹道关键帧和塑性凹痕状态，不碰 document / window。
 */

export const CRISPY_BODY_CENTER = Object.freeze({ x: 160, y: 168 });

/** 与 squishies.js 的 PEACH_BODY / crispy.js 的 SUGAR_PEACH_BODY 完全同一组三次贝塞尔控制点。 */
export const PEACH_BODY_SEGMENTS = Object.freeze([
  Object.freeze([[160, 96], [143, 66], [111, 52], [86, 60]]),
  Object.freeze([[86, 60], [52, 70], [44, 108], [52, 150]]),
  Object.freeze([[52, 150], [60, 196], [97, 240], [144, 270]]),
  Object.freeze([[144, 270], [153, 277], [167, 277], [176, 270]]),
  Object.freeze([[176, 270], [223, 240], [260, 196], [268, 150]]),
  Object.freeze([[268, 150], [276, 108], [268, 70], [234, 60]]),
  Object.freeze([[234, 60], [209, 52], [177, 66], [160, 96]]),
]);

export const PEACH_BODY_D =
  'M 160 96 C 143 66 111 52 86 60 C 52 70 44 108 52 150 C 60 196 97 240 144 270 ' +
  'C 153 277 167 277 176 270 C 223 240 260 196 268 150 C 276 108 268 70 234 60 ' +
  'C 209 52 177 66 160 96 Z';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const r2 = (n) => Math.round(n * 100) / 100;
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => String(Number(n.toFixed(2)));

/** 确定性 PRNG（mulberry32 变体），让裂纹/壳片在 Node 单测里可复现。 */
export function createSeededRandom(seed = 1) {
  let a = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cubicAt(seg, t) {
  const [p0, p1, p2, p3] = seg;
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    y: a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
  };
}

/** 采样桃形闭合轮廓（不含重复终点），每段 samplesPerSegment 个点。 */
export function samplePeachContour(samplesPerSegment = 10) {
  const n = Math.max(4, Math.floor(Number(samplesPerSegment) || 10));
  const pts = [];
  for (const seg of PEACH_BODY_SEGMENTS) {
    for (let i = 0; i < n; i++) {
      const p = cubicAt(seg, i / n);
      pts.push({ x: r2(p.x), y: r2(p.y) });
    }
  }
  return pts;
}

/** 给闭合轮廓计算单位外法线（用质心方向自动校正朝向）。 */
export function contourNormals(points, center = CRISPY_BODY_CENTER) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    let nx = -ty / len;
    let ny = tx / len;
    if ((points[i].x - center.x) * nx + (points[i].y - center.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    out.push({ x: nx, y: ny });
  }
  return out;
}

export const BASE_CONTOUR = Object.freeze(samplePeachContour(10).map(Object.freeze));
export const BASE_NORMALS = Object.freeze(contourNormals(BASE_CONTOUR).map(Object.freeze));

/** 射线法判断点是否在多边形内。 */
export function pointInPolygon(point, polygon = BASE_CONTOUR) {
  const px = Number(point?.x) || 0;
  const py = Number(point?.y) || 0;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** 把一条线段精确裁剪到（允许凹多边形的）多边形内部，返回 0..n 段保留区间。 */
export function clipSegmentToPolygon(a, b, polygon = BASE_CONTOUR) {
  const ts = [0, 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const c = polygon[j];
    const d = polygon[i];
    const ex = d.x - c.x;
    const ey = d.y - c.y;
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-9) continue;
    const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / denom;
    const u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / denom;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  ts.sort((p, q) => p - q);
  const kept = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const t0 = ts[i];
    const t1 = ts[i + 1];
    if (t1 - t0 < 1e-6) continue;
    const tm = (t0 + t1) / 2;
    const mid = { x: a.x + dx * tm, y: a.y + dy * tm };
    if (pointInPolygon(mid, polygon)) kept.push([t0, t1]);
  }
  // 相邻区间合并，避免产生重复顶点。
  const merged = [];
  for (const seg of kept) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last[1] - seg[0]) < 1e-4) last[1] = seg[1];
    else merged.push(seg.slice());
  }
  if (merged.length !== 1) {
    // 非凸轮廓上两点连线可能穿过后退回自身内部两段；返回第一段主段由 polyline 调用方逐段串接。
    return merged.map(([t0, t1]) => ({
      start: { x: a.x + dx * t0, y: a.y + dy * t0 },
      end: { x: a.x + dx * t1, y: a.y + dy * t1 },
    }));
  }
  const [t0, t1] = merged[0];
  return [{ start: { x: a.x + dx * t0, y: a.y + dy * t0 }, end: { x: a.x + dx * t1, y: a.y + dy * t1 } }];
}

/** 把折线裁剪到多边形内，返回若干条连续折线（丢弃过短的碎屑段）。 */
export function clipPolylineToPolygon(points, polygon = BASE_CONTOUR, minLength = 5) {
  const pieces = [];
  let current = [];
  const flush = () => {
    if (current.length >= 2) {
      let length = 0;
      for (let i = 1; i < current.length; i++) {
        length += Math.hypot(current[i].x - current[i - 1].x, current[i].y - current[i - 1].y);
      }
      if (length >= minLength) pieces.push(current);
    }
    current = [];
  };
  for (let i = 0; i < points.length - 1; i++) {
    const spans = clipSegmentToPolygon(points[i], points[i + 1], polygon);
    const first = spans[0];
    const last = spans[spans.length - 1];
    if (!spans.length) {
      flush();
      continue;
    }
    if (spans.length === 1) {
      const { start, end } = first;
      if (!current.length) current.push(start);
      else if (Math.hypot(current[current.length - 1].x - start.x, current[current.length - 1].y - start.y) > 0.8) {
        flush();
        current.push(start);
      }
      current.push(end);
    } else {
      // 极少见的跨凹口两段：第一段接上，第二段另起。
      if (!current.length) current.push(first.start);
      current.push(first.end);
      flush();
      current.push(last.start, last.end);
    }
  }
  flush();
  return pieces;
}

export function polylineD(points) {
  return points.map((p, i) => `${i ? 'L' : 'M'} ${fmt(r1(p.x))} ${fmt(r1(p.y))}`).join(' ');
}

export function polygonD(points) {
  return `${points.map((p, i) => `${i ? 'L' : 'M'} ${fmt(r1(p.x))} ${fmt(r1(p.y))}`).join(' ')} Z`;
}

/** 由折线生成从根部 wStart 平滑收尖到尖端 wEnd 的闭合多边形（硬糖裂缝的尖锐感来源）。 */
export function taperedRibbonD(points, wStart = 2.8, wEnd = 0.25) {
  if (!points || points.length < 2) return '';
  const n = points.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    const t = i / (n - 1);
    const w = (wStart * Math.pow(1 - t, 0.78) + wEnd * t) / 2;
    left.push({ x: points[i].x + nx * w, y: points[i].y + ny * w });
    right.push({ x: points[i].x - nx * w, y: points[i].y - ny * w });
  }
  return polygonD([...left, ...right.reverse()]);
}

/** 把屏幕坐标点沿桃形内部方向收拢：保证落在桃形体内，且尽量贴近指尖。 */
export function clampPointToBody(point, { polygon = BASE_CONTOUR, center = CRISPY_BODY_CENTER, insetPx = 9 } = {}) {
  let p = { x: Number(point?.x) || center.x, y: Number(point?.y) || center.y };
  if (Number.isFinite(p.x) && Number.isFinite(p.y) && pointInPolygon(p, polygon)) {
    // 离外轮廓至少 insetPx：沿指向中心的射线找最近边交点做内缩保护。
    const dx = center.x - p.x;
    const dy = center.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    // 沿反方向找边界距离
    let boundaryDist = 0;
    for (let s = 1; s <= 140; s += 2) {
      const q = { x: p.x - ux * s, y: p.y - uy * s };
      if (!pointInPolygon(q, polygon)) break;
      boundaryDist = s;
    }
    if (boundaryDist < insetPx) {
      const push = insetPx - boundaryDist;
      p = { x: p.x + ux * push, y: p.y + uy * push };
    }
    return { x: r1(p.x), y: r1(p.y) };
  }
  // 在外部：沿中心到该点方向二分查找最远的内部点。
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    const q = { x: center.x + dx * mid, y: center.y + dy * mid };
    if (pointInPolygon(q, polygon)) lo = mid;
    else hi = mid;
  }
  return {
    x: r1(center.x + dx * Math.max(0, lo - 0.08)),
    y: r1(center.y + dy * Math.max(0, lo - 0.08)),
  };
}

/** 闭合轮廓转 Catmull-Rom 三次贝塞尔平滑路径。 */
export function smoothClosedPath(points) {
  const n = points.length;
  if (n < 3) return '';
  let d = `M ${fmt(r2(points[0].x))} ${fmt(r2(points[0].y))}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${fmt(r2(c1x))} ${fmt(r2(c1y))} ${fmt(r2(c2x))} ${fmt(r2(c2y))} ${fmt(r2(p2.x))} ${fmt(r2(p2.y))}`;
  }
  return `${d} Z`;
}

/* ------------------------------------------------------------------ */
/* 裂纹网络：收尖 ribbon + 连接桥（不规则多边形壳块）+ 露粉芯深缝 + 崩口  */
/* ------------------------------------------------------------------ */

function translatePoints(points, origin) {
  return points.map((p) => ({ x: p.x - origin.x, y: p.y - origin.y }));
}

/**
 * 生成一级裂纹数据。所有返回 path 坐标均为相对 origin 的局部坐标（方便以原点为中心做 scale 生长动画）。
 */
export function buildCrackNetwork({
  origin = { x: 160, y: 160 },
  level = 1,
  seed = 1,
  previousOrigins = [],
  polygon = BASE_CONTOUR,
} = {}) {
  const lv = clamp(Math.round(Number(level) || 1), 1, 3);
  const rand = createSeededRandom((seed >>> 0) ^ Math.imul(lv, 2654435761));
  const o = clampPointToBody(origin, { polygon, insetPx: 8 });
  const baseAngle = rand() * Math.PI * 2;
  const armsCount = [0, 5, 7, 8][lv];
  const lengthRange = [[0, 0], [44, 78], [66, 114], [88, 148]][lv];
  const widthScale = [0, 0.96, 1.06, 1.14][lv];
  const arms = [];

  for (let i = 0; i < armsCount; i++) {
    let angle = baseAngle + (Math.PI * 2 * i) / armsCount + (rand() - 0.5) * 0.58;
    // 避开直接戳进眼睛中心的角度留白交给图层顺序处理；长度随机制造参差，拒绝等长星号。
    const len = lengthRange[0] + rand() * (lengthRange[1] - lengthRange[0]);
    const segs = 4 + Math.floor(rand() * 3);
    const pts = [{ x: o.x, y: o.y }];
    let x = o.x;
    let y = o.y;
    for (let s = 0; s < segs; s++) {
      // 脆性材料沿解理面转折，角度有折角但整体朝外。
      const kink = (rand() - 0.5) * (s === 0 ? 0.5 : 0.92);
      angle += kink;
      const step = (len / segs) * (0.68 + rand() * 0.72);
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      pts.push({ x, y });
    }
    arms.push(pts);
  }

  const mains = [];
  const branches = [];
  const hairs = [];
  const peeks = [];
  const highlights = [];
  const facets = [];
  const chips = [];

  const pushClipped = (target, pts, wStart, wEnd, kind) => {
    const pieces = clipPolylineToPolygon(pts, polygon, 5);
    for (const piece of pieces) {
      const local = translatePoints(piece, o);
      target.push({ d: taperedRibbonD(local, wStart, wEnd), lineD: polylineD(local), points: local, kind, wStart });
    }
  };

  arms.forEach((pts, i) => {
    const w0 = (1.75 + rand() * 0.72) * widthScale;
    pushClipped(mains, pts, w0, 0.22, 'main');

    // 反光边缘：沿左上方偏移一点的高光折线，产生糖壳断面折射感。
    const clipped = clipPolylineToPolygon(pts, polygon, 8)[0];
    if (clipped && clipped.length >= 2) {
      const shifted = clipped.map((p) => ({ x: p.x - o.x - 1.15, y: p.y - o.y - 1.15 }));
      highlights.push(polylineD(shifted));
      // 2、3 级主裂缝内部透出软芯粉色：沿前段画一条窄粉芯带，读作“裂缝里露出桃肉”。
      if (lv >= 2 && (i % 2 === 0 || lv === 3)) {
        const frac = lv === 3 ? 0.68 : 0.56;
        const inner = clipped.slice(0, Math.max(2, Math.ceil(clipped.length * frac))).map((p) => ({ x: p.x - o.x, y: p.y - o.y }));
        peeks.push(taperedRibbonD(inner, w0 * 0.52, 0.18));
      }
    }

    // 侧枝：沿主枝顶点以 35–62 度分叉，长度递减。
    for (let k = 1; k < pts.length - 1; k++) {
      const prob = [0, 0.38, 0.56, 0.7][lv];
      if (rand() > prob) continue;
      const parentAngle = Math.atan2(pts[k].y - pts[k - 1].y, pts[k].x - pts[k - 1].x);
      const dir = rand() < 0.5 ? -1 : 1;
      let ba = parentAngle + dir * (0.58 + rand() * 0.52);
      const blen = (18 + rand() * 28) * (0.78 + lv * 0.14);
      const bsegs = 2 + Math.floor(rand() * 2);
      const bpts = [{ x: pts[k].x, y: pts[k].y }];
      let bx = pts[k].x;
      let by = pts[k].y;
      for (let s = 0; s < bsegs; s++) {
        ba += (rand() - 0.5) * 0.7;
        const step = blen / bsegs;
        bx += Math.cos(ba) * step;
        by += Math.sin(ba) * step;
        bpts.push({ x: bx, y: by });
      }
      pushClipped(branches, bpts, w0 * (0.46 + rand() * 0.18), 0.12, 'branch');
    }
  });

  // 横向连接桥：把相邻主枝中段用折线连起来，形成不规则多边形壳块（不再只是放射星号）。
  const linkCount = [0, 1, 3, 5][lv];
  for (let i = 0; i < armsCount && linkCount > 0; i++) {
    if (i >= linkCount) break;
    const a = arms[i];
    const b = arms[(i + 1) % armsCount];
    const ra = 0.34 + rand() * 0.3;
    const rb = 0.36 + rand() * 0.32;
    const idxA = Math.min(a.length - 1, Math.max(1, Math.round(ra * (a.length - 1))));
    const idxB = Math.min(b.length - 1, Math.max(1, Math.round(rb * (b.length - 1))));
    const p0 = a[idxA];
    const p2 = b[idxB];
    const mx = (p0.x + p2.x) / 2 + (rand() - 0.5) * 16;
    const my = (p0.y + p2.y) / 2 + (rand() - 0.5) * 16;
    const linkPts = [p0, { x: mx, y: my }, p2];
    const w = (1.25 + rand() * 0.65) * widthScale;
    pushClipped(branches, linkPts, w, w * 0.72, 'link');
  }

  // 细糖釉发丝纹：不抢主裂缝，只填壳面张力细节。
  const hairCount = [0, 2, 4, 7][lv];
  for (let i = 0; i < hairCount; i++) {
    const anchorArm = arms[i % arms.length];
    const k = 1 + Math.floor(rand() * (anchorArm.length - 1));
    const p = anchorArm[k];
    let ha = rand() * Math.PI * 2;
    const hpts = [{ x: p.x, y: p.y }];
    let hx = p.x;
    let hy = p.y;
    for (let s = 0; s < 3; s++) {
      ha += (rand() - 0.5) * 0.9;
      hx += Math.cos(ha) * (5 + rand() * 8);
      hy += Math.sin(ha) * (5 + rand() * 8);
      hpts.push({ x: hx, y: hy });
    }
    for (const piece of clipPolylineToPolygon(hpts, polygon, 4)) {
      hairs.push(polylineD(translatePoints(piece, o)));
    }
  }

  // 撕裂口（open fissure）：两端尖锐的狭长裂口露出粉芯，不用圆孔（圆孔聚在一起会像爪印/圆斑）。
  const makeSlit = (cx, cy, angle, length, halfWidth) => {
    const build = (len, hw) => {
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const px = -sa;
      const py = ca;
      const stations = [-0.5, -0.27, 0, 0.26, 0.5];
      const profile = [0.05, 0.74, 1, 0.68, 0.05];
      const left = [];
      const right = [];
      for (let i = 0; i < stations.length; i++) {
        const along = stations[i] * len;
        const w = i === 0 || i === stations.length - 1 ? hw * 0.05 : hw * profile[i] * (0.84 + rand() * 0.32);
        const bx = cx + ca * along;
        const by = cy + sa * along;
        left.push({ x: bx + px * w, y: by + py * w });
        right.push({ x: bx - px * w, y: by - py * w });
      }
      return [...left, ...right.reverse()].map((p) => {
        let q = p;
        for (let k = 0; k < 10 && !pointInPolygon(q, polygon); k++) {
          q = { x: cx + (q.x - cx) * 0.78, y: cy + (q.y - cy) * 0.78 };
        }
        return q;
      });
    };
    return {
      rimD: polygonD(translatePoints(build(length * 1.12, halfWidth * 1.55), o)),
      d: polygonD(translatePoints(build(length, halfWidth), o)),
      center: { x: r1(cx - o.x), y: r1(cy - o.y) },
      length: r1(length),
      halfWidth: r1(halfWidth),
    };
  };

  if (lv >= 2) {
    const a0 = rand() * Math.PI;
    chips.push(makeSlit(o.x, o.y, a0, 14 + rand() * 5 + lv * 1.5, 2.9 + lv * 0.45 + rand() * 0.8));
    if (lv === 3) {
      // 第二道撕裂口沿主裂口法向错开 24–34 单位，避免堆成一团圆斑。
      const dist = 24 + rand() * 10;
      const perp = a0 + Math.PI / 2 + (rand() - 0.5) * 0.4;
      const c2 = clampPointToBody({ x: o.x + Math.cos(perp) * dist, y: o.y + Math.sin(perp) * dist }, { polygon, insetPx: 10 });
      chips.push(makeSlit(c2.x, c2.y, a0 + (rand() - 0.5) * 0.5, 18 + rand() * 7, 2.7 + rand() * 0.9));
    }
  }

  // 微微翘起的壳片亮面：极低透明度的暖金多边形，只在 2、3 级出现。
  const facetCount = lv === 1 ? 0 : lv === 2 ? 3 : 5;
  for (let i = 0; i < facetCount && i < mains.length; i++) {
    const m = mains[i];
    const mp = m.points[Math.min(m.points.length - 1, 2)];
    const angle = Math.atan2(mp.y, mp.x) + 1.1;
    const size = 10 + rand() * 12;
    const f = [
      { x: mp.x + Math.cos(angle) * size, y: mp.y + Math.sin(angle) * size },
      { x: mp.x + Math.cos(angle + 1.1) * size * 0.85, y: mp.y + Math.sin(angle + 1.1) * size * 0.85 },
      { x: mp.x + Math.cos(angle + 2.5) * size * 0.7, y: mp.y + Math.sin(angle + 2.5) * size * 0.7 },
    ];
    facets.push(polygonD(f));
  }

  return {
    level: lv,
    origin: o,
    mains,
    branches,
    hairs,
    highlights,
    peeks,
    facets,
    chips,
  };
}

/* ------------------------------------------------------------------ */
/* 糖壳碎片：重力 + 地面弹跳弹道（纯 transform 位移）                     */
/* ------------------------------------------------------------------ */

export const SHARD_OUTLINES = Object.freeze([
  Object.freeze([[-22, -12], [8, -22], [24, -6], [15, 19], [-14, 16]]),
  Object.freeze([[-24, -4], [-4, -22], [22, -14], [18, 18], [-10, 22]]),
  Object.freeze([[-18, -20], [20, -12], [24, 12], [-6, 22], [-23, 6]]),
  Object.freeze([[-22, -16], [14, -21], [23, 8], [4, 23], [-20, 12]]),
  Object.freeze([[-14, -23], [21, -15], [24, 7], [9, 22], [-23, 9], [-25, -8]]),
  Object.freeze([[-20, -8], [2, -23], [24, -3], [13, 21], [-17, 19]]),
]);

/** SVG 320 坐标 → 舞台百分比坐标（.squishy 为 left:11%, bottom:12%, width:78%, 正方形）。 */
export function svgPointToStagePercent(point) {
  return { x: 11 + (point.x / 320) * 78, y: 10 + (point.y / 320) * 78 };
}

export function buildShardSpecs({ count = 16, seed = 1, origins = [{ x: 160, y: 160 }], reduced = false } = {}) {
  const rand = createSeededRandom(seed);
  const list = origins.length ? origins : [{ x: 160, y: 160 }];
  if (reduced) {
    const staticPositions = [
      { x: 25, y: 87.5, rot: -22, scale: 0.86 },
      { x: 72, y: 88.5, rot: 31, scale: 0.92 },
      { x: 39, y: 90, rot: 14, scale: 0.74 },
      { x: 61, y: 86.8, rot: -35, scale: 0.8 },
    ];
    return staticPositions.slice(0, 4).map((p, i) => ({
      id: `static-${i}`,
      startX: p.x,
      startY: p.y,
      endX: p.x,
      floorY: p.y,
      size: 28,
      outline: SHARD_OUTLINES[i % SHARD_OUTLINES.length],
      variant: i % 3,
      rot: p.rot,
      scaleFinal: p.scale,
      delay: 0,
      duration: 0,
      pan: (p.x - 50) / 50,
      bounces: [],
      frames: [],
      reduced: true,
    }));
  }

  const total = clamp(Math.round(Number(count) || 16), 4, 24);
  const specs = [];
  for (let i = 0; i < total; i++) {
    const origin = svgPointToStagePercent(list[i % list.length]);
    // 360 度方向均匀分布并带角度抖动：cos(angle) 自然给出中间多、两头少的水平落点。
    const angle = (Math.PI * 2 * i) / total + (rand() - 0.5) * 0.42;
    const startX = clamp(origin.x + Math.cos(angle) * (2.5 + rand() * 6), 18, 82);
    const startY = clamp(origin.y + Math.sin(angle) * (2 + rand() * 5), 28, 56);
    const floorY = 83.4 + rand() * 7.8; // 落在舞台地面椭圆（83.4–91.2%），都在桃形最下尖（约 77%）之下
    // 大壳片向外弹得远；小糖渣轻、质量小，更多直接落在软芯正下方的地面阴影里，填满底座周围。
    const isLarge = i < Math.min(10, total);
    const horizSign = i % 2 === 0 ? 1 : -1;
    const vx = isLarge
      ? horizSign * (84 + Math.abs(Math.cos(angle)) * 100 + rand() * 34)
      : horizSign * (12 + rand() * 36);
    const vy = isLarge ? -(58 + rand() * 48) + Math.sin(angle) * 18 : -(34 + rand() * 42);
    const spin = (rand() - 0.5) * 920;
    const baseRot = (rand() - 0.5) * 160;
    const size = isLarge ? 21 + rand() * 19 : 10 + rand() * 10;
    const scaleFinal = 0.72 + (floorY - 83.4) * 0.045 + rand() * 0.12;
    specs.push({
      id: `shard-${i}`,
      startX: r2(startX),
      startY: r2(startY),
      floorY: r2(floorY),
      vx: r2(vx),
      vy: r2(vy),
      spin: r2(spin),
      baseRot: r2(baseRot),
      gravity: r2(690 + rand() * 70),
      dragH: r2(6.4 + rand() * 1.2),
      dragV: 0.5,
      size: r1(size),
      outline: SHARD_OUTLINES[Math.floor(rand() * SHARD_OUTLINES.length)],
      variant: i % 3,
      scaleFinal: r2(scaleFinal),
      delay: Math.round(rand() * 38 + (i % 4) * 7),
      pan: r2(clamp((startX - 50) / 42, -0.85, 0.85)),
      reduced: false,
    });
  }
  return specs;
}

/** 模拟单块碎片弹道；所有帧的 dx/dy 相对最终落点 (endX, floorY)，CSS 只需固定 left/top、动画 transform。 */
export function simulateShardFlight(spec, { stageSize = 440 } = {}) {
  const S = Math.max(160, Number(stageSize) || 440);
  if (spec.reduced) {
    return { endX: spec.endX, floorY: spec.floorY, durationMs: 0, frames: [], bounces: [] };
  }
  const dt = 1 / 120;
  const gravity = Number(spec.gravity) || 670;
  const dragH = Number(spec.dragH) || 7;
  const dragV = Number(spec.dragV ?? 0.5);
  let x = spec.startX;
  let y = spec.startY;
  let vx = spec.vx;
  let vy = spec.vy;
  let rot = spec.baseRot;
  let spin = spec.spin;
  let bounces = 0;
  const bounceEvents = [];
  const raw = [];
  const duration = 1.12;

  for (let t = 0; t <= duration + 1e-6; t += dt) {
    const sc = spec.scaleFinal * (0.56 + 0.44 * Math.min(1, t / 0.065));
    const opacity = Math.min(1, 0.4 + t / 0.025);
    raw.push({ t: Math.min(t, duration), x, y, rot, sc, opacity: r2(opacity) });
    if (t >= duration - 1e-6) break;
    vx *= Math.exp(-dragH * dt);
    vy = vy * Math.exp(-dragV * dt) + gravity * dt;
    x += vx * dt;
    y += vy * dt;
    rot += spin * dt;
    if (y >= spec.floorY) {
      y = spec.floorY;
      if (Math.abs(vy) > 15 && bounces < 2) {
        const impact = Math.abs(vy);
        bounceEvents.push({ t: r2(t + dt), x: r2(x), strength: r2(clamp(impact / 150, 0.35, 1)) });
        vy = -impact * 0.38;
        vx *= 0.56;
        spin *= 0.5;
        bounces += 1;
      } else {
        vy = 0;
        vx *= Math.exp(-11 * dt);
        spin *= Math.exp(-12 * dt);
      }
    }
  }
  // 最后 0.2 秒平滑收束到静止落点（消除残余亚像素滚动）。
  const last = raw[raw.length - 1];
  const endX = clamp(last.x, 11, 89);
  const endRot = last.rot;
  for (const f of raw) {
    if (f.t > duration - 0.2) {
      const k = (duration - f.t) / 0.2;
      const ease = k * k * (3 - 2 * k);
      f.x = endX + (f.x - endX) * ease;
      f.rot = endRot + (f.rot - endRot) * ease;
    }
    if (f.y > spec.floorY) f.y = spec.floorY;
  }
  const endFrame = raw[raw.length - 1];
  endFrame.x = endX;
  endFrame.rot = r1(endRot);

  // 每 4 个积分步取一帧（30fps 采样关键帧，线性插值下视觉上等于平滑曲线，同时减少关键帧对象数）。
  const frames = [];
  for (let i = 0; i < raw.length; i += 4) {
    const f = raw[i];
    frames.push({
      dx: r1(((f.x - endX) / 100) * S),
      dy: r1(((f.y - spec.floorY) / 100) * S),
      rot: r1(f.rot),
      scale: r2(f.sc),
      opacity: f.opacity,
    });
  }
  const lastMapped = {
    dx: 0,
    dy: 0,
    rot: r1(endFrame.rot),
    scale: r2(spec.scaleFinal),
    opacity: 1,
  };
  frames.push(lastMapped);
  return {
    endX: r2(endX),
    floorY: spec.floorY,
    durationMs: Math.round(duration * 1000),
    frames,
    bounces: bounceEvents,
  };
}

/* ------------------------------------------------------------------ */
/* 残壳附着：外轮廓贴合糖壳外弧 + 锯齿内断面 + 浅金壳壁横截面             */
/* ------------------------------------------------------------------ */

export function buildRemnantPlates({ count = 10, seed = 2026, contour = BASE_CONTOUR, normals = BASE_NORMALS } = {}) {
  const rand = createSeededRandom(seed);
  const total = clamp(Math.round(Number(count) || 10), 4, 16);
  const n = contour.length;
  const slot = n / total;
  const plates = [];

  for (let k = 0; k < total; k++) {
    const centerFloat = k * slot + slot * 0.5 + (rand() - 0.5) * 1.6;
    const halfSpan = 1.35 + rand() * 1.35;
    const i0 = ((Math.round(centerFloat - halfSpan) % n) + n) % n;
    const i1Raw = Math.round(centerFloat + halfSpan);
    const outerPts = [];
    const innerPts = [];
    const innerOutPts = [];
    const baseInset = 13 + rand() * 14;

    // 从 i0 走到 i1（允许跨 0 点取模），正向为外弧，反向为内锯齿。
    const indices = [];
    for (let idx = i0, guard = 0; guard < n; idx = (idx + 1) % n, guard++) {
      indices.push(idx);
      if (idx === ((i1Raw % n) + n) % n) break;
    }
    for (const idx of indices) {
      const c = contour[idx];
      const nm = normals[idx];
      outerPts.push({ x: c.x + nm.x * 2.3, y: c.y + nm.y * 2.3 });
      const inset = clamp(baseInset * (0.62 + rand() * 0.85), 9, 32);
      const q = { x: c.x - nm.x * inset, y: c.y - nm.y * inset, nx: nm.x, ny: nm.y };
      innerPts.push(q);
      innerOutPts.push({ x: q.x + nm.x * 3.6, y: q.y + nm.y * 3.6 });
    }
    // 跳过跨桃顶深凹口（索引 0 为 (160,96) 凹点）的簇：横跨凹口的桥接多边形会在梗下自交出一个小环。
    if (indices.includes(0)) continue;
    if (outerPts.length < 3) continue;
    const innerRev = innerPts.slice().reverse();
    const bandPts = [...innerRev, ...innerOutPts];
    const poly = [...outerPts, ...innerRev];
    const innerD = polylineD(innerRev);
    const mid = contour[indices[Math.floor(indices.length / 2)]];
    const nm = normals[indices[Math.floor(indices.length / 2)]];
    // 壳面高光小片：外弧向内 7–11 单位处的一小段折线
    const h0 = outerPts[1] || outerPts[0];
    const h1 = outerPts[Math.max(1, outerPts.length - 2)] || outerPts[outerPts.length - 1];

    plates.push({
      id: `plate-${k}`,
      d: polygonD(poly),
      bandD: polygonD(bandPts),
      innerLineD: innerD,
      glintD: polylineD([
        { x: h0.x - nm.x * 7.5, y: h0.y - nm.y * 7.5 },
        { x: (h0.x + h1.x) / 2 - nm.x * 8.5, y: (h0.y + h1.y) / 2 - nm.y * 8.5 },
      ]),
      contourIndex: indices[Math.floor(indices.length / 2)],
      anchor: { x: r1(mid.x), y: r1(mid.y) },
      outward: { x: r2(nm.x), y: r2(nm.y) },
      detachRank: r2(rand()),
      variant: k % 2,
    });
  }
  // 按 detachRank 打散再排一个稳定顺序：让先脱落的不是同一侧一整块，而是围绕壳缘均匀掉。
  return plates.sort((a, b) => a.detachRank - b.detachRank).map((p, index) => ({ ...p, order: index }));
}

/* ------------------------------------------------------------------ */
/* 软芯塑性凹痕：黏土/硅胶记忆 + 局部欠阻尼摆动 + 保体积鼓起              */
/* ------------------------------------------------------------------ */

export const CORE_DENT_LIMITS = Object.freeze({
  maxDents: 6,
  maxDentDepth: 21,
  maxPointIndent: 28,
  mergeDistance: 26,
});

export function createCoreDentState() {
  return { dents: [], wobble: 0, wobbleVelocity: 0, imprints: 0 };
}

export function resetCoreDentState(state) {
  state.dents = [];
  state.wobble = 0;
  state.wobbleVelocity = 0;
  state.imprints = 0;
  return state;
}

/** 在软芯 (x, y) 留下一个凹痕；相近位置合并、深度有非线性上限，不会无限捏塌。 */
function nearestContourPoint(point, contour = BASE_CONTOUR) {
  let best = contour[0];
  let bestDist = Infinity;
  for (const p of contour) {
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function imprintCoreDent(state, { x, y, strength = 10 } = {}) {
  const px = Number(x);
  const py = Number(y);
  const s = clamp(Number(strength) || 0, 0, 24);
  if (!Number.isFinite(px) || !Number.isFinite(py) || s <= 0) return state;
  const pos = clampPointToBody({ x: px, y: py }, { insetPx: 6 });
  const surf = nearestContourPoint(pos);
  state.imprints += 1;

  let nearest = null;
  let bestDist = Infinity;
  for (const d of state.dents) {
    const dist = Math.hypot(d.x - pos.x, d.y - pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = d;
    }
  }

  if (nearest && bestDist < CORE_DENT_LIMITS.mergeDistance) {
    const ratio = s / (s + nearest.depth + 4);
    nearest.x = r2(nearest.x * (1 - ratio) + pos.x * ratio);
    nearest.y = r2(nearest.y * (1 - ratio) + pos.y * ratio);
    nearest.sx = r2((nearest.sx ?? nearest.x) * (1 - ratio) + surf.x * ratio);
    nearest.sy = r2((nearest.sy ?? nearest.y) * (1 - ratio) + surf.y * ratio);
    nearest.depth = r2(Math.min(CORE_DENT_LIMITS.maxDentDepth, nearest.depth + s * 0.62 * (1 - nearest.depth / (CORE_DENT_LIMITS.maxDentDepth * 1.3))));
    nearest.sigma = r2(clamp(Math.hypot(nearest.sigma, 21 + s * 0.5) * 0.84, 20, 32));
    nearest.lastImprint = state.imprints;
  } else {
    state.dents.push({
      x: pos.x,
      y: pos.y,
      sx: surf.x,
      sy: surf.y,
      depth: r2(Math.min(CORE_DENT_LIMITS.maxDentDepth, s * 1.08)),
      sigma: r2(clamp(20 + s * 0.68, 21, 30)),
      lastImprint: state.imprints,
    });
    if (state.dents.length > CORE_DENT_LIMITS.maxDents) {
      // 合并相距最近的一对旧凹痕，腾出位置给新凹痕。
      let bi = 0;
      let bj = 1;
      let minPair = Infinity;
      for (let i = 0; i < state.dents.length; i++) {
        for (let j = i + 1; j < state.dents.length; j++) {
          const dist = Math.hypot(state.dents[i].x - state.dents[j].x, state.dents[i].y - state.dents[j].y);
          if (dist < minPair) {
            minPair = dist;
            bi = i;
            bj = j;
          }
        }
      }
      const a = state.dents[bi];
      const b = state.dents[bj];
      const sum = a.depth + b.depth || 1;
      a.x = r2((a.x * a.depth + b.x * b.depth) / sum);
      a.y = r2((a.y * a.depth + b.y * b.depth) / sum);
      a.sx = r2(((a.sx ?? a.x) * a.depth + (b.sx ?? b.x) * b.depth) / sum);
      a.sy = r2(((a.sy ?? a.y) * a.depth + (b.sy ?? b.y) * b.depth) / sum);
      a.depth = r2(Math.min(CORE_DENT_LIMITS.maxDentDepth, Math.sqrt(a.depth * a.depth + b.depth * b.depth) * 0.9));
      a.sigma = r2(clamp((a.sigma + b.sigma) * 0.54, 19, 31));
      state.dents.splice(bj, 1);
    }
  }
  // 压入瞬间给一个向内的挤压冲量。
  state.wobbleVelocity += s * 0.055;
  state.wobble = clamp(state.wobble + s * 0.004, -0.45, 0.45);
  return state;
}

/** 松手时给一个向外回弹的冲量，让凹痕深度围绕留存值上下晃两下再稳定。 */
export function kickCoreDentRelease(state, intensity = 1, reduced = false) {
  if (reduced) return state;
  state.wobbleVelocity -= 4.4 * clamp(intensity, 0.3, 2);
  return state;
}

export function stepCoreDentSpring(state, dt, { reduced = false } = {}) {
  const h = clamp(Number(dt) || 0, 0, 0.05);
  if (h === 0) return isCoreDentSpringSettled(state);
  const stiffness = reduced ? 190 : 148;
  const damping = reduced ? 28 : 8.2;
  let remaining = h;
  while (remaining > 1e-6) {
    const step = Math.min(remaining, 1 / 120);
    const accel = -state.wobble * stiffness - state.wobbleVelocity * damping;
    state.wobbleVelocity += accel * step;
    state.wobble += state.wobbleVelocity * step;
    remaining -= step;
  }
  state.wobble = clamp(state.wobble, -1.25, 0.75);
  if (isCoreDentSpringSettled(state)) {
    state.wobble = 0;
    state.wobbleVelocity = 0;
  }
  return isCoreDentSpringSettled(state);
}

export function isCoreDentSpringSettled(state) {
  return Math.abs(state.wobble) < 0.0025 && Math.abs(state.wobbleVelocity) < 0.025;
}

/** 计算形变后的闭合轮廓点（含每点相对原轮廓的位移 dx/dy，供残壳附着跟随）。 */
export function deformCoreContour(state, { contour = BASE_CONTOUR, normals = BASE_NORMALS, wobble = state.wobble } = {}) {
  const mult = clamp(1 + wobble, -0.34, 1.5);
  const dents = state.dents;
  if (!dents.length) {
    return contour.map((p) => ({ x: p.x, y: p.y, dx: 0, dy: 0 }));
  }
  return contour.map((p, i) => {
    const nm = normals[i];
    let indent = 0;
    for (const d of dents) {
      // 凹陷场作用于皮表锚点 (sx, sy) 附近的轮廓段：按在肉里时对应边缘会真正塌下去。
      const ax = d.sx ?? d.x;
      const ay = d.sy ?? d.y;
      const dx = p.x - ax;
      const dy = p.y - ay;
      const dist2 = dx * dx + dy * dy;
      const s2 = 2 * d.sigma * d.sigma;
      const main = d.depth * mult * Math.exp(-dist2 / s2);
      // 体积守恒：凹痕外圈轻轻鼓起一点，像软硅胶被手指顶开。
      const dist = Math.sqrt(dist2);
      const ringOffset = dist - d.sigma * 1.62;
      const bulge = d.depth * 0.15 * Math.exp(-(ringOffset * ringOffset) / (2 * Math.pow(d.sigma * 0.38, 2))) * Math.max(0, mult);
      indent += main - bulge;
    }
    const r0 = Math.hypot(p.x - CRISPY_BODY_CENTER.x, p.y - CRISPY_BODY_CENTER.y) || 1;
    const maxInward = Math.min(CORE_DENT_LIMITS.maxPointIndent, r0 * 0.42);
    const clampedIndent = clamp(indent, -5.2, maxInward);
    const dx = -nm.x * clampedIndent;
    const dy = -nm.y * clampedIndent;
    return { x: r2(p.x + dx), y: r2(p.y + dy), dx: r2(dx), dy: r2(dy) };
  });
}

export function coreDeformedPath(state, options) {
  const pts = deformCoreContour(state, options);
  return smoothClosedPath(pts);
}

/** 凹痕处的硅胶折痕细纹（阴影弧 + 受光弧）。 */
export function buildDentCreases(state, contour = BASE_CONTOUR) {
  return state.dents.map((d, i) => {
    let best = contour[0];
    let bestDist = Infinity;
    for (const p of contour) {
      const dist = Math.hypot(p.x - d.x, p.y - d.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    let vx = CRISPY_BODY_CENTER.x - best.x;
    let vy = CRISPY_BODY_CENTER.y - best.y;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;
    const depth = Math.max(6, Math.min(bestDist, 46));
    const cx = best.x + vx * (depth * 0.36 + 4);
    const cy = best.y + vy * (depth * 0.36 + 4);
    const px = -vy;
    const py = vx;
    const half = clamp(d.sigma * 0.42, 9, 15);
    const a = { x: cx - px * half, y: cy - py * half };
    const b = { x: cx + px * half, y: cy + py * half };
    const bow = { x: cx + vx * 3.4, y: cy + vy * 3.4 };
    const shadowD = `M ${r1(a.x)} ${r1(a.y)} Q ${r1(bow.x)} ${r1(bow.y)} ${r1(b.x)} ${r1(b.y)}`;
    const lightD = `M ${r1(a.x + vx * 2.3)} ${r1(a.y + vy * 2.3)} Q ${r1(bow.x + vx * 2.3)} ${r1(bow.y + vy * 2.3)} ${r1(b.x + vx * 2.3)} ${r1(b.y + vy * 2.3)}`;
    return { id: i, shadowD, lightD };
  });
}
