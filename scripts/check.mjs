/** npm run check：不启动浏览器的快速体检（语法、引用、约定、核心逻辑）。 */
import assert from 'node:assert/strict';
import { access, readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { SQUISHIES, DEFAULT_SQUISHY_ID } from '../src/squishies.js';
import { CRISPY_SQUISHIES, CRISPY_DEFAULT_ID } from '../src/crispy.js';
import { CRISP_BREAK_AT, CRISP_TAP, CRISP_HOLD_RATE, CRISP_LEVELS, createCrispState, addCrispPressure, crispFramePressure, resetCrispState } from '../src/crispy-rules.js';
import {
  DAILY_GOAL, dateKey, defaultProfile, normalizeProfile, addSqueeze, ensureToday, favoriteId, goalState,
} from '../src/core.js';
import { createSquishState, stepSquish, squishPose, isSquishSettled } from '../src/squish-physics.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const read = (rel) => readFile(resolve(root, rel), 'utf8');

const jsFiles = [
  'src/app.js', 'src/core.js', 'src/storage.js', 'src/squish-physics.js', 'src/sound.js', 'src/squishies.js',
  'src/crispy.js', 'src/crispy-rules.js', 'src/crispy-fx.js', 'src/haptics.js', 'src/share-card.js', 'scripts/make-og.mjs',
  'scripts/build.mjs', 'scripts/check.mjs', 'scripts/serve.mjs', 'scripts/deploy.mjs',
  'tests/support.mjs', 'tests/browser.mjs', 'tests/deployed.mjs', 'tests/anonymous.mjs',
];
for (const rel of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', resolve(root, rel)], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${rel} 语法错误：\n${result.stderr}`);
  const source = await read(rel);
  for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]/g)) {
    await access(resolve(root, rel, '..', match[1]));
  }
}

const html = await read('index.html');
const css = await read('styles.css');
const app = await read('src/app.js');

for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const target = match[1];
  if (target.startsWith('#') || target.startsWith('http') || target === '__SOURCE_REPOSITORY__') continue;
  const path = resolve(root, target === './' ? '.' : target);
  const info = await stat(path);
  assert.ok(info.isFile() || info.isDirectory(), `页面引用不存在：${target}`);
  if (info.isFile() && !target.includes('://') && !target.startsWith('mailto:')) {
    assert.match(target, /^\.\//, `应使用相对路径：${target}`);
  }
}
assert.equal(/<script[^>]+src="https:|<link[^>]+stylesheet[^>]+href="https:/.test(html), false, '不得加载外部脚本或样式');
assert.equal(/<img[^>]+src="https?:/.test(html), false, '不得加载外部图片');
assert.ok(html.includes('lang="zh-CN"'));
assert.equal((html.match(/<h1\b/g) ?? []).length, 1, '只应有一个 h1');
assert.equal((html.match(/<dialog\b/g) ?? []).length, 2, '帮助与分享两个原生 dialog');
assert.equal((html.match(/<main\b/g) ?? []).length, 1);
assert.ok(html.includes('<!-- seo -->'));
assert.ok(html.includes('href="__SOURCE_REPOSITORY__"'));
assert.ok(html.includes('id="stage"') && html.includes('tabindex="0"') && html.includes('role="button"'));

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
assert.equal(new Set(ids).size, ids.length, '页面 id 不得重复');
assert.equal(ids.includes('stage'), true);

const usedIds = [...app.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
for (const id of usedIds) assert.ok(ids.includes(id), `app.js 引用了不存在的 #${id}`);
assert.ok(usedIds.length >= 25, 'app.js 应绑定主要页面元素');
for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
  for (const id of match[1].split(/\s+/)) assert.ok(ids.includes(id), `aria-labelledby 指向不存在的 #${id}`);
}
for (const match of html.matchAll(/aria-describedby="([^"]+)"/g)) {
  for (const id of match[1].split(/\s+/)) assert.ok(ids.includes(id), `aria-describedby 指向不存在的 #${id}`);
}

