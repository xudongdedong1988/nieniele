/**
 * 真实 Chrome 验收（Chrome DevTools Protocol 驱动，不需要安装依赖）。
 * 运行：npm run test:browser      （默认测项目根目录）
 *       SITE_ROOT=dist npm run test:browser  （测构建产物）
 * 也可设 CAPTURE_DIR 把截图放到临时目录。
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { startServer } from './support.mjs';
import { STORAGE_KEY, dateKey, DAILY_GOAL } from '../src/core.js';
import { SQUISHIES } from '../src/squishies.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const siteRoot = process.env.SITE_ROOT ? resolve(root, process.env.SITE_ROOT) : root;
const output = resolve(process.env.CAPTURE_DIR ?? join(root, 'docs/screenshots'));
await mkdir(output, { recursive: true });
const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
let profile = await mkdtemp(join(tmpdir(), 'nienie-chrome-'));
let port = 9333 + Math.floor(Math.random() * 450);
const server = await startServer(0, siteRoot);
const base = `http://127.0.0.1:${server.address().port}`;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const chromeArgs = (p, dir) => [
  '--headless=new', '--no-first-run', '--disable-background-networking', '--disable-default-apps',
  '--disable-gpu', '--hide-scrollbars', '--mute-audio', `--remote-debugging-port=${p}`,
  // 外层沙箱 / Docker 容器会拦截 Chrome 自身 sandbox 时，显式设 CHROME_NO_SANDBOX=1 才追加。
  ...(process.env.CHROME_NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
  `--user-data-dir=${dir}`, 'about:blank',
];
let chromeProcess = spawn(chrome, chromeArgs(port, profile), { stdio: 'ignore' });

let ws;
let id = 0;
const pending = new Map();
const errors = [];
const notes = [];
let closed = false;

function waitSocket(connection, ms = 8000) {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('浏览器连接超时')), ms);
    connection.addEventListener('open', () => { clearTimeout(timer); done(); }, { once: true });
    connection.addEventListener('error', (event) => { clearTimeout(timer); fail(event); }, { once: true });
  });
}

async function connect() {
  let targets = [];
  for (let i = 0; i < 60; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch { /* Chrome 还没起来 */ }
    await pause(150);
  }
  const page = targets.find((t) => t.type === 'page');
  assert.ok(page, '找不到 Chrome 页面 target');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await waitSocket(ws);
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (!p) return;
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push(`exception: ${d.exception?.description ?? d.text}`);
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push(`log: ${msg.params.entry.text}`);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
    }
  });
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Log.enable');
  await call('Emulation.setScrollbarsHidden', { hidden: true });
  // 观测 AudioContext 是否在首次手势后才创建、静音时是否真的不发声。
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      window.__nienieAudio = { contexts: 0, oscillators: 0 };
      const Orig = window.AudioContext || window.webkitAudioContext;
      if (!Orig) return;
      const Wrapped = function (...args) {
        const ctx = new Orig(...args);
        window.__nienieAudio.contexts += 1;
        const make = ctx.createOscillator.bind(ctx);
        ctx.createOscillator = (...a) => { window.__nienieAudio.oscillators += 1; return make(...a); };
        return ctx;
      };
      Wrapped.prototype = Orig.prototype;
      try { window.AudioContext = Wrapped; }
      catch { Object.defineProperty(window, 'AudioContext', { value: Wrapped, configurable: true }); }
    })();`,
  });
}

/**
 * 换一个全新的 Chrome 进程/用户目录。
 * 实测：同一个无头 Chrome 在用原生 <dialog> 做过模态开关后，再发 Input.dispatchTouchEvent
 * 会一直等不到回执（是 CDP 在 headless 下的怪脾气，不是页面问题；新进程完全正常）。
 * 手机触摸验收因此放到全新的 Chrome 里，顺便也更接近「新访客第一次打开」。
 */
async function restartChrome() {
  try { ws?.close(); } catch { /* noop */ }
  try { chromeProcess.kill('SIGKILL'); } catch { /* noop */ }
  await pause(450);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
  profile = await mkdtemp(join(tmpdir(), 'nienie-chrome-'));
  port = 9333 + Math.floor(Math.random() * 450);
  pending.clear();
  id = 0;
  chromeProcess = spawn(chrome, chromeArgs(port, profile), { stdio: 'ignore' });
  await connect();
}

function call(method, params = {}) {
  const sequence = ++id;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(sequence); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(sequence, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    ws.send(JSON.stringify({ id: sequence, method, params }));
  });
}

async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}

async function shot(name) {
  const { data } = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(output, `${name}.png`), Buffer.from(data, 'base64'));
}

function note(name, detail = '') {
  notes.push({ name, detail });
  console.log(`PASS ${name}${detail ? ' — ' + detail : ''}`);
}

const viewport = (width, height, mobile = false) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });

async function navigate() {
  await call('Page.navigate', { url: `${base}/` });
  for (let i = 0; i < 120; i++) {
    try {
      const ready = await evaluate(`document.readyState === 'complete' && !!document.querySelector('#squishy svg')`);
      if (ready) break;
    } catch { /* 导航切换中 */ }
    await pause(50);
  }
  await pause(220);
}

async function rectOf(selector) {
  return evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x, y: r.y, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2) }; })()`);
}

async function snapshot() {
  return evaluate(`(() => {
    const q = (x) => document.getElementById(x);
    const p = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}) || 'null');
    const num = (v) => Number(v);
    return {
      count: num(q('today-count').textContent), total: num(q('total-count').textContent),
      fav: q('fav-name').textContent, goal: q('goal-text').textContent,
      meterNow: q('meter').getAttribute('aria-valuenow'), meterText: q('meter').getAttribute('aria-valuetext'),
      meterWidth: q('meter-fill').style.width, full: q('meter').classList.contains('is-full'),
      reaction: q('reaction').textContent, hint: q('hint-text').textContent, combo: q('combo').textContent,
      character: document.body.dataset.character, mode: document.body.dataset.mode, stageLabel: q('stage').getAttribute('aria-label'),
      pressing: q('stage').classList.contains('is-pressing'), squeezing: q('squishy').classList.contains('is-squeezing'),
      sq: num(q('squishy').dataset.squish || 0),
      core: q('squishy').classList.contains('is-core'), crackLayers: document.querySelectorAll('.crisp-cracks').length,
      recoatHidden: q('recoat').hidden, hintHidden: q('hint').hidden, shards: document.querySelectorAll('.shell-shard').length,
      todayHeading: q('today-heading').textContent, countUnit: q('count-unit').textContent, totalUnit: q('total-unit').textContent,
      statOneLabel: q('stat-one-label').textContent, statTwoLabel: q('stat-two-label').textContent,
      hero: q('hero-title').innerText.replace(/\s+/g, ' '), eyebrow: q('eyebrow-text').textContent,
      sticker: q('sticker-main').textContent, squadTitle: q('squad-title').textContent, squadMeta: q('squad-meta').textContent,
      squadCount: document.querySelectorAll('.squad-btn').length, shareCta: q('share-cta').textContent,
      modeSoftPressed: q('mode-soft').getAttribute('aria-pressed'), modeCrispyPressed: q('mode-crispy').getAttribute('aria-pressed'),
      meterHidden: q('meter').hidden,
      gaugeHidden: q('crisp-gauge') ? q('crisp-gauge').hidden : true,
      pressureNow: q('crisp-gauge') ? Number(q('crisp-gauge').getAttribute('aria-valuenow')) : 0,
      remnants: document.querySelectorAll('.shell-remnant').length,
      straining: q('squishy').classList.contains('is-straining'),
      rest: (() => {
        const el = q('squishy');
        if (el.classList.contains('is-squeezing')) return false;
        const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
        return Math.abs(m.a - 1) < 0.003 && Math.abs(m.d - 1) < 0.003 && Math.abs(m.b) < 0.003 && Math.abs(m.c) < 0.003 && Math.abs(m.e) < 0.02 && Math.abs(m.f) < 0.02;
      })(),
      sound: q('sound-toggle').getAttribute('aria-pressed'),
      soundState: q('sound-state').textContent, toast: q('toast').textContent, toastOn: q('toast').classList.contains('is-on'),
      celebrate: q('stat-panel').classList.contains('is-celebrating'), date: q('today-date').textContent,
      stored: p, scrollY: Math.round(scrollY),
      sw: document.documentElement.scrollWidth, iw: innerWidth,
      sh: document.documentElement.scrollHeight, ih: innerHeight,
    };
  })()`);
}

async function pose() {
  return evaluate(`(() => {
    const el = document.getElementById('squishy');
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f, inline: el.style.transform };
  })()`);
}

async function mouseDown(x, y) {
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
}
async function mouseUp(x, y) {
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
}
async function clickPoint(x, y) {
  await mouseDown(x, y);
  await pause(25);
  await mouseUp(x, y);
}
async function clickSelector(selector) {
  const r = await rectOf(selector);
  await clickPoint(r.cx, r.cy);
}
async function tapStage(center, hold = 45) {
  await mouseDown(center.cx, center.cy);
  await pause(hold);
  await mouseUp(center.cx, center.cy);
}

async function waitFor(check, timeout = 2500, step = 100) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await check()) return true;
    await pause(step);
  }
  return false;
}
// 轮询只用轻量 evaluate：实测在无头 Chrome 里连续做整页快照（getComputedStyle / innerText / scrollWidth）
// 可能让 rAF 在这一小段里迟迟不跑；轻量读一个数字/字串时动画照常推进。
async function waitForCount(expected, timeout = 1800) {
  const read = () => evaluate(`Number(document.getElementById('today-count').textContent)`);
  const start = Date.now();
  let current = await read();
  while (current !== expected && Date.now() - start < timeout) {
    // 同样用一次无写入截屏把无头 Chrome 的 rAF 推起来，再读计数。
    try { await call('Page.captureScreenshot', { format: 'png' }); } catch { /* noop */ }
    await pause(220);
    current = await read();
  }
  assert.equal(current, expected, `等待今日计数到 ${expected} 超时（当前 ${current}）`);
  return true;
}

async function settle(timeout = 4500) {
  const restCheck = () => evaluate(`(() => {
    const el = document.getElementById('squishy');
    return !document.getElementById('stage').classList.contains('is-pressing')
      && !el.classList.contains('is-squeezing')
      && el.style.transform === 'translate(0px, 0px) rotate(0deg) scale(1, 1)';
  })()`);
  let ok = await restCheck();
  const start = Date.now();
  while (!ok && Date.now() - start < timeout) {
    // 无头 Chrome 的 rAF 在连续重 DOM 读取后会“睡着”；captureScreenshot 可以把帧重新推起来。
    // 这不是页面问题（真实浏览器不会这样）；只是验收脚本的无头环境补丁，不写入截图文件。
    try { await call('Page.captureScreenshot', { format: 'png' }); } catch { /* noop */ }
    await pause(320);
    ok = await restCheck();
  }
  if (!ok) {
    const sq = await evaluate(`document.getElementById('squishy').dataset.squish`);
    const tr = await evaluate(`document.getElementById('squishy').style.transform`);
    assert.fail(`松手后没有按时静止（sq=${sq}，transform=${tr}）`);
  }
  await pause(40);
  return snapshot();
}

