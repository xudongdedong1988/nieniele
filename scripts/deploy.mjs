/** 一条命令：构建 → 部署到 Cloudflare Workers 静态资源 → 等线上首页与 dist 一致。
 *  之后还应运行 npm run test:deployment 与 npm run test:anonymous 做外部验证。 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localManifest, SITE } from '../tests/deployed.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const sha = (data) => createHash('sha256').update(data).digest('hex');
const run = (command, args) => spawnSync(command, args, { cwd: root, stdio: 'inherit' });

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const build = run(process.execPath, ['scripts/build.mjs']);
  if (build.status !== 0) process.exit(build.status ?? 1);
  const hasWrangler = spawnSync('wrangler', ['--version'], { stdio: 'ignore' }).status === 0;
  const deploy = hasWrangler
    ? run('wrangler', ['deploy'])
    : run('npx', ['--yes', 'wrangler', 'deploy']);
  if (deploy.status !== 0) process.exit(deploy.status ?? 1);

  const local = await localManifest(root);
  let matched = false;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(SITE, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      const body = Buffer.from(await res.arrayBuffer());
      if (res.status === 200 && sha(body) === local['index.html']) {
        matched = true;
        break;
      }
    } catch { /* 等 CDN 生效 */ }
    await new Promise((done) => setTimeout(done, 1000));
  }
  if (!matched) throw new Error('部署后 30 秒内，线上首页仍与本地 dist 不一致。');
  const repository = (await readFile(resolve(root, '.release', 'repository.txt'), 'utf8').catch(() => '')).trim();
  console.log(`\n已部署 ${SITE}；线上首页与 dist/index.html 的 SHA-256 一致。${repository ? `源码：${repository}` : ''}`);
  console.log('下一步：npm run test:deployment && npm run test:anonymous');
}
