/** 匿名新访客：全新 Chrome 用户目录、真实的线上地址，触摸捏一次并刷新验证。运行：npm run test:anonymous */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { SITE } from './deployed.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = await mkdtemp(join(tmpdir(), 'nienie-anonymous-'));
const port = 9500 + Math.floor(Math.random() * 250);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const chromeProcess = spawn(chrome, [
  '--headless=new', '--no-first-run', '--disable-background-networking', '--disable-default-apps',
  '--disable-gpu', '--hide-scrollbars', '--mute-audio', `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });

let ws;
let id = 0;
const pending = new Map();
const errors = [];
const checks = [];
function note(name, detail = '') {
  checks.push({ name, detail });
  console.log(`PASS ${name}${detail ? ' — ' + detail : ''}`);
}
async function connect() {
  let targets = [];
  for (let i = 0; i < 70; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch { /* noop */ }
    await pause(150);
  }
  const page = targets.find((t) => t.type === 'page');
  assert.ok(page, '找不到 Chrome 页面');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('浏览器连接超时')), 8000);
    ws.addEventListener('open', () => { clearTimeout(timer); done(); }, { once: true });
    ws.addEventListener('error', (event) => { clearTimeout(timer); fail(event); }, { once: true });
  });
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      if (!p) return;
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
  });
  await call('Page.enable'); await call('Runtime.enable'); await call('Log.enable');
}
function call(method, params = {}) {
  const sequence = ++id;
  return new Promise((resolveCall, reject) => {
    const timer = setTimeout(() => { pending.delete(sequence); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
    pending.set(sequence, {
      resolve: (value) => { clearTimeout(timer); resolveCall(value); },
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
async function navigate() {
  await call('Page.navigate', { url: SITE });
  for (let i = 0; i < 160; i++) {
    try {
      const ready = await evaluate(`document.readyState === 'complete' && !!document.querySelector('#squishy svg') && location.host === ${JSON.stringify(new URL(SITE).host)}`);
      if (ready) break;
    } catch { /* 页面切换中 */ }
    await pause(100);
  }
  await pause(400);
}
const snapshot = () => evaluate(`(() => { const q = (x) => document.getElementById(x); return { count: Number(q('today-count').textContent), total: Number(q('total-count').textContent), character: document.body.dataset.character, sw: document.documentElement.scrollWidth, iw: innerWidth, stored: localStorage.getItem('nieniele.profile.v1'), squads: document.querySelectorAll('.squad-btn').length, source: document.getElementById('source-link').href, canonical: document.querySelector('link[rel=canonical]')?.href || '' }; })()`);

let failed = false;
try {
  await connect();
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await navigate();
  let s = await snapshot();
  assert.equal(await evaluate('document.title'), '捏捏乐 · 软乎乎解压屋');
  assert.equal(s.count, 0, '匿名新访客应看到 0 下');
  assert.equal(s.sw, s.iw, '线上手机宽度不应横向溢出');
  assert.equal(s.squads, 5);
  assert.equal(s.character, 'peach');
  assert.equal(s.source, 'https://github.com/xudongdedong1988/nieniele');
  assert.equal(s.canonical, SITE);
  await evaluate(`(() => { const c = document.querySelector('#squishy'); return !!c && !!c.querySelector('svg.squishy-art'); })()`);
  await writeFile(resolve(root, 'docs', 'screenshots', 'live-mobile-anonymous.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  note('匿名访客打开线上站', '全新用户目录、390×844、无本地数据：标题/0 下/五只角色/无横向溢出/源码链接正确');

  const center = await evaluate(`(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`);
  const point = [{ x: center.x, y: center.y, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point });
  await pause(170);
  s = await snapshot();
  assert.equal(s.count, 1, '触摸一下应立即 +1');
  assert.equal(await evaluate(`document.getElementById('stage').classList.contains('is-pressing')`), true);
  await pause(700);
  s = await snapshot();
  assert.equal(s.count, 2, '按住约 0.87 秒应触发深捏');
  await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pause(1800);
  s = await snapshot();
  assert.equal(s.count, 2);
  assert.equal(await evaluate(`document.getElementById('stage').classList.contains('is-pressing')`), false);
  await writeFile(resolve(root, 'docs', 'screenshots', 'live-mobile-touched.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  note('线上真实触摸', '新访客触摸按下 +1、0.8 秒深捏 +1，松手后 STOP；没有登录或本地旧数据');

  await navigate();
  s = await snapshot();
  assert.equal(s.count, 2, '刷新后今日计数应保留');
  assert.equal(s.character, 'peach');
  assert.ok(s.stored && JSON.parse(s.stored).daily.count === 2);
  note('刷新后保留', '匿名访客刷新线上页，今日 2 下与角色仍在 localStorage');
  assert.deepEqual(errors, [], `线上页面出现脚本错误：\n${errors.join('\n')}`);

  const version = await call('Browser.getVersion').catch(() => null);
  const evidence = {
    date: new Date().toISOString(), url: SITE, freshProfile: true, viewport: '390×844',
    browser: version?.product ?? 'Chrome', userAgent: await evaluate('navigator.userAgent'),
    checks, errors, result: 'passed',
  };
  await mkdir(resolve(root, 'docs', 'evidence'), { recursive: true });
  await writeFile(resolve(root, 'docs', 'evidence', 'anonymous.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(`\n匿名访客线上验收通过（${checks.length} 项），0 个脚本错误；证据已写入 docs/evidence/anonymous.json。`);
} catch (error) {
  failed = true;
  console.error('FAILED:', error?.stack ?? error);
  console.error('errors:', JSON.stringify(errors));
} finally {
  try { ws?.close(); } catch { /* noop */ }
  chromeProcess.kill('SIGKILL');
  await pause(200);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
if (failed) process.exit(1);
