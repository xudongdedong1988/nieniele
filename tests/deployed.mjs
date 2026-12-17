/** 检查线上文件与本地 dist 逐字节一致，并保存部署证据。运行：npm run test:deployment */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://nieniele.xudongdedong.workers.dev/';
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const sha = (data) => createHash('sha256').update(data).digest('hex');

async function scan(rootDir, folder = '') {
  const files = {};
  for (const entry of await readdir(resolve(rootDir, 'dist', folder), { withFileTypes: true })) {
    const rel = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(files, await scan(rootDir, rel));
    else files[rel] = sha(await readFile(resolve(rootDir, 'dist', rel)));
  }
  return files;
}

export function localManifest(projectRoot = root) {
  return scan(projectRoot);
}

async function fetchOk(url, attempts = 4) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
      return res;
    } catch (error) {
      last = error;
      await new Promise((done) => setTimeout(done, 800 * (i + 1)));
    }
  }
  throw last;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const local = await localManifest(root);
  const files = {};
  for (const [rel, expected] of Object.entries(local)) {
    const res = await fetchOk(new URL(rel, SITE));
    assert.equal(res.status, 200, `${rel} 线上应返回 200，实际 ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    const actual = sha(body);
    assert.equal(actual, expected, `${rel} 的线上 SHA-256 与本地 dist 不一致`);
    assert.equal(body.length, (await readFile(resolve(root, 'dist', rel))).length, `${rel} 字节长度不一致`);
    files[rel] = {
      status: res.status,
      bytes: body.length,
      sha256: actual,
      contentType: res.headers.get('content-type'),
    };
    console.log(`PASS 线上 ${rel} · ${res.status} · ${body.length} bytes · sha256 ${actual.slice(0, 12)}…`);
  }

  // 根地址与 index.html 必须一致；不存在路径必须 404。
  const home = await fetchOk(SITE);
  const homeBody = Buffer.from(await home.arrayBuffer());
  assert.equal(sha(homeBody), local['index.html'], '根地址内容应与 dist/index.html 相同');
  assert.equal(home.status, 200);
  const missing = await fetchOk(new URL(`no-such-page-${Date.now()}/`, SITE));
  assert.equal(missing.status, 404, '不存在的路径应返回 404');
  const builtHtml = await (await readFile(resolve(root, 'dist', 'index.html'))).toString('utf8');
  assert.ok(builtHtml.includes(`rel="canonical" href="${SITE}"`), '构建后的 canonical 应指向线上地址');
  assert.equal(builtHtml.includes('__SOURCE_REPOSITORY__'), false, '构建后不能残留仓库占位符');
  const sourceHref = builtHtml.match(/id="source-link" href="([^"]+)"/)?.[1] ?? '';
  assert.match(sourceHref, /^https:\/\/github\.com\/xudongdedong1988\/nieniele$/, '页脚源码链接应指向 nieniele 仓库');

  const repository = (await readFile(resolve(root, '.release', 'repository.txt'), 'utf8').catch(() => '')).trim();
  const evidence = {
    date: new Date().toISOString(),
    url: SITE,
    repository,
    verified: true,
    files,
    root: { status: home.status, bytes: homeBody.length, sha256: sha(homeBody) },
    missingPathStatus: missing.status,
  };
  await mkdir(resolve(root, 'docs', 'evidence'), { recursive: true });
  await writeFile(resolve(root, 'docs', 'evidence', 'deployment.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(`\n线上逐文件校验通过：${Object.keys(local).length} 个文件全部 200 且与 dist 的 SHA-256 一致；不存在路径 404。`);
  console.log(`证据：${resolve(root, 'docs', 'evidence', 'deployment.json')}`);
}
