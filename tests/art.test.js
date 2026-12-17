import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUISHIES, DEFAULT_SQUISHY_ID, squishyById } from '../src/squishies.js';

const EXPECTED = ['peach', 'mochi', 'toast', 'pudding', 'octopus'];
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
const attrClasses = (art) => [...art.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));

test('五只捏捏按固定顺序，名字与默认角色正确', () => {
  assert.deepEqual(SQUISHIES.map((s) => s.id), EXPECTED);
  assert.deepEqual(SQUISHIES.map((s) => s.name), ['桃气包', '糯糯团子', '脆脆吐司', '嘟嘟布丁', '噗噗章鱼']);
  assert.equal(DEFAULT_SQUISHY_ID, 'peach');
  assert.equal(squishyById('mochi').name, '糯糯团子');
  assert.equal(squishyById('unknown-id').id, 'peach');
  assert.equal(squishyById(undefined).id, 'peach');
});

test('每只都有标签、4 句台词和完整的 7 项主题色', () => {
  for (const s of SQUISHIES) {
    assert.ok(s.en && s.tagline && typeof s.tagline === 'string');
    assert.equal(s.phrases.length, 4, `${s.id} phrases`);
    assert.equal(new Set(s.phrases).size, 4, `${s.id} phrases 不应重复`);
    for (const phrase of s.phrases) assert.ok(phrase.length >= 2 && phrase.length <= 14, `${s.id}: ${phrase}`);
    for (const key of ['accent', 'accentDeep', 'soft', 'stageA', 'stageB', 'glow']) {
      assert.match(s.theme[key] ?? '', HEX, `${s.id}.theme.${key}`);
    }
    assert.ok(Array.isArray(s.theme.confetti) && s.theme.confetti.length >= 3);
    for (const c of s.theme.confetti) assert.match(c, HEX);
  }
});

test('主题色对比度：accentDeep 在奶油底、卡片底、soft 淡底上都 ≥ 4.5:1', () => {
  for (const s of SQUISHIES) {
    const d = s.theme.accentDeep;
    for (const bg of ['#FFF7EC', '#FFFDF8', s.theme.soft]) {
      const ratio = contrast(d, bg);
      assert.ok(ratio >= 4.5, `${s.id} accentDeep ${d} on ${bg} = ${ratio.toFixed(2)}`);
    }
  }
  // 正文与标题的常用色也核对一下。
  assert.ok(contrast('#3E2D27', '#FFF7EC') >= 7);
  assert.ok(contrast('#786359', '#FFF7EC') >= 4.5);
});

test('每只艺术字都是自包含的 320 视图盒内联 SVG，带表情切换约定', () => {
  for (const s of SQUISHIES) {
    const art = s.art.trim();
    assert.ok(art.startsWith('<svg') && art.endsWith('</svg>'), `${s.id} svg 根元素`);
    assert.ok(art.includes('class="squishy-art"'), `${s.id} 根类`);
    assert.ok(art.includes('viewBox="0 0 320 320"'), `${s.id} viewBox`);
    assert.ok(art.includes('xmlns="http://www.w3.org/2000/svg"'), `${s.id} xmlns`);
    assert.ok(art.includes('aria-hidden="true"'), `${s.id} aria-hidden`);

    const classes = attrClasses(art);
    const has = (name) => classes.includes(name);
    assert.ok(has('sq-face'), `${s.id} sq-face`);
    assert.ok(has('sq-eye--left') && has('sq-eye--right'), `${s.id} 双眼`);
    assert.ok(has('sq-blush'), `${s.id} 腮红`);
    assert.ok(has('sq-mouth--rest') && has('sq-mouth--o'), `${s.id} 两张嘴`);

    const ids = [...art.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.length >= 2, `${s.id} 至少 2 个带前缀 id`);
    assert.equal(new Set(ids).size, ids.length, `${s.id} 同图内 id 不得重复`);
    assert.ok(ids.every((id) => id.startsWith(`${s.id}-`)), `${s.id} 所有 id 应带角色前缀`);
    for (const bad of ['<script', '<style', '<image', '<foreignObject', 'javascript:', '@import', 'url(http', 'href="http', '<text']) {
      assert.equal(art.includes(bad), false, `${s.id} 不应包含 ${bad}`);
    }
    assert.equal(/\son[a-z]+\s*=/i.test(art), false, `${s.id} 不应有内联事件`);
    assert.ok(art.length > 3000, `${s.id} 画面不应过于简陋`);
  }
});