// CSS：不加载网络资源；有手机断点、无横向滚动兜底和减少动态效果。
assert.equal(/url\(\s*['"]?https?:/.test(css), false, 'CSS 不应加载外链');
assert.equal(css.includes('@import'), false, 'CSS 不应 @import');
assert.ok(css.includes('prefers-reduced-motion'));
assert.ok(css.includes('overflow-x: hidden'));
assert.ok(css.includes('touch-action: none'));
assert.ok(css.includes('@media (max-width: 640px)'));
assert.ok(css.includes('@media (max-width: 1023px)'));
const openBraces = (css.match(/{/g) ?? []).length;
const closeBraces = (css.match(/}/g) ?? []).length;
assert.equal(openBraces, closeBraces, 'CSS 花括号应成对');

// 角色与主题。
assert.deepEqual(SQUISHIES.map((s) => s.id), ['peach', 'mochi', 'toast', 'pudding', 'octopus']);
assert.equal(DEFAULT_SQUISHY_ID, 'peach');
for (const s of SQUISHIES) {
  assert.ok(s.name && s.tagline && s.phrases.length === 4);
  assert.ok(s.art.includes('class="squishy-art"'));
  for (const c of ['sq-face', 'sq-eye--left', 'sq-eye--right', 'sq-blush', 'sq-mouth--rest', 'sq-mouth--o']) {
    assert.ok(s.art.includes(c), `${s.id} 缺少 ${c}`);
  }
  assert.ok(s.art.includes('viewBox="0 0 320 320"'));
}
assert.equal(CRISPY_SQUISHIES.length, 1);
assert.equal(CRISPY_DEFAULT_ID, 'sugar-peach');
{
  const s = CRISPY_SQUISHIES[0];
  assert.equal(s.id, 'sugar-peach');
  assert.equal(s.name, '糖壳桃桃');
  assert.equal(s.coreId, 'peach');
  assert.equal(s.phrases.length, 4);
  assert.ok(s.crust.length === 4 && s.crust.every((c) => /^#[0-9a-fA-F]{6}$/.test(c)));
  for (const c of ['squishy-art', 'crispy-art', 'sq-face', 'sq-eye--left', 'sq-eye--right', 'sq-blush', 'sq-mouth--rest', 'sq-mouth--o']) {
    assert.ok(s.art.includes(c), `糖壳桃桃缺少 ${c}`);
  }
  const idsInArt = [...s.art.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(idsInArt.every((id) => id.startsWith('sugar-peach-')));
  assert.equal(idsInArt.length, new Set(idsInArt).size);
  assert.equal(/sq-cracks|crispy-cracks|crack-layer/.test(s.art), false, '糖壳 SVG 不应占用动态裂纹类名');
}
const crispState = createCrispState();
assert.equal(CRISP_BREAK_AT, 100);
assert.equal(CRISP_TAP, 20);
assert.equal(CRISP_HOLD_RATE, 62);
assert.deepEqual(CRISP_LEVELS, [25, 50, 75]);
assert.equal(addCrispPressure(crispState, 20).level, 0);
assert.equal(addCrispPressure(crispState, 8).level, 1);
assert.equal(addCrispPressure(crispState, 30).level, 2);
assert.equal(addCrispPressure(crispState, 24).level, 3);
assert.equal(addCrispPressure(crispState, 0).justBroke, false);
assert.equal(addCrispPressure(crispState, 18).justBroke, true);
assert.ok(crispFramePressure(0.04, 2) > crispFramePressure(0.04, 1));
resetCrispState(crispState);
assert.deepEqual(crispState, { pressure: 0, level: 0, broken: false });

// 核心规则快速自检（更细的用例见 tests/*.test.js）。
assert.deepEqual(SQUISHIES.map((s) => s.id), ['peach', 'mochi', 'toast', 'pudding', 'octopus']);
assert.equal(dateKey(new Date(2026, 11, 17, 0, 0, 0)), '2026-12-17');
const p = defaultProfile('2026-12-17');
p.daily.count = DAILY_GOAL - 1;
p.total = DAILY_GOAL - 1;
const r = addSqueeze(p, 'peach', { today: '2026-12-17' });
assert.equal(r.justFilled, true);
assert.equal(r.count, DAILY_GOAL);
assert.equal(addSqueeze(p, 'peach', { today: '2026-12-17' }).justFilled, false);
assert.equal(goalState(p.daily.count).full, true);
assert.equal(favoriteId(p.byCharacter, SQUISHIES.map((s) => s.id)), 'peach');
const reset = ensureToday(p, '2026-12-18');
assert.equal(reset.daily.count, 0);
assert.equal(reset.total, DAILY_GOAL + 1);
assert.equal(normalizeProfile('{bad', '2026-12-17').daily.count, 0);

// 物理：能压、能回弹、会静止。
const squish = createSquishState();
for (let i = 0; i < 60; i++) stepSquish(squish, 1 / 60, 0.78);
assert.ok(squish.amount > 0.7 && squishPose(squish.amount).scaleX > 1.15);
for (let i = 0; i < 240; i++) stepSquish(squish, 1 / 60, 0);
assert.ok(isSquishSettled(squish, 0));
assert.ok(Number.isFinite(squish.amount));

const manifest = JSON.parse(await read('manifest.webmanifest'));
assert.equal(manifest.short_name, '捏捏乐');
assert.equal(manifest.display, 'standalone');
const pkg = JSON.parse(await read('package.json'));
for (const script of ['test', 'check', 'dev', 'build', 'test:browser', 'test:deployment', 'deploy']) {
  assert.ok(pkg.scripts[script], `package.json 缺少 ${script}`);
}
const wrangler = JSON.parse(await read('wrangler.jsonc'));
assert.equal(wrangler.name, 'nieniele');
assert.equal(wrangler.assets.directory, './dist');
await access(resolve(root, 'LICENSE'));
await access(resolve(root, 'public/favicon.svg'));

console.log('静态检查通过：语法、相对引用、页面元素、角色契约、无外部运行依赖、核心规则与物理、响应式样式。');
