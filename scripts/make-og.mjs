/** 渲染 1200×630 的分享封面 docs/og-card.html → public/og.png。需要本机 Chrome。 */
import { spawn } from 'node:child_process';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../tests/support.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const chrome = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const server = await startServer(0, root);
const url = `http://127.0.0.1:${server.address().port}/docs/og-card.html`;
const target = resolve(root, 'public', 'og.png');
// Chrome 的命令行截图在中文路径下会静默不写文件：先写 ASCII 临时路径再搬进来。
const tempShot = `/tmp/nienie-og-${Date.now()}.png`;
const profile = await mkdtemp(join(tmpdir(), 'nienie-og-'));
try {
  // 必须异步 spawn：若用 spawnSync，Node 的 HTTP 服务会被阻塞，Chrome 就打不开页面。
  const child = spawn(chrome, [
    '--headless=new', '--no-first-run', '--disable-background-networking', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=1200,630', `--user-data-dir=${profile}`, `--screenshot=${tempShot}`, url,
  ], { stdio: 'inherit' });
  const status = await new Promise((done, fail) => {
    const timer = setTimeout(() => { child.kill('SIGKILL'); fail(new Error('Chrome 截图超时')); }, 40000);
    child.on('error', fail);
    child.on('close', (code) => { clearTimeout(timer); done(code); });
  });
  if (status !== 0) throw new Error(`Chrome 截图失败：${status}`);
  await copyFile(tempShot, target);
  await copyFile(target, resolve(root, 'docs', 'screenshots', 'og-card.png'));
  await rm(tempShot, { force: true });
  console.log(`已生成 ${target}`);
} finally {
  server.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