async function keyEvent(type, key, code, vk, text) {
  const params = { type, key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
  if (text !== undefined) params.text = text;
  await call('Input.dispatchKeyEvent', params);
}
async function tapKey(key, code, vk, text) {
  await keyEvent('keyDown', key, code, vk, text);
  await keyEvent('keyUp', key, code, vk);
}
const pressTab = () => tapKey('Tab', 'Tab', 9);
const pressEscape = () => tapKey('Escape', 'Escape', 27);

async function selectByClick(id) {
  const r = await rectOf(`.squad-btn[data-character="${id}"]`);
  await clickPoint(r.cx, r.cy);
  await pause(120);
}

async function touchStart(points) {
  await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
}
async function touchEnd() {
  await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const themeOf = (id) => SQUISHIES.find((s) => s.id === id).theme;
const cssVar = (name) => evaluate(`getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(name)}).trim()`);
const audioSpy = () => evaluate('window.__nienieAudio');

let failed = false;
try {
  await connect();

  /* ---------------- 1. 桌面初始态 ---------------- */
  await viewport(1280, 960, false);
  await navigate();
  assert.equal(await evaluate('document.title'), '捏捏乐 · 软乎乎解压屋');
  assert.equal(await evaluate('document.documentElement.lang'), 'zh-CN');
  let s = await snapshot();
  assert.equal(s.count, 0);
  assert.equal(s.total, 0);
  assert.equal(s.character, 'peach');
  assert.equal(s.sound, 'true');
  assert.equal(s.goal, '捏第一下，启动今日份软乎乎。');
  assert.equal(s.meterNow, '0');
  assert.equal(s.meterWidth, '0%');
  assert.ok(s.stageLabel.includes('桃气包'));
  assert.ok(s.hint.includes('按住'));
  assert.ok(s.reaction.includes('桃气包'));
  assert.equal(s.sw, s.iw);
  assert.ok(s.sh <= s.ih + 2, `桌面首页不应出现纵向滚动：${s.sh} vs ${s.ih}`);
  assert.equal(await evaluate(`document.querySelectorAll('.squad-btn').length`), 5);
  assert.equal(await evaluate(`document.querySelectorAll('.squad-btn[aria-checked="true"]').length`), 1);
  assert.equal(await evaluate(`document.querySelector('.squad-btn[aria-checked="true"]').dataset.character`), 'peach');
  assert.equal(await evaluate(`document.querySelectorAll('.squad-btn img').length`), 5);
  assert.equal(await evaluate(`[...document.querySelectorAll('.squad-btn img')].every(i => i.src.startsWith('data:image/svg+xml'))`), true);
  assert.equal((await audioSpy()).contexts, 0, '用户手势前不应创建 AudioContext');
  const cols = await evaluate(`(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width }; }; return { intro: r('.intro'), stage: r('#stage'), dash: r('.dashboard') }; })()`);
  assert.ok(cols.intro.right < cols.stage.left + 1, '桌面应为三栏：左文案在舞台左边');
  assert.ok(cols.stage.right < cols.dash.left + 1, '桌面应为三栏：右面板在舞台右边');
  assert.ok(cols.stage.width >= 380 && cols.stage.width <= 500, `舞台宽度 ${cols.stage.width}`);
  await shot('desktop-home');
  note('桌面首页 1280×960', '三栏布局、无纵向/横向滚动、初始 0 下、5 只角色、手势前未创建 AudioContext');

  /* ---------------- 2. 按住 → 深捏 → 回弹 ---------------- */
  const center = await rectOf('#stage');
  const initialReaction = s.reaction;
  await mouseDown(center.cx, center.cy);
  await pause(160);
  s = await snapshot();
  assert.equal(s.count, 1, '按下立即 +1');
  assert.equal(s.pressing, true);
  assert.equal(s.squeezing, true);
  assert.ok(s.sq > 0.12 && s.sq < 0.75, `按下 160ms 的压缩量 ${s.sq}`);
  let m = await pose();
  assert.ok(m.a > 1.05 && m.d < 0.97, `压缩应横向变宽、纵向变矮：${JSON.stringify(m)}`);
  assert.notEqual(s.reaction, initialReaction);
  assert.ok(s.reaction.includes('“'));
  assert.ok(s.hint.includes('再按') || s.hint.includes('软乎乎'), `按压提示：${s.hint}`);
  assert.ok(await evaluate(`document.querySelectorAll('#fx-layer .fx-particle').length > 0`), '按下应冒出粒子');
  assert.equal(s.stored.daily.count, 1);
  assert.equal(s.stored.daily.date, dateKey());
  await shot('desktop-squeeze');
  await waitForCount(2, 1600);
  s = await snapshot();
  assert.equal(s.count, 2, '按住满 0.8 秒应触发深捏 +1');
  assert.equal(s.total, 2);
  assert.ok(s.hint.includes('深捏'), `深捏提示：${s.hint}`);
  assert.equal(s.stored.daily.count, 2);
  await shot('desktop-deep');
  await mouseUp(center.cx, center.cy);
  await pause(70);
  s = await snapshot();
  assert.equal(s.pressing, false);
  assert.equal(s.count, 2);
  await settle();
  m = await pose();
  assert.ok(Math.abs(m.a - 1) < 0.025 && Math.abs(m.d - 1) < 0.025, `回弹后应回到原大小：${JSON.stringify(m)}`);
  assert.ok(Math.abs(m.e) < 0.6 && Math.abs(m.f) < 0.6);
  const afterFirst = await audioSpy();
  assert.equal(afterFirst.contexts, 1, '首次手势后应只创建一个 AudioContext');
  assert.ok(afterFirst.oscillators > 0, '按应有合成的音效振荡器');
  note('按住 / 深捏 / 回弹', '160ms 已形变且 +1；800ms 深捏再 +1；松手后约 0.7 秒回到原位；AudioContext 仅首次创建');

  /* ---------------- 3. 快速连点与连捏 ---------------- */
  for (let i = 0; i < 3; i++) {
    await mouseDown(center.cx, center.cy);
    await pause(35);
    await mouseUp(center.cx, center.cy);
    await pause(65);
  }
  s = await snapshot();
  assert.equal(s.count, 5, '三次快速连点各 +1');
  assert.match(s.combo, /连捏 ×3/, `连捏提示：${s.combo}`);
  await shot('desktop-combo');
  await pause(1600);
  s = await snapshot();
  assert.equal(s.combo, '', '约 1.1 秒没有新按压后连捏提示应消失');
  assert.equal(s.count, 5);
  await settle();
  note('快速连点 / 连捏', '3 次快速点按后「连捏 ×3」出现并在停手后消失');

  /* ---------------- 4. 拖动歪头 + 松手归位 ---------------- */
  let beforeDrag = (await snapshot()).count;
  await mouseDown(center.cx, center.cy);
  await pause(100);
  await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: center.cx + 100, y: center.cy - 28, button: 'left', buttons: 1 });
  await pause(180);
  s = await snapshot();
  assert.equal(s.count, beforeDrag + 1, '拖动的一次按压只计一次');
  m = await pose();
  assert.ok(m.e > 5, `拖动应带位移：${JSON.stringify(m)}`);
  assert.ok(Math.abs(m.b) > 0.015, `拖动应带旋转：b=${m.b}`);
  assert.ok(m.inline.includes('rotate('));
  assert.equal(await evaluate('scrollY'), 0, '在舞台上拖动不应滚动页面');
  await shot('desktop-drag');
  const heldAfterShot = await snapshot();
  assert.ok(heldAfterShot.count === beforeDrag + 1 || heldAfterShot.count === beforeDrag + 2, '按住超 0.8 秒允许触发深捏');
  await mouseUp(center.cx + 100, center.cy - 28);
  await pause(70);
  const releasedDrag = await snapshot();
  assert.equal(releasedDrag.count, heldAfterShot.count);
  await settle();
  m = await pose();
  assert.ok(Math.abs(m.a - 1) < 0.03 && Math.abs(m.d - 1) < 0.03 && Math.abs(m.e) < 0.6, `拖动松手后未归位：${JSON.stringify(m)}`);
  note('按住拖动', '一次按压计一次；拖动带来 translate + rotate，页面不滚动；松手归位');

  /* ---------------- 5. 键盘：空格按住 / 回车 ---------------- */
  await evaluate(`document.getElementById('stage').focus()`);
  assert.equal(await evaluate('document.activeElement.id'), 'stage');
  let baseK = (await snapshot()).count;
  await keyEvent('keyDown', ' ', 'Space', 32, ' ');
  await pause(150);
  s = await snapshot();
  assert.equal(s.count, baseK + 1, '空格按下 +1');
  assert.equal(s.pressing, true);
  await keyEvent('keyDown', ' ', 'Space', 32, ' '); // 模拟按住时的 repeat
  await pause(40);
  assert.equal((await snapshot()).count, baseK + 1, '长按 repeat 不应重复计数');
  await waitForCount(baseK + 2, 1600);
  assert.ok((await snapshot()).hint.includes('深捏'));
  await keyEvent('keyUp', ' ', 'Space', 32);
  await settle();
  s = await snapshot();
  assert.equal(s.count, baseK + 2, '空格长按与指针长按同样 +2');
  assert.equal(s.pressing, false);
  baseK = s.count;
  await keyEvent('keyDown', 'Enter', 'Enter', 13, '\r');
  await pause(90);
  assert.equal((await snapshot()).count, baseK + 1, '回车按下 +1');
  await keyEvent('keyUp', 'Enter', 'Enter', 13);
  await settle();
  assert.equal((await snapshot()).count, baseK + 1);
  note('键盘操作', '空格按住：首次 +1、repeat 不重复、0.8 秒深捏再 +1；回车 +1；松手/松键后回弹');

  /* ---------------- 6. 五只角色切换 ---------------- */
  let beforeSwitch = (await snapshot()).count;
  for (const character of SQUISHIES.slice(1)) {
    await selectByClick(character.id);
    await settle();
    s = await snapshot();
    assert.equal(s.character, character.id);
    assert.equal(s.count, beforeSwitch, '切换角色不应改变计数');
    assert.ok(s.stageLabel.includes(character.name), `${character.id} 舞台标签`);
    assert.ok(await evaluate(`document.getElementById('squishy').innerHTML.includes(${JSON.stringify(character.id + '-')})`), true);
    assert.equal((await cssVar('--accent-deep')).toLowerCase(), character.theme.accentDeep.toLowerCase());
    assert.equal(await evaluate(`document.querySelector('.squad-btn[aria-checked="true"]').dataset.character`), character.id);
    assert.equal(s.stored?.character, character.id);
    assert.ok(s.reaction.includes(character.name), `切换台词应带名字：${s.reaction}`);
    await shot(`desktop-${character.id}`);
    note(`切换到 ${character.name}`, '主题色 / SVG / 舞台标签 / 选中态 / 存储同步，计数不变');
  }
  // 切回桃气包（随后会再做持久化验证）
  await selectByClick('peach');
  await settle();
  assert.equal((await snapshot()).character, 'peach');

  /* ---------------- 7. 音效开关真实静音 ---------------- */
  const beforeMute = await snapshot();
  await clickSelector('#sound-toggle');
  await pause(120);
  s = await snapshot();
  assert.equal(s.sound, 'false');
  assert.equal(s.soundState, '关');
  assert.equal(s.stored.sound, false);
  assert.ok(s.toast.includes('音效已关闭'));
  let osc = (await audioSpy()).oscillators;
  await tapStage(center);
  await settle();
  assert.equal((await audioSpy()).oscillators, osc, '静音后按压不应创建新的振荡器');
  await clickSelector('#sound-toggle');
  await pause(120);
  s = await snapshot();
  assert.equal(s.sound, 'true');
  assert.equal(s.stored.sound, true);
  assert.ok(s.toast.includes('音效打开'));
  assert.ok((await audioSpy()).oscillators > osc, '重新打开音效应有提示音');
  osc = (await audioSpy()).oscillators;
  await tapStage(center);
  await settle();
  assert.ok((await audioSpy()).oscillators > osc, '打开音效后按压应真的发合成音');
  await clickSelector('#sound-toggle');
  await pause(100);
  assert.equal((await snapshot()).sound, 'false');
  note('音效开关', '静音后不创建新音效振荡器；重开后恢复；关闭状态写入存储');

  /* ---------------- 8. 刷新后保留 ---------------- */
  const beforeReload = await snapshot();
  await navigate();
  s = await snapshot();
  assert.equal(s.count, beforeReload.count, '刷新后今日计数保留');
  assert.equal(s.total, beforeReload.total, '刷新后累计保留');
  assert.equal(s.character, 'peach', '刷新后记住上次角色');
  assert.equal(s.sound, 'false', '刷新后记住静音偏好');
  assert.equal(s.soundState, '关');
  assert.equal(s.fav, beforeReload.fav);
  assert.equal(s.stored.daily.count, beforeReload.count);
  assert.equal(s.sw, s.iw);
  assert.equal((await audioSpy()).contexts, 0, '刷新后新的页面在用户手势前不创建 AudioContext');
  note('实际刷新', `计数 ${s.count}、累计 ${s.total}、角色与静音偏好都恢复；刷新后未提前创建音频上下文`);

  /* ---------------- 9. Tab 焦点、空格与方向键选择角色 ---------------- */
  const tabOrder = [];
  let reachedStage = false;
  for (let i = 0; i < 9; i++) {
    await pressTab();
    await pause(50);
    const active = await evaluate(`(() => { const a = document.activeElement; return { id: a.id || '', cls: typeof a.className === 'string' ? a.className : '', tag: a.tagName }; })()`);
    tabOrder.push(active.id || active.cls || active.tag);
    if (active.id === 'stage') { reachedStage = true; break; }
  }
  assert.ok(reachedStage, `Tab 应能到达舞台，顺序：${tabOrder.join(' → ')}`);
  assert.equal(await evaluate(`document.getElementById('stage').matches(':focus-visible')`), true, 'Tab 聚焦时应有 :focus-visible');
  assert.notEqual(await evaluate(`getComputedStyle(document.getElementById('stage')).outlineStyle`), 'none', '键盘聚焦应有可见焦点环');
  baseK = (await snapshot()).count;
  await keyEvent('keyDown', ' ', 'Space', 32, ' ');
  await pause(150);
  assert.equal((await snapshot()).count, baseK + 1);
  await waitForCount(baseK + 2, 1600);
  await keyEvent('keyUp', ' ', 'Space', 32);
  await settle();
  assert.equal((await snapshot()).count, baseK + 2);
  await pressTab(); // 舞台之后的下一站应是当前选中的角色按钮
  await pause(80);
  let active = await evaluate(`(() => { const a = document.activeElement; return { id: a.id || '', cls: typeof a.className === 'string' ? a.className : '', character: a.dataset?.character || '' }; })()`);
  assert.ok(active.cls.includes('squad-btn'), `舞台后的焦点应是角色按钮：${JSON.stringify(active)}`);
  const beforeArrow = (await snapshot()).count;
  const prevChar = active.character;
  await keyEvent('keyDown', 'ArrowRight', 'ArrowRight', 39);
  await keyEvent('keyUp', 'ArrowRight', 'ArrowRight', 39);
  await pause(160);
  s = await snapshot();
  assert.notEqual(s.character, prevChar, '方向键应切换角色');
  assert.equal(s.count, beforeArrow, '方向键切换不计数');
  active = await evaluate(`document.activeElement.dataset?.character || ''`);
  assert.equal(active, s.character, '焦点跟随方向键切换');
  await settle();
  note('Tab / 空格 / 方向键', `Tab 顺序 ${tabOrder.join(' → ')} → 空格式捏捏 → 下一站角色按钮 → 方向键切换；焦点环可见`);

  /* ---------------- 10. 30 下满格：庆祝一次，之后继续计数 ---------------- */
  const beforeFill = await snapshot();
  await evaluate(`(() => {
    const p = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));
    const add = 29 - p.daily.count;
    p.daily.count = 29;
    p.total += add;
    p.byCharacter.peach = (p.byCharacter.peach || 0) + add;
    localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, JSON.stringify(p));
  })()`);
  await navigate();
  s = await snapshot();
  assert.equal(s.count, 29);
  assert.equal(s.meterNow, '29');
  assert.equal(s.meterWidth, '97%');
  assert.equal(s.full, false);
  assert.equal(s.goal, '再捏 1 下，今日份软乎乎就满格。');
  const totalBefore = s.total;
  await tapStage(center, 35);
  await pause(70);
  s = await snapshot();
  assert.equal(s.count, 30);
  assert.equal(s.full, true);
  assert.ok(s.goal.includes('已满格'), `满格文案：${s.goal}`);
  assert.equal(s.meterNow, '30');
  assert.equal(s.meterWidth, '100%');
  assert.equal(s.celebrate, true, '跨过 30 时今日面板应庆祝');
  assert.equal(s.toastOn, true);
  assert.ok(s.toast.includes('满格'));
  assert.ok(s.hint.includes('满格'));
  assert.equal(s.stored.daily.count, 30);
  await shot('desktop-full');
  assert.ok(await waitFor(async () => !(await snapshot()).celebrate, 3000), '庆祝动画应自动结束');
  assert.ok(await waitFor(async () => !(await snapshot()).toastOn, 4000), '满格提示应自动消失');
  await settle();
  s = await snapshot();
  assert.equal(s.full, true);
  assert.equal(s.goal.includes('已满格'), true);
  await tapStage(center, 35);
  await pause(100);
  s = await snapshot();
  assert.equal(s.count, 31, '满格后仍可继续计数');
  assert.equal(s.full, true);
  assert.equal(s.celebrate, false, '满格后不应重复庆祝');
  assert.equal(s.toastOn, false, '满格后不应再次弹庆祝提示');
  assert.equal(s.stored.daily.count, 31);
  assert.equal(s.meterNow, '30', 'aria-valuenow 不超过 max=30');
  assert.ok(s.meterText.includes('31'), 'aria-valuetext 仍报告真实次数');
  await settle();
  assert.ok((await snapshot()).total >= totalBefore + 2);
  note('每日 30 下满格', '29→30 触发一次庆祝与 toast，进度 100%，aria 合理；31 下继续计数且不重复庆祝');

  /* ---------------- 11. 跨日：今日归零，累计保留 ---------------- */
  const totalAtEnd = (await snapshot()).total;
  await evaluate(`(() => {
    const p = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));
    p.daily.date = '2020-01-01'; p.daily.count = 17;
    localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, JSON.stringify(p));
  })()`);
  await navigate();
  s = await snapshot();
  assert.equal(s.count, 0, '隔日今日计数应从 0 开始');
  assert.equal(s.total, totalAtEnd, '隔日累计应保留');
  assert.equal(s.full, false);
  assert.equal(s.goal, '捏第一下，启动今日份软乎乎。');
  assert.equal(s.meterNow, '0');
  assert.equal(s.date, `${Number(dateKey().split('-')[1])}.${dateKey().split('-')[2]}`);
  assert.equal(s.stored.daily.date, '2020-01-01', '页面只读不写回，直到下一次动作才落盘新日期');
  await tapStage(center, 35);
  await settle();
  s = await snapshot();
  assert.equal(s.count, 1);
  assert.equal(s.stored.daily.date, dateKey(), '下一次按压后今日日期写回今天');
  assert.equal(s.total, totalAtEnd + 1);
  note('按本机日期跨日', '伪造昨日存档后重新载入：今日 0、累计不变、满格状态清除；再捏一下写回今天');

  /* 11b. 脆皮跨日（浏览器）：今日脆响归零、累计脆响保留、软数据互不串 */
  await evaluate(`(() => {
    const p = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));
    p.mode = 'crispy';
    p.crispy.daily = { date: '2020-01-01', count: 5 };
    p.crispy.total = 9;
    p.crispy.byCharacter = { 'sugar-peach': 9 };
    localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, JSON.stringify(p));
  })()`);
  await navigate();
  s = await snapshot();
  assert.equal(s.mode, 'crispy');
  assert.equal(s.todayHeading, '今日脆响');
  assert.equal(s.count, 0, '脆皮跨日今日脆响应归零');
  assert.equal(s.total, 9, '脆皮跨日累计脆响应保留 9');
  const softCountDuringCrispCross = s.stored.daily.count;
  await clickSelector('#mode-soft'); // setMode 内会 persist，把 normalize 后的日期写回 localStorage
  assert.ok(await waitFor(async () => (await snapshot()).mode === 'soft', 2000));
  s = await snapshot();
  assert.equal(s.stored.crispy.daily.date, dateKey(), '落盘后脆皮今日日期写回今天');
  assert.equal(s.stored.crispy.daily.count, 0);
  assert.equal(s.stored.crispy.total, 9);
  assert.equal(s.stored.daily.count, softCountDuringCrispCross, '脆皮跨日不改软模式今日次数');
  assert.equal(s.stored.daily.date, dateKey());
  // 把本节测试伪造的累计脆响清零，恢复后续第 14 节“从 0 只开始”的起点。
  await evaluate(`(() => {
    const p = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));
    p.crispy.total = 0;
    p.crispy.byCharacter = { 'sugar-peach': 0 };
    localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, JSON.stringify(p));
  })()`);
  await navigate(); // 同步清空页面内存里的 profile.crispy.total，避免后续 persist 写回 9
  note('脆皮跨日（浏览器）', '伪造昨日脆皮存档：载入今日脆响 0、累计 9 保留；落盘后日期写回今天，软计数不动');

  /* ---------------- 12. 帮助原生对话框 ---------------- */
  await clickSelector('#help-open');
  await pause(100);
  assert.equal(await evaluate(`document.getElementById('help-dialog').open`), true);
  assert.equal(await evaluate(`document.documentElement.classList.contains('no-scroll')`), true);
  const helpText = await evaluate(`document.getElementById('help-dialog').innerText`);
  for (const word of ['怎么捏', '0.8 秒', '两根手指', '30 下', '不登录', '本地存储']) assert.ok(helpText.includes(word), `帮助应包含 ${word}`);
  await shot('desktop-help');
  await pressEscape();
  assert.ok(await waitFor(async () => !(await evaluate(`document.getElementById('help-dialog').open`)), 1000), 'Esc 应关闭帮助');
  assert.ok(await waitFor(async () => !(await evaluate(`document.documentElement.classList.contains('no-scroll')`)), 1000), '关闭帮助后应解除滚动锁');
  await evaluate(`document.getElementById('help-link').click()`);
  await pause(100);
  assert.equal(await evaluate(`document.getElementById('help-dialog').open`), true);
  await evaluate(`document.getElementById('help-close-primary').click()`);
  assert.ok(await waitFor(async () => !(await evaluate(`document.getElementById('help-dialog').open`)), 1000), '主按钮应关闭帮助');
  assert.ok(await waitFor(async () => !(await evaluate(`document.documentElement.classList.contains('no-scroll')`)), 1000), '主按钮关闭后应解除滚动锁');
  note('玩法帮助', '原生 dialog 打开/Esc 关闭/主按钮关闭/滚动锁，内容覆盖深捏、多指、30 下与隐私');

  /* ---------------- 13. 分享复制与剪贴板失败兜底 ---------------- */
  await evaluate(`(() => {
    window.__copied = null;
    try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch {}
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.__copied = text; } }, configurable: true });
  })()`);
  await clickSelector('#share');
  await pause(150);
  const copied = await evaluate('window.__copied');
  const shareState = await snapshot();
  const shareCharacter = SQUISHIES.find((c) => c.id === shareState.character).name;
  assert.ok(copied && copied.includes('1 下'), `分享文案应来自当前数据：${copied}`);
  assert.ok(copied.includes(shareCharacter), `分享文案应写当前角色 ${shareCharacter}：${copied}`);
  const expectedUrl = await evaluate(`(() => { const c = document.querySelector('link[rel="canonical"]'); return c ? c.href : location.origin + location.pathname; })()`);
  assert.ok(copied.includes(expectedUrl), `分享文案应含页面地址 ${expectedUrl}`);
  s = await snapshot();
  assert.ok(s.toastOn && s.toast.includes('已复制'), '复制成功应有提示');
  await evaluate(`(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied'); } }, configurable: true });
    Object.defineProperty(document, 'execCommand', { value: () => false, configurable: true });
  })()`);
  await clickSelector('#share');
  await pause(160);
  assert.equal(await evaluate(`document.getElementById('share-dialog').open`), true);
  const fallbackText = await evaluate(`document.getElementById('share-text').value`);
  assert.equal(fallbackText, copied);
  await shot('desktop-share-fallback');
  await pressEscape();
  assert.ok(await waitFor(async () => !(await evaluate(`document.getElementById('share-dialog').open`)), 1000), 'Esc 应关闭分享兜底');
  assert.ok(await waitFor(async () => !(await evaluate(`document.documentElement.classList.contains('no-scroll')`)), 1000), '关闭分享后应解除滚动锁');
  note('分享', '复制文案含今日次数/当前角色/地址；剪贴板失败时打开含全文的兜底对话框，Esc 可关');

  /* ---------------- 14. 脆皮捏捏：第二种模式 ---------------- */
  const softBeforeCrisp = await snapshot();
  await clickSelector('#mode-crispy');
  assert.ok(await waitFor(async () => (await snapshot()).mode === 'crispy', 2500), '点击脆皮模式后应切换');
  await pause(120);
  s = await snapshot();
  assert.equal(s.mode, 'crispy');
  assert.equal(s.character, 'sugar-peach');
  assert.equal(s.todayHeading, '今日脆响');
  assert.equal(s.count, 0, '切到脆皮时今日脆响从 0 开始');
  assert.equal(s.countUnit, '只');
  assert.equal(s.totalUnit, '只');
  assert.equal(s.meterHidden, true);
  assert.equal(s.squadCount, 1);
  assert.equal(s.squadTitle, '今日脆皮');
  assert.equal(s.squadMeta, '1 只 · 可重复裹壳');
  assert.ok(s.hero.includes('咔嚓一下') && s.hero.includes('烦恼碎掉'));
  assert.equal(s.sticker, 'CRUNCH!');
  assert.equal(s.shareCta, '把这一声脆响分给朋友');
  assert.ok(s.goal.includes('按住糖壳桃桃'));
  assert.equal(s.statOneLabel, '糖壳口味');
  assert.equal(s.fav, '焦糖糖壳');
  assert.equal(s.statTwoLabel, '累计脆响');
  assert.equal(s.modeCrispyPressed, 'true');
  assert.equal(s.modeSoftPressed, 'false');
  assert.equal(s.sw, s.iw);
  assert.equal(s.sh, s.ih);
  assert.equal(s.stored.mode, 'crispy');
  assert.equal(s.stored.daily.count, softBeforeCrisp.count, '切换不改变软模式今日计数');
  assert.equal(s.stored.total, softBeforeCrisp.total);
  assert.equal(s.stored.crispy.daily.count, 0);
  assert.equal((await cssVar('--accent-deep')).toLowerCase(), '#8a4a12');
  await waitFor(async () => !(await snapshot()).toastOn, 3500);
  await shot('desktop-crispy-home');
  note('脆皮捏捏模式切换', '标题/导语/主题/统计/角色栏/分享文案全部切换；软计数不变；记住模式');

  /* 14a. 今日脆响分享卡：0 只也能分享，不编造成绩 */
  await evaluate(`(() => {
    window.__vibrateCalls = [];
    try { Object.defineProperty(navigator, 'vibrate', { value: (pattern) => { window.__vibrateCalls.push(pattern); return true; }, configurable: true }); } catch {}
    try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch {}
    try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); } catch {}
  })()`);
  await clickSelector('#share');
  assert.ok(await waitFor(async () => await evaluate(`document.getElementById('share-dialog').open`), 6000), '脆皮模式的分享按钮应打开分享卡预览');
  assert.ok(await waitFor(async () => await evaluate(`(() => { const i = document.getElementById('share-card-img'); return i.complete && i.naturalWidth === 1080; })()`), 4000), '分享卡图片应加载完成（1080 宽）');
  const cardZero = await evaluate(`(() => {
    const q = (id) => document.getElementById(id);
    const img = q('share-card-img');
    return {
      nw: img.naturalWidth, nh: img.naturalHeight, src: img.src, alt: img.alt,
      cardHidden: q('share-card-view').hidden, textHidden: q('share-text-view').hidden,
      title: q('share-title').textContent, kicker: q('share-kicker').textContent,
      lead: q('share-card-lead').textContent, hint: q('share-card-hint').textContent,
      action: q('share-card-action').textContent,
    };
  })()`);
  assert.equal(cardZero.cardHidden, false, '分享对话框应切到图片卡视图');
  assert.equal(cardZero.textHidden, true, '分享对话框应隐藏文字兜底视图');
  assert.equal(cardZero.nw, 1080);
  assert.equal(cardZero.nh, 1350);
  assert.ok(cardZero.src.startsWith('blob:'), '分享卡应用本地 blob URL 预览，不走网络');
  assert.equal(cardZero.title, '把这一声脆响分给朋友');
  assert.equal(cardZero.kicker, 'SHARE THE CRUNCH');
  assert.ok(cardZero.lead.includes('今日脆响 0 只'), `0 只应如实显示：${cardZero.lead}`);
  assert.ok(cardZero.alt.includes('0 只'), `图片替代文字应包含 0 只：${cardZero.alt}`);
  assert.equal(cardZero.action, '下载分享卡', '没有文件分享能力时主按钮应是下载');
  assert.ok(cardZero.hint.includes('长按'), '应提示长按保存');
  await pause(320); // 等 dialog-in 动画走完，截图才是稳定的
  await shot('desktop-share-card-zero');

  // 无系统分享能力：主按钮走下载，文件名带日期与 0 只
  await evaluate(`(() => {
    window.__origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { window.__download = { name: this.download, href: this.href }; };
  })()`);
  await evaluate(`document.getElementById('share-card-action').click()`);
  await pause(100);
  const download = await evaluate('window.__download');
  assert.ok(download && download.name === `nieniele-crisp-${dateKey()}-0.png`, `下载文件名应带日期与数量：${JSON.stringify(download)}`);
  assert.ok(download.href.startsWith('blob:'), '下载应指向本地生成的 blob 图片');
  assert.ok((await snapshot()).toast.includes('已开始下载'), '下载后应有提示');
  await evaluate(`HTMLAnchorElement.prototype.click = window.__origAnchorClick; delete window.__origAnchorClick;`);

  await pressEscape();
  assert.ok(await waitFor(async () => !(await evaluate(`document.getElementById('share-dialog').open`)), 1000), 'Esc 应关闭分享卡');
  assert.ok(await waitFor(async () => !(await evaluate(`document.documentElement.classList.contains('no-scroll')`)), 1000), '关闭分享卡后应解除滚动锁');
  assert.ok(await waitFor(async () => (await evaluate(`document.getElementById('share-card-img').getAttribute('src')`)) === null, 1000), '关闭后应释放分享卡图片 URL');
  note('今日脆响分享卡（0 只）', '1080×1350 本地 Canvas 卡片；0 只如实显示不编成绩；无文件分享能力时下载按钮给出带日期的 PNG；Esc 可关且解锁滚动');

  // 连点（down/up 之间不额外等帧）：每下 +20；第二下到 25 出 1 级、第三下 2 级、第四下 3 级、第五下 100 碎。
  const crispCenter = await rectOf('#stage');
  const tapCrisp = async () => {
    await mouseDown(crispCenter.cx, crispCenter.cy);
    await mouseUp(crispCenter.cx, crispCenter.cy);
    await pause(70);
  };
  await tapCrisp();
  s = await snapshot();
  assert.equal(s.count, 0);
  assert.equal(s.crackLayers, 0, '第一下（20）还不到 25，不应出现裂纹');
  assert.ok(await evaluate("document.querySelectorAll('.crisp-chip--star').length > 0"), '轻敲应冒糖屑');
  await tapCrisp();
  s = await snapshot();
  assert.equal(s.crackLayers, 1, '第二下应出现第 1 级裂纹');
  assert.equal(s.count, 0, '出现裂纹时还未碎裂，不增加脆响');
  assert.ok(s.hint.includes('还差') || s.hint.includes('裂缝'), `裂纹提示：${s.hint}`);
  assert.ok(s.stored.crispy.daily.count === 0);
  await pause(420); // 等裂纹生长的动画走完，截图才是稳定态
  await shot('desktop-crispy-crack1');
  await tapCrisp();
  s = await snapshot();
  assert.equal(s.crackLayers, 2, '第三下应出现第 2 级裂纹');
  assert.equal(s.count, 0);
  await tapCrisp();
  s = await snapshot();
  assert.equal(s.crackLayers, 3, '第四下应出现第 3 级裂纹');
  assert.equal(s.count, 0);
  await pause(420); // 同上：等第三级裂纹完全长出来
  await shot('desktop-crispy-crack3');
  await tapCrisp();
  assert.ok(await waitFor(async () => (await snapshot()).core, 2000), '第五下应咔嚓碎开并换成软芯桃气包');
  s = await snapshot();
  assert.equal(s.core, true, '第五下应咔嚓碎开并换成软芯桃气包');
  assert.equal(s.count, 1, '捏碎一隻后今日脆响应为 1');
  assert.equal(s.recoatHidden, false);
  assert.equal(s.hintHidden, true);
  assert.ok(s.shards >= 4, `应飞出糖壳碎片：${s.shards}`);
  assert.equal(s.crackLayers, 0, '碎裂后完整糖壳上的裂纹应消失');
  assert.ok(s.goal.includes('今天已捏碎 1 只'));
  assert.ok(s.toast.includes('咔嚓'));
  assert.equal(s.stored.crispy.daily.count, 1);
  assert.equal(s.stored.crispy.total, 1);
  assert.equal(s.stored.crispy.byCharacter['sugar-peach'], 1);
  assert.equal(s.stored.daily.count, softBeforeCrisp.count, '脆响不记到软模式');
  assert.equal(s.stored.total, softBeforeCrisp.total);
  assert.deepEqual(await evaluate('window.__vibrateCalls'), [], '音效关闭时不震动（震动跟随音效开关）');
  await shot('desktop-crispy-broken');
  await settle(6000);
  s = await snapshot();
  assert.equal(s.pressing, false);
  assert.equal(s.count, 1);
  assert.equal(s.core, true);
  note('脆皮捏捏的脆壳', '连点逐级 0→1→2→3 级裂纹（0 只未碎）→ 第 5 下咔嚓：换桃气包软芯、飞出碎片、一次性 +1 只脆响；软计数不动');

  await pause(900);
  await mouseDown(crispCenter.cx, crispCenter.cy);
  await pause(220);
  await shot('desktop-crispy-core');
  s = await snapshot();
  assert.equal(s.count, 1, '捏软芯不增加脆响');
  assert.equal(await evaluate("document.querySelectorAll('.crisp-chip--star').length"), 0, '糖屑应消失，软芯不再冒糖屑');
  assert.equal(s.core, true);
  assert.ok(s.sq > 0.12, `糖壳碎后软芯应可被捏：sq=${s.sq}`);
  const corePose = await pose();
  assert.ok(corePose.a > 1.03 && corePose.d < 0.98);
  await mouseUp(crispCenter.cx, crispCenter.cy);
  await settle(6000);
  assert.equal((await snapshot()).count, 1);
  await clickSelector('#recoat');
  assert.ok(await waitFor(async () => !(await snapshot()).core, 2500), '再来一只应恢复完整糖壳');
  await settle(6000);
  s = await snapshot();
  assert.equal(s.core, false, '再来一只应恢复完整糖壳');
  assert.equal(s.recoatHidden, true);
  assert.equal(s.hintHidden, false);
  assert.equal(s.shards, 0);
  assert.equal(s.crackLayers, 0);
  assert.equal(s.count, 1, '重新裹壳不改变今日脆响');
  assert.ok(s.reaction.includes('糖壳裹好'));
  await shot('desktop-crispy-recoat');
  note('碎后软芯与再来一只', '软芯可继续捏但不再计脆响；「再来一只」清掉裂纹/碎片/碎裂态，回到完整糖壳且计数不变');

  // 按住不放：约 1.29 秒把第二只糖壳按碎（裂紋会在中途自己长出来）。
  await pause(900);
  await mouseDown(crispCenter.cx, crispCenter.cy);
  s = await snapshot();
  assert.equal(s.count, 1, '刚按住时还未碎');
  await pause(420);
  await shot('desktop-crispy-hold');
  assert.ok(await waitForCount(2, 7000), '按住约 1.3 秒应能捏碎糖壳');
  s = await snapshot();
  assert.equal(s.core, true);
  assert.ok(s.shards >= 4);
  assert.equal(s.stored.crispy.total, 2);
  await shot('desktop-crispy-hold-broken');
  await mouseUp(crispCenter.cx, crispCenter.cy);
  await settle(6000);

  await clickSelector('#recoat');
  assert.ok(await waitFor(async () => !(await snapshot()).core, 2500), '再来一只应恢复完整糖壳');
  await settle(6000);
  await pause(700);
  await evaluate(`document.getElementById('stage').focus()`);
  assert.equal(await evaluate('document.activeElement.id'), 'stage');
  await keyEvent('keyDown', ' ', 'Space', 32, ' ');
  await pause(500);
  await shot('desktop-crispy-keyboard');
  assert.ok(await waitForCount(3, 7000), '空格按住应能敲碎糖壳');
  await keyEvent('keyUp', ' ', 'Space', 32);
  await settle(6000);
  s = await snapshot();
  assert.equal(s.count, 3);
  assert.equal(s.core, true);
  assert.equal(s.stored.crispy.total, 3);
  note('脆皮按住与键盘', '重新裹壳后，按住约 1.3 秒碎成第 2 只；再裹壳后空格按住碎成第 3 只，键盘也可玩');

  await navigate();
  s = await snapshot();
  assert.equal(s.mode, 'crispy', '刷新后记住脆皮模式');
  assert.equal(s.count, 3, '刷新后今日脆响保留');
  assert.equal(s.total, 3, '刷新后累计脆响保留');
  assert.equal(s.core, false, '刷新后是完好的新一只糖壳');
  assert.equal(s.crackLayers, 0);
  assert.equal(s.recoatHidden, true);
  assert.equal(s.squadCount, 1);
  assert.equal(s.stored.crispy.total, 3);
  assert.equal(s.stored.daily.count, softBeforeCrisp.count, '切到脆皮再刷新，软计数仍在');
  assert.equal(s.stored.character, softBeforeCrisp.character, '软模式上次角色仍被记住');
  await shot('desktop-crispy-reload');
  note('脆皮刷新保持', '刷新记住脆皮模式与 3 只脆响；糖壳回到完好的新一只，软计数与上次软角色仍被保留');

  /* 14b. 3 只时的分享卡 → 系统文件分享；音效打开后的震动反馈 */
  await evaluate(`(() => {
    window.__vibrateCalls = [];
    window.__shared = null;
    try { Object.defineProperty(navigator, 'vibrate', { value: (pattern) => { window.__vibrateCalls.push(pattern); return true; }, configurable: true }); } catch {}
    try {
      Object.defineProperty(navigator, 'canShare', { value: (data) => Boolean(data && Array.isArray(data.files) && data.files.length === 1 && data.files[0].type === 'image/png'), configurable: true });
      Object.defineProperty(navigator, 'share', { value: async (data) => {
        window.__shared = { title: data.title, text: data.text, files: (data.files || []).map((file) => ({ name: file.name, type: file.type, size: file.size })) };
      }, configurable: true });
    } catch {}
  })()`);
  await clickSelector('#share');
  assert.ok(await waitFor(async () => await evaluate(`document.getElementById('share-dialog').open`), 6000), '3 只脆响应能打开分享卡');
  assert.ok(await waitFor(async () => await evaluate(`(() => { const i = document.getElementById('share-card-img'); return i.complete && i.naturalWidth === 1080; })()`), 4000));
  const cardThree = await evaluate(`(() => ({
    lead: document.getElementById('share-card-lead').textContent,
    hint: document.getElementById('share-card-hint').textContent,
    action: document.getElementById('share-card-action').textContent,
    alt: document.getElementById('share-card-img').alt,
  }))()`);
  assert.ok(cardThree.lead.includes('今日脆响 3 只'), `分享卡读数应为 3 只：${cardThree.lead}`);
  assert.ok(cardThree.alt.includes('3 只'), `图片替代文字应包含 3 只：${cardThree.alt}`);
  assert.equal(cardThree.action, '分享这张卡片', '有文件分享能力时主按钮应变成分享');
  assert.ok(cardThree.hint.includes('长按'));
  await pause(320); // 等 dialog-in 动画走完，截图才是稳定的
  await shot('desktop-share-card');
  await evaluate(`document.getElementById('share-card-action').click()`);
  assert.ok(await waitFor(async () => !(await evaluate(`document.getElementById('share-dialog').open`)), 2000), '系统分享成功后应关闭分享卡');
  const shared = await evaluate('window.__shared');
  assert.ok(shared, '应调用 navigator.share');
  assert.equal(shared.title, '今日脆响 · 捏捏乐');
  assert.ok(shared.text.includes('3 只脆皮捏捏'), `分享文案应带 3 只脆响：${shared.text}`);
  assert.equal(shared.files.length, 1);
  assert.equal(shared.files[0].name, `nieniele-crisp-${dateKey()}-3.png`);
  assert.equal(shared.files[0].type, 'image/png');
  assert.ok(shared.files[0].size > 20000, `分享卡 PNG 应是一张真图：${shared.files[0].size} bytes`);
  assert.ok((await snapshot()).toast.includes('分享成功'));
  await waitFor(async () => !(await snapshot()).toastOn, 3000);
  note('今日脆响分享卡（3 只）+ 系统文件分享', '卡片读数 3 只；可分享文件时主按钮为「分享这张卡片」，navigator.share 收到 1 张 PNG 与分享文案；成功后关闭对话框');

  await clickSelector('#sound-toggle');
  await pause(120);
  assert.equal((await snapshot()).sound, 'true', '应能重新打开音效');
  const holdCenter = await rectOf('#stage');
  await mouseDown(holdCenter.cx, holdCenter.cy);
  assert.ok(await waitForCount(4, 7000), '打开音效后按住应能再敲碎一只');
  await mouseUp(holdCenter.cx, holdCenter.cy);
  await settle(6000);
  s = await snapshot();
  assert.equal(s.count, 4);
  const vibes = await evaluate('window.__vibrateCalls');
  assert.ok(vibes.length >= 2, `应有裂纹与碎壳震动：${JSON.stringify(vibes)}`);
  assert.deepEqual(vibes[vibes.length - 1], [26, 28, 46], '碎壳应是三拍震动');
  assert.ok(vibes.slice(0, -1).every((v) => v === 12), `裂纹升级应是短震：${JSON.stringify(vibes)}`);
  assert.ok(vibes.slice(0, -1).length >= 1, '按住过程中至少跨一级裂纹');
  await shot('desktop-crispy-haptic');
  note('震动反馈', '音效关闭时不震；打开后裂纹升级 tick（12ms）、碎壳 break（26/28/46ms 三拍）；不支持的设备静默');

  await clickSelector('#mode-soft');
  assert.ok(await waitFor(async () => (await snapshot()).mode === 'soft', 2500), '点击捏捏乐后应切回软模式');
  await pause(120);
  s = await snapshot();
  assert.equal(s.mode, 'soft');
  assert.equal(s.squadCount, 5);
  assert.equal(s.character, softBeforeCrisp.character);
  assert.equal(s.count, softBeforeCrisp.count, '切回软模式，今日计数仍是原来的数字');
  assert.equal(s.total, softBeforeCrisp.total);
  assert.equal(s.todayHeading, '今日软乎乎');
  assert.equal(s.countUnit, '下');
  assert.equal(s.meterHidden, false);
  assert.equal(s.recoatHidden, true);
  assert.equal(s.hintHidden, false);
  assert.ok(s.hero.includes('捏一下'));
  assert.equal(s.sticker, 'SOFT!');
  assert.equal(s.modeSoftPressed, 'true');
  assert.equal(s.modeCrispyPressed, 'false');
  note('切回捏捏乐', '五只软捏捏、主题、统计和上次选的角色全部原样回来；软/脆的今日与累计互不混');

  /* ---------------- 14d–14g. 脆皮深度视觉与手感验收（测完恢复 localStorage，不影响后续 3 只分享卡/震动） ---------------- */
  const savedRawProfile = await evaluate(`localStorage.getItem(${JSON.stringify(STORAGE_KEY)})`);
  const freshCrispyClean = async () => {
    await evaluate(`(() => {
      const cur = JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}) || '{}');
      cur.mode = 'crispy';
      cur.sound = false;
      localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, JSON.stringify(cur));
    })()`);
    await navigate();
    await settle(6000);
  };

  try {
    // 14d. 5 个不同触点（左肩/右颊/中心/左下/下巴上方）：双击到第 1 级裂纹后校验 CTM 原点、裁剪、图层顺序与壳压条
    const ctmPoints = [
      [106, 118], [218, 132], [160, 164], [108, 198], [166, 226],
    ];
    const ctmErrors = [];
    for (const [tx, ty] of ctmPoints) {
      await freshCrispyClean();
      // 两次快速点按（每下 +20，第二次跨过 25 出第 1 级裂纹），第二次点击位置即第 1 级裂纹原点。
      const tapSvgPoint = async (x, y) => {
        const p = await evaluate(`(() => { const s = document.querySelector('#squishy svg'); const q = s.createSVGPoint(); q.x = ${x}; q.y = ${y}; const r = q.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; })()`);
        await mouseDown(p.x, p.y);
        await mouseUp(p.x, p.y);
      };
      await tapSvgPoint(tx, ty);
      await pause(45);
      await tapSvgPoint(tx, ty);
      await settle(6000);
      const info = await evaluate(`(() => {
        const g = document.querySelector('.crisp-cracks[data-level="1"]');
        const face = document.querySelector('.sq-face');
        const crack = document.querySelector('.crisp-cracks .crisp-crack');
        const gauge = document.getElementById('crisp-gauge');
        return {
          layers: document.querySelectorAll('.crisp-cracks').length,
          ox: g ? Number(g.dataset.originX) : NaN,
          oy: g ? Number(g.dataset.originY) : NaN,
          clip: g ? g.getAttribute('clip-path') : '',
          faceAfterCrack: g && face ? Boolean(g.compareDocumentPosition(face) & Node.DOCUMENT_POSITION_FOLLOWING) : false,
          crackFill: crack ? getComputedStyle(crack).fill : 'none',
          crackDash: crack ? getComputedStyle(crack).strokeDasharray : '',
          ribbonClosed: crack ? (crack.getAttribute('d').endsWith('Z')) : false,
          gaugeNow: Number(gauge.getAttribute('aria-valuenow')),
          gaugeText: gauge.getAttribute('aria-valuetext'),
          secondary: document.getElementById('sticker-secondary').textContent,
        };
      })()`);
      assert.ok(info.layers >= 1, `触点 (${tx},${ty}) 双击后应有裂纹层`);
      const err = Math.hypot(info.ox - tx, info.oy - ty);
      ctmErrors.push(err);
      assert.ok(err <= 6, `CTM 原点误差应 ≤6 SVG 单位，实测 (${tx},${ty})→(${info.ox},${info.oy}) 误差 ${err.toFixed(2)}`);
      assert.ok(info.clip.includes('sugar-peach-body-clip'), '裂纹层必须裁剪到糖壳轮廓');
      assert.equal(info.faceAfterCrack, true, '裂纹层在 DOM 中位于脸部之前（脸部不被裂纹压黑）');
      assert.notEqual(info.crackFill, 'none', '裂纹用实心多边形填充，不再依赖 stroke-dasharray 重绘');
      assert.equal(info.crackDash, 'none', '裂纹不设置 stroke-dasharray，规避按住时每帧改父 transform 导致的重绘失效');
      assert.equal(info.ribbonClosed, true);
      assert.ok(info.gaugeNow >= 25, `压力条 aria-valuenow 应反映累积压力 ≥25，实测 ${info.gaugeNow}`);
      assert.ok(info.gaugeText.includes(String(info.gaugeNow)), '壳压条 aria-valuetext 同步');
      assert.equal(info.secondary, info.gaugeNow >= 75 ? '快碎啦' : '咔咔裂');
    }
    note('裂纹触点精度与图层契约', `5 个非中心触点 CTM 原点最大误差 ${Math.max(...ctmErrors).toFixed(2)} SVG 单位；实心收尖 ribbon 无 dash 动画、桃形裁剪、不压脸、壳压条与副贴纸同步`);

    // 14e. 像素级裂纹可见性（全部在松手静止、transform 精确的零变换姿态拍摄，排除形变与表情干扰）
    await freshCrispyClean();
    // 先关闭呼吸动画并等一帧稳定，再算静态 ROI：避免 ±1.2% 呼吸缩放把眼睛边缘平移出固定截图框。
    await evaluate(`document.querySelector('.squishy-art').style.animation = 'none'`);
    await pause(90);
    const roiBefore = await evaluate(`(() => {
      const svg = document.querySelector('#squishy svg');
      const p = svg.createSVGPoint(); p.x = 108; p.y = 116;
      const o = p.matrixTransform(svg.getScreenCTM());
      return { x: o.x - 68, y: o.y - 56, width: 136, height: 124 };
    })()`);
    const baseShotData = (await call('Page.captureScreenshot', { format: 'png', clip: { ...roiBefore, scale: 1 } })).data;
    // 逐像素与同一基准图比对亮度下降（ΔL ≥ 0.06）：细收尖裂纹的抗锯齿边缘也能计入，静态眼睛/外壳亮度不变自然为 0。
    // 实测参考：1 级约 1200px、2 级约 3200px、3 级约 5100px。
    const countAddedDark = async () => {
      const curData = (await call('Page.captureScreenshot', { format: 'png', clip: { ...roiBefore, scale: 1 } })).data;
      return evaluate(`(async () => {
        const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + s; });
        const [a, b] = await Promise.all([load(${JSON.stringify(baseShotData)}), load(${JSON.stringify(curData)})]);
        const cv = document.createElement('canvas'); cv.width = a.width; cv.height = a.height;
        const cx = cv.getContext('2d');
        cx.drawImage(a, 0, 0); const da = cx.getImageData(0, 0, cv.width, cv.height).data;
        cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(b, 0, 0); const db = cx.getImageData(0, 0, cv.width, cv.height).data;
        const lum = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        let added = 0;
        for (let i = 0; i < da.length; i += 4) if (lum(da, i) - lum(db, i) >= 0.06) added++;
        return added;
      })()`);
    };
    const crispyCountBeforeTaps = (await snapshot()).count;
    // 直接在这一干净页面点左肩附近 2 下到第 1 级；再 2 下到第 3 级（与上方 tapCrisp 同一节奏）。
    const clickClient = async (x, y) => { await mouseDown(x, y); await mouseUp(x, y); await pause(70); };
    const lobeClient = await evaluate(`(() => { const s = document.querySelector('#squishy svg'); const q = s.createSVGPoint(); q.x = 108; q.y = 116; const r = q.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; })()`);
    await clickClient(lobeClient.x, lobeClient.y);
    await clickClient(lobeClient.x, lobeClient.y);
    await settle(6000);
    const darkL1 = await countAddedDark();
    await clickClient(lobeClient.x + 10, lobeClient.y + 8);
    await settle(6000);
    const darkL2 = await countAddedDark();
    await clickClient(lobeClient.x + 18, lobeClient.y + 14);
    await settle(6000);
    const sL3 = await snapshot();
    const darkL3 = await countAddedDark();
    assert.equal(sL3.crackLayers, 3, `4 次连点应恰好形成 3 级裂纹，实测 ${sL3.crackLayers}`);
    assert.equal(sL3.count, crispyCountBeforeTaps, '三级裂纹未碎前今日脆响不变');
    assert.ok(darkL1 >= 600, `第 1 级裂纹屏幕上亮度下降像素应 ≥600，实测 ${darkL1}`);
    assert.ok(darkL2 > darkL1 && darkL3 >= 2000 && darkL3 > darkL2, `裂纹亮度下降像素应逐级净增，实测 ${darkL1} → ${darkL2} → ${darkL3}`);
    await shot('desktop-crispy-r2-crack3-detail');
    note('裂纹像素级可见性', `静止同姿态 ROI 亮度下降（ΔL≥0.06）像素实测 1 级 ${darkL1} → 2 级 ${darkL2} → 3 级 ${darkL3}，逐级净增；真实截图像素验证而非只数 DOM`);

    // 14f. 按住壳压单调增长、20% 压力立即吃力表情、松手表情恢复但壳压保留；碎后残壳 + 凹痕留存 + 震落残壳 + R 重裹
    await freshCrispyClean();
    const centerPx = await rectOf('#stage');
    await mouseDown(centerPx.cx, centerPx.cy);
    const sPressEarly = await snapshot();
    assert.equal(sPressEarly.straining, true, '按下后压力约 20% 即应进入吃力表情（不再等到 63.6%）');
    await pause(260);
    const pMid = (await snapshot()).pressureNow;
    await pause(200);
    const pLater = (await snapshot()).pressureNow;
    assert.ok(pLater > pMid && pMid >= 20, `按住时壳压单调增长：pMid=${pMid} → pLater=${pLater}`);
    await mouseUp(centerPx.cx, centerPx.cy);
    const releasedPressure = (await snapshot()).pressureNow;
    assert.ok(releasedPressure >= pLater);
    await pause(160);
    const sRelax = await snapshot();
    assert.equal(sRelax.straining, false, '松手后吃力表情恢复');
    assert.equal(sRelax.pressureNow, releasedPressure, '糖壳裂纹/损伤压力保留，不随松手清零');
    assert.equal(sRelax.gaugeHidden, false);
    assert.equal(sRelax.meterHidden, true, '原今日进度条 #meter 在脆皮模式仍保持隐藏契约');

    // 轻敲补到碎裂（当前压力 pLater，继续点按直到碎）
    const crispCountBeforeShatter = (await snapshot()).count;
    for (let i = 0; i < 8; i++) {
      const coreNow = await evaluate(`document.getElementById('squishy').classList.contains('is-core')`);
      if (coreNow) break;
      await clickClient(centerPx.cx, centerPx.cy);
    }
    assert.ok(await waitFor(async () => (await snapshot()).core, 2000));
    await settle(6000);
    const brokenInfo = await evaluate(`(() => {
      const shards = [...document.querySelectorAll('.shell-shard')];
      const anyLeftTopKeyframe = shards.some(el => el.getAnimations().some(a => (a.effect.getKeyframes() || []).some(k => 'left' in k || 'top' in k)));
      const willChangeOk = shards.every(el => !getComputedStyle(el).willChange.includes('left') && !getComputedStyle(el).willChange.includes('top'));
      const onGround = shards.every(el => parseFloat(el.style.top) >= 83);
      const p = document.querySelector('#peach-body-clip path');
      const len = p.getTotalLength();
      const pts = [];
      for (let i = 0; i < 72; i++) { const q = p.getPointAtLength((len * i) / 72); pts.push([q.x, q.y]); }
      return { shardCount: shards.length, anyLeftTopKeyframe, willChangeOk, onGround, d: p.getAttribute('d'), pts };
    })()`);
    const sBroken = await snapshot();
    assert.equal(sBroken.count, crispCountBeforeShatter + 1, '捏碎这一下今日脆响恰好 +1');
    assert.equal(brokenInfo.shardCount, 16, `正常模式生成 16 片壳片，实测 ${brokenInfo.shardCount}`);
    assert.equal(brokenInfo.anyLeftTopKeyframe, false, '壳片 WAAPI 关键帧不含 left/top，纯 transform 动画');
    assert.equal(brokenInfo.willChangeOk, true, '壳片 will-change 不声明 left/top');
    assert.equal(brokenInfo.onGround, true, '所有壳片落点在舞台地面（top ≥83%），不粘在软桃脸上');
    assert.ok(sBroken.remnants >= 8 && sBroken.remnants <= 12, `碎后边缘附着残壳应为 8–12 片，实测 ${sBroken.remnants}`);

    // 揉捏软芯两次（偏心位置拖动）：凹痕留存、残壳减少、外轮廓回到 identity transform、凹痕不再继续衰减。
    for (const [sx, sy] of [[110, 124], [214, 142]]) {
      const cp = await evaluate(`(() => { const s = document.querySelector('#squishy svg'); const q = s.createSVGPoint(); q.x = ${sx}; q.y = ${sy}; const r = q.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; })()`);
      await mouseDown(cp.x, cp.y);
      await pause(260);
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cp.x + 20, y: cp.y + 8, button: 'left', buttons: 1 });
      await pause(320);
      await call('Page.captureScreenshot', { format: 'png' });
      await mouseUp(cp.x + 20, cp.y + 8);
      await settle(6000);
    }
    // 外层 transform 复位后，内芯轮廓还可能短暂摆动。
    let lastOutline;
    assert.ok(await waitFor(async () => {
      const outline = await evaluate("document.querySelector('#peach-body-clip path').getAttribute('d')");
      const stable = outline === lastOutline;
      lastOutline = outline;
      return stable;
    }, 4000, 250), '软芯轮廓应停止摆动');
    await shot('desktop-crispy-r2-remnants-dent');
    const dentInfo = await evaluate(`(() => {
      const p = document.querySelector('#peach-body-clip path');
      const len = p.getTotalLength();
      const pts = [];
      for (let i = 0; i < 72; i++) { const q = p.getPointAtLength((len * i) / 72); pts.push([q.x, q.y]); }
      return {
        d: p.getAttribute('d'),
        pts,
        remnants: document.querySelectorAll('.shell-remnant').length,
        transform: document.getElementById('squishy').style.transform,
        squeezing: document.getElementById('squishy').classList.contains('is-squeezing'),
        creasePaths: document.querySelectorAll('.core-dent-creases path').length,
        count: Number(document.getElementById('today-count').textContent),
      };
    })()`);
    let maxBoundaryShift = 0;
    for (let i = 0; i < dentInfo.pts.length; i++) {
      maxBoundaryShift = Math.max(maxBoundaryShift, Math.hypot(dentInfo.pts[i][0] - brokenInfo.pts[i][0], dentInfo.pts[i][1] - brokenInfo.pts[i][1]));
    }
    assert.ok(maxBoundaryShift >= 8, `揉后松手静止，轮廓凹痕位移应 ≥8 SVG 单位，实测 ${maxBoundaryShift.toFixed(2)}`);
    assert.ok(dentInfo.remnants < sBroken.remnants, `揉软芯后残壳应被震落减少：${sBroken.remnants} → ${dentInfo.remnants}`);
    assert.equal(dentInfo.transform, 'translate(0px, 0px) rotate(0deg) scale(1, 1)', '弹簧与凹痕摆动收敛后 rAF 正常归零停止');
    assert.equal(dentInfo.squeezing, false);
    assert.ok(dentInfo.creasePaths >= 4, '凹痕处有折痕细纹');
    assert.equal(dentInfo.count, crispCountBeforeShatter + 1, '揉软芯不重复加脆响');
    await pause(1200);
    const dentAgainD = await evaluate(`document.querySelector('#peach-body-clip path').getAttribute('d')`);
    assert.equal(dentAgainD, dentInfo.d, '再过 1.2 秒凹痕依然保持，不慢慢弹回圆桃');

    const countBeforeR = dentInfo.count;
    await evaluate(`document.getElementById('stage').focus()`);
    await tapKey('r', 'KeyR', 82);
    await pause(120);
    const afterR = await snapshot();
    assert.equal(afterR.core, false, 'R 键重新裹壳');
    assert.equal(afterR.shards, 0);
    assert.equal(afterR.remnants, 0, '重裹后边缘残壳清零');
    assert.equal(afterR.crackLayers, 0);
    assert.equal(afterR.pressureNow, 0);
    assert.equal(afterR.gaugeHidden, false);
    assert.equal(afterR.count, countBeforeR, '重裹不改变脆响计数');
    note('残壳 / 软芯凹痕留存 / 下半场互动 / R 重裹', `16 片 transform-only 壳片；残壳 ${sBroken.remnants}→${dentInfo.remnants}；轮廓内缩最大 ${maxBoundaryShift.toFixed(1)} SVG 单位且松手 1.2s 不衰减、弹簧静止停帧；R 键清场且不加分`);
  } finally {
    // 只做精确恢复，不在 finally 里断言，避免掩盖 try 块里的原始异常。
    try {
      await evaluate(`(() => {
        const raw = ${JSON.stringify(savedRawProfile)};
        if (raw === null) localStorage.removeItem(${JSON.stringify(STORAGE_KEY)});
        else localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, raw);
      })()`);
      await navigate();
    } catch { /* noop */ }
  }

  /* ---------------- 15. 手机 390×844：真实触摸、双指、下方卡片 ---------------- */
  await restartChrome();
  await viewport(390, 844, true);
  await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await navigate();
  s = await snapshot();
  assert.equal(s.count, 0);
  assert.equal(s.sw, s.iw, '390 宽不应横向溢出');
  assert.equal(s.sh > s.ih, true, '手机内容应可纵向滚动');
  let layout = await evaluate(`(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width }; }; return { stage: r('#stage'), hint: r('#hint'), reaction: r('#reaction'), topbar: r('.topbar') }; })()`);
  assert.ok(layout.stage.left >= 8 && layout.stage.right <= 390 - 8, '390 宽舞台应完整在屏内');
  assert.ok(layout.stage.top >= 0 && layout.stage.bottom <= 844, '390 首屏应完整看到舞台');
  assert.ok(layout.hint.bottom <= 844 && layout.reaction.bottom <= 844, '390 首屏应看到提示与反应');
  await shot('mobile-390-home');
  const mCenter = await rectOf('#stage');
  let touch = [{ x: mCenter.cx, y: mCenter.cy, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await touchStart(touch);
  await pause(210);
  s = await snapshot();
  assert.equal(s.count, 1, '触摸按下 +1');
  assert.equal(s.pressing, true);
  assert.ok(s.sq > 0.15, `触摸压缩量 ${s.sq}`);
  await shot('mobile-390-squeeze');
  await touchEnd();
  await settle(6000);
  let afterSingle = (await snapshot()).count;
  assert.ok(afterSingle === 1 || afterSingle === 2, `单指触摸后计数 ${afterSingle}`);
  const baseMulti = afterSingle;
  const two = [
    { x: mCenter.cx - 32, y: mCenter.cy + 10, id: 1, radiusX: 4, radiusY: 4, force: 1 },
    { x: mCenter.cx + 32, y: mCenter.cy + 10, id: 2, radiusX: 4, radiusY: 4, force: 1 },
  ];
  await touchStart(two);
  await pause(320);
  s = await snapshot();
  assert.equal(s.count, baseMulti + 1, '双指手势只计一次基础按压');
  assert.ok(s.sq > 0.78, `双指应捏得更深，sq=${s.sq}`);
  assert.ok(s.hint.includes('两只手') || s.hint.includes('深捏'), `双指提示：${s.hint}`);
  await shot('mobile-390-two-finger');
  const beforeMultiEnd = (await snapshot()).count;
  await touchEnd();
  await settle(6000);
  s = await snapshot();
  assert.equal(s.count, beforeMultiEnd, '双指松开不应再额外计数');
  assert.ok(beforeMultiEnd === baseMulti + 1 || beforeMultiEnd === baseMulti + 2, '双指手势一次基础按压（截图久按允许深捏奖励）');
  assert.equal(s.pressing, false);
  assert.ok(s.count >= baseMulti + 1, '双指手势至少 +1');
  note('390×844 触摸', '首屏完整看到舞台；单指 +1；双指更深且只计一次（长按深捏另算）；松手回弹');

  await evaluate(`document.getElementById('stat-panel').scrollIntoView({ block: 'start' })`);
  await pause(300);
  await shot('mobile-390-dashboard');
  const fits = await evaluate(`(() => {
    const qs = [...document.querySelectorAll('.squad-btn'), document.getElementById('share'), document.getElementById('stat-panel')];
    return qs.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -0.5 && r.right <= innerWidth + 0.5; });
  })()`);
  assert.equal(fits, true, '手机下面板与五只角色卡不应超出屏宽');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  await evaluate(`document.querySelector('.squad-btn[data-character="mochi"]').click()`);
  await pause(160);
  await settle();
  assert.equal((await snapshot()).character, 'mochi');
  await evaluate('scrollTo(0, 0)');
  await pause(200);
  await shot('mobile-390-mochi');
  note('390 下方卡片', '统计面板、五只角色、分享按钮都在屏宽内；点选糯糯团子后主题与角色切换');

  await evaluate(`document.getElementById('mode-crispy').click()`);
  await pause(280);
  s = await snapshot();
  assert.equal(s.mode, 'crispy');
  assert.equal(s.character, 'sugar-peach');
  assert.equal(s.count, 0);
  assert.equal(s.sw, s.iw);
  assert.ok(s.hero.includes('咔嚓一下'));
  await waitFor(async () => !(await snapshot()).toastOn, 3200);
  await shot('mobile-390-crispy');
  note('390 脆皮手机视图', '手机切到脆皮捏捏：标题、糖壳卡、统计与舞台都在屏宽内，未有横向溢出');

  const sugarCount = () => evaluate("document.querySelectorAll('.crisp-chip--star').length");

  const mobileShell = await rectOf('#stage');
  await touchStart([{ x: mobileShell.cx - 32, y: mobileShell.cy, id: 1 }]);
  assert.ok(await waitFor(async () => (await snapshot()).crackLayers > 0));
  const cracking = await sugarCount();
  assert.ok(cracking > 0, '长按开裂应冒糖屑');
  assert.ok(await waitFor(async () => (await snapshot()).core));
  await touchEnd();
  assert.ok(await sugarCount() > cracking, '碎壳时应比开裂时飞出更多糖屑');
  await pause(180);
  await shot('mobile-390-crispy-burst');
  s = await snapshot();
  assert.equal(s.sw, s.iw, '糖屑飞散时不能撑宽页面');
  assert.equal(s.count, 1);
  await evaluate("document.getElementById('recoat').click()");
  assert.equal(await sugarCount(), 0, '重新裹壳立即清掉糖屑');
  note('390 脆皮粒子', '单指长按开裂、碎壳时粒子增多，重新裹壳立即清理');

  // 15b. 脆皮双指真实触摸加速（必须在打开任何手机 <dialog> 之前测，绕开无头 Chrome touch-after-dialog CDP bug）
  const cmStage = await rectOf('#stage');
  const singleTouch = [{ x: cmStage.cx, y: cmStage.cy, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await touchStart(singleTouch);
  await pause(300);
  const pTouchSingle = (await snapshot()).pressureNow;
  await touchEnd();
  await pause(120);
  const twoCrispTouch = [
    { x: cmStage.cx - 30, y: cmStage.cy, id: 1, radiusX: 4, radiusY: 4, force: 1 },
    { x: cmStage.cx + 30, y: cmStage.cy, id: 2, radiusX: 4, radiusY: 4, force: 1 },
  ];
  await touchStart(twoCrispTouch);
  await pause(300);
  const sTwoTouch = await snapshot();
  const pTouchTwo = sTwoTouch.pressureNow;
  await touchEnd();
  assert.ok(pTouchSingle >= 20 && pTouchSingle < 70, `单指按住 300ms 压力合理区间，实测 ${pTouchSingle}`);
  const twoDelta = pTouchTwo - pTouchSingle;
  assert.ok(twoDelta >= 24, `双指 300ms 增量应明显高于单指（单指 300ms 约 +18.6、双指约 +33.5），实测增量 +${twoDelta}（${pTouchSingle}→${pTouchTwo}）`);
  await shot('mobile-390-crispy-twofinger');
  note('脆皮双指触摸加速（浏览器）', `真实双 touch point 按住 300ms：壳压 ${pTouchSingle}→${pTouchTwo}（+${twoDelta}，单指同长窗口约 +18.6），验证 ×1.8 倍率走通 Pointer/Touch 管线`);

  // 若双指刚好把壳敲碎，点“再来一只”恢复干净糖壳，保持后续视图一致。
  await settle(6000);
  if ((await snapshot()).core) {
    await clickSelector('#recoat');
    await waitFor(async () => !(await snapshot()).core, 2500);
    await settle(6000);
  }

  // 手机上的分享卡预览：先在屏内看到图，再决定保存 / 分享
  await evaluate(`(() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch {} })()`);
  await evaluate(`document.getElementById('share').click()`);
  assert.ok(await waitFor(async () => await evaluate(`document.getElementById('share-dialog').open`), 6000), '390 手机应能打开分享卡');
  assert.ok(await waitFor(async () => await evaluate(`(() => { const i = document.getElementById('share-card-img'); return i.complete && i.naturalWidth === 1080; })()`), 4000));
  const mobileCard = await evaluate(`(() => {
    const r = document.getElementById('share-card-img').getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight };
  })()`);
  assert.ok(mobileCard.left >= 0 && mobileCard.right <= 390.5, `手机分享卡不应横向溢出：${JSON.stringify(mobileCard)}`);
  assert.ok(mobileCard.sw <= mobileCard.iw, '打开分享卡后页面仍不应横向溢出');
  assert.ok(mobileCard.width > 200 && mobileCard.height > 250, `手机分享卡应有可读尺寸：${JSON.stringify(mobileCard)}`);
  assert.ok(mobileCard.top >= 0 && mobileCard.bottom <= mobileCard.vh, '手机首屏应完整看到分享卡');
  await pause(320); // 等 dialog-in 动画走完，截图才是稳定的
  await shot('mobile-390-share-card');
  await pressEscape();
  assert.ok(await waitFor(async () => !(await evaluate(`document.getElementById('share-dialog').open`)), 1000), 'Esc 应关闭手机分享卡');
  assert.ok(await waitFor(async () => !(await evaluate(`document.documentElement.classList.contains('no-scroll')`)), 1000), '关闭手机分享卡后应解除滚动锁');
  note('390 手机分享卡', '分享卡在 390 宽屏内完整可见、不横向溢出；预览后 Esc 可关并解锁滚动');

  /* ---------------- 16. 320×568：最窄屏仍先看到舞台 ---------------- */
  await viewport(320, 568, true);
  await evaluate('localStorage.clear()');
  await navigate();
  s = await snapshot();
  assert.equal(s.count, 0);
  assert.equal(s.sw, s.iw, '320 宽不应横向溢出');
  layout = await evaluate(`(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width }; }; return { stage: r('#stage'), hint: r('#hint'), lede: getComputedStyle(document.querySelector('.lede')).display, topbarRight: Math.max(...[...document.querySelectorAll('.topbar, .topbar *')].map(e => e.getBoundingClientRect().right)) }; })()`);
  assert.ok(layout.stage.left >= 0 && layout.stage.right <= 320, '320 宽舞台应完整在屏内');
  assert.ok(layout.stage.bottom <= 568, '320 首屏应完整看到舞台');
  assert.ok(layout.hint.bottom <= 568, '320 首屏应看到提示');
  assert.equal(layout.lede, 'none', '矮窄屏应隐藏长导语，把舞台留在首屏');
  assert.ok(layout.topbarRight <= 320.5, `320 顶栏不应溢出：${layout.topbarRight}`);
  await shot('mobile-320-home');
  note('320×568 窄屏', '无横向溢出；顶栏、舞台、提示完整可见；自动隐藏长导语');

  // 320 宽下的脆皮模式：标题、糖壳卡、统计与舞台都应在屏内且不横向溢出。
  await evaluate(`document.getElementById('mode-crispy').click()`);
  await pause(280);
  s = await snapshot();
  assert.equal(s.mode, 'crispy');
  assert.equal(s.character, 'sugar-peach');
  assert.equal(s.sw, s.iw, '320 宽脆皮模式不应横向溢出');
  layout = await evaluate(`(() => { const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; }; return { stage: r('#stage'), squad: r('.squad-btn'), stat: r('#stat-panel'), share: r('#share'), hero: r('h1') }; })()`);
  assert.ok(layout.stage.left >= 0 && layout.stage.right <= 320, '320 脆皮模式舞台应完整在屏内');
  assert.ok(layout.stage.bottom <= 568, '320 脆皮模式首屏应完整看到舞台');
  for (const [name, box] of Object.entries(layout)) {
    if (!box || name === 'stage') continue;
    assert.ok(box.left >= -0.5 && box.right <= 320.5, `320 脆皮模式 ${name} 不应溢出：${JSON.stringify(box)}`);
  }
  await shot('mobile-320-crispy');
  note('320 脆皮窄屏', '脆皮模式在 320 宽下标题、糖壳卡、统计与舞台都在屏内，无横向溢出');

  /* ---------------- 17. 768×1024 平板断点 ---------------- */
  await viewport(768, 1024, true);
  await evaluate('localStorage.clear()');
  await navigate();
  s = await snapshot();
  assert.equal(s.sw, s.iw, '768 宽不应横向溢出');
  layout = await evaluate(`(() => { const b = document.getElementById('stage').getBoundingClientRect(); const r = document.getElementById('reaction').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, reactionBottom: r.bottom, w: b.width }; })()`);
  assert.ok(layout.top >= 0 && layout.bottom <= 1024, '768 首屏应完整看到舞台');
  assert.ok(layout.reactionBottom <= 1024, '768 首屏应看到反应文字');
  await shot('tablet-768-home');
  note('768×1024 平板', '单列居中、无横向溢出、首屏完整看到舞台');

  /* ---------------- 18. 减少动态效果 ---------------- */
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  await viewport(1280, 960, false);
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await evaluate('localStorage.clear()');
  await navigate();
  assert.equal(await evaluate(`matchMedia('(prefers-reduced-motion: reduce)').matches`), true);
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.squishy-art')).animationName`), 'none', '减少动态效果时不呼吸');
  const rCenter = await rectOf('#stage');
  await mouseDown(rCenter.cx, rCenter.cy);
  await pause(260);
  s = await snapshot();
  for (let i = 0; i < 6 && !(s.sq > 0.1); i++) {
    // 无头 Chrome 的 rAF 偶尔会睡过去：一次截图把帧推醒，再读形变；断言不变。
    await call('Page.captureScreenshot', { format: 'png' });
    await pause(150);
    s = await snapshot();
  }
  assert.equal(s.count, 1);
  assert.ok(s.sq > 0.1, '减少动态效果时仍应有直接形变反馈');
  const rPose = await pose();
  assert.equal(rPose.e, 0);
  assert.equal(rPose.f, 0);
  assert.ok(Math.abs(rPose.b) < 0.0005 && Math.abs(rPose.c) < 0.0005, `减少动态效果时应无旋转：b=${rPose.b} c=${rPose.c}`);
  assert.ok(rPose.a < 1.18, `减少动态效果的形变幅度应更小：scaleX=${rPose.a}`);
  assert.equal(await evaluate(`document.querySelectorAll('#fx-layer .fx-particle, #fx-layer .fx-rise').length`), 0, '减少动态效果时不生成粒子');
  assert.equal(await evaluate(`document.getElementById('reaction').classList.contains('is-pop')`), false);
  await shot('desktop-reduced');
  await mouseUp(rCenter.cx, rCenter.cy);
  await settle();
  note('prefers-reduced-motion', '不呼吸、无粒子、无旋转位移；保留直接按压形变与计数；页面仍可用');

  await evaluate(`document.getElementById('mode-crispy').click()`);
  await pause(260);
  await settle(6000);
  assert.equal((await snapshot()).mode, 'crispy');
  const rcCenter = await rectOf('#stage');
  // 先点出 1 级裂纹：减少动态下裂纹应立即静态完整显示（无生长动画）、无应力环与碎糖粒子。
  await tapStage(rcCenter, 10);
  await pause(45);
  await tapStage(rcCenter, 10);
  await pause(120);
  const rcCrack = await evaluate(`(() => {
    const g = document.querySelector('.crisp-cracks');
    const grow = document.querySelector('.crack-grow');
    return {
      layers: document.querySelectorAll('.crisp-cracks').length,
      animName: grow ? getComputedStyle(grow).animationName : '',
      growTransform: grow ? getComputedStyle(grow).transform : '',
      fxCount: document.querySelectorAll('#fx-layer .stress-ring, #fx-layer .crisp-chip, #fx-layer .crisp-dust, #fx-layer .fx-particle, #fx-layer .fx-rise').length,
    };
  })()`);
  assert.ok(rcCrack.layers >= 1, '减少动态下连点也应正常出裂纹');
  assert.equal(rcCrack.animName, 'none', '减少动态下裂纹无生长动画');
  assert.equal(rcCrack.fxCount, 0, '减少动态下裂纹不生成应力环、糖粒或 burst 粒子');
  await mouseDown(rcCenter.cx, rcCenter.cy);
  assert.ok(await waitForCount(1, 6000), '减少动态效果时仍能按住敲碎糖壳');
  s = await snapshot();
  assert.equal(s.core, true);
  assert.equal(s.shards, 4, '减少动态效果时用 4 片静态糖壳代替飞散动画');
  assert.equal(await sugarCount(), 0, '减少动态效果时不生成糖屑');
  assert.equal(await evaluate(`document.querySelectorAll('#fx-layer .fx-particle, #fx-layer .fx-rise').length`), 0, '减少动态效果不生成粒子');
  await shot('desktop-reduced-crispy');
  await mouseUp(rcCenter.cx, rcCenter.cy);
  await settle(6000);
  await call('Emulation.setEmulatedMedia', { features: [] });
  note('prefers-reduced-motion · 脆皮', '糖壳仍能按到咔嚓、脆响 +1；无粒子、无震屏、糖壳片为静态，无脚本错误');

  /* ---------------- 19. 最终检查 ---------------- */
  assert.deepEqual(errors, [], `页面出现脚本/控制台错误：\n${errors.join('\n')}`);
  const version = await call('Browser.getVersion').catch(() => null);
  const proof = {
    date: new Date().toISOString(),
    url: base,
    siteRoot: process.env.SITE_ROOT ?? '.',
    browser: version ? { product: version.product, revision: version.revision, userAgent: version.userAgent } : { userAgent: await evaluate('navigator.userAgent') },
    viewports: ['1280×960', '768×1024', '390×844', '320×568'],
    savedScreenshots: [
      'desktop-home', 'desktop-squeeze', 'desktop-deep', 'desktop-combo', 'desktop-drag',
      'desktop-mochi', 'desktop-toast', 'desktop-pudding', 'desktop-octopus', 'desktop-full', 'desktop-help',
      'desktop-share-fallback', 'desktop-reduced', 'desktop-crispy-home', 'desktop-crispy-crack1',
      'desktop-crispy-crack3', 'desktop-crispy-broken', 'desktop-crispy-core', 'desktop-crispy-recoat', 'desktop-crispy-hold', 'desktop-crispy-hold-broken', 'desktop-crispy-keyboard', 'desktop-crispy-reload',
      'desktop-share-card-zero', 'desktop-share-card', 'desktop-crispy-haptic',
      'desktop-reduced-crispy', 'mobile-390-home', 'mobile-390-squeeze', 'mobile-390-two-finger',
      'mobile-390-dashboard', 'mobile-390-mochi', 'mobile-390-crispy', 'mobile-390-crispy-twofinger', 'mobile-390-share-card', 'mobile-320-home', 'tablet-768-home',
      'desktop-crispy-r2-crack3-detail', 'desktop-crispy-r2-remnants-dent',
    ],
    checks: notes,
    errors,
    result: 'passed',
  };
  await writeFile(join(output, 'browser-proof.json'), JSON.stringify(proof, null, 2) + '\n');
  console.log(`\n全部通过：${notes.length} 组真实浏览器检查；0 个脚本/控制台错误。截图与 browser-proof.json 已保存到 ${output}`);
} catch (error) {
  failed = true;
  console.error('\nFAILED:', error?.stack ?? error);
  console.error('已收集的页面错误：', JSON.stringify(errors));
  try { await shot('failure-state'); } catch { /* noop */ }
  try { console.error('当时状态：', JSON.stringify(await snapshot()).slice(0, 1600)); } catch { /* noop */ }
  try { console.log('\n已通过的检查：', notes.map((n) => n.name).join(' | ')); } catch { /* noop */ }
} finally {
  if (!closed) {
    closed = true;
    try { ws?.close(); } catch { /* noop */ }
    chromeProcess.kill('SIGKILL');
    server.close();
    await pause(200);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
}
if (failed) process.exit(1);
