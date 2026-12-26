/** 生成干净的 dist/：补齐 SEO 元信息与仓库链接，只复制运行需要的文件。 */
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
export const SITE = 'https://nieniele.xudongdedong.workers.dev/';

const runtimeAssets = [
  'styles.css',
  'manifest.webmanifest',
  'LICENSE',
  'src/app.js',
  'src/core.js',
  'src/crispy-rules.js',
  'src/crispy-fx.js',
  'src/crispy.js',
  'src/squish-physics.js',
  'src/sound.js',
  'src/squishies.js',
  'src/storage.js',
  'src/haptics.js',
  'src/share-card.js',
  'public/favicon.svg',
  'public/og.png',
];

function seoBlock() {
  return [
    `<link rel="canonical" href="${SITE}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:locale" content="zh_CN">',
    '<meta property="og:site_name" content="捏捏乐">',
    '<meta property="og:title" content="捏捏乐 · 软乎乎解压屋">',
    '<meta property="og:description" content="捏一下，烦恼软掉。五只 Q 弹捏捏，打开就能捏。">',
    `<meta property="og:url" content="${SITE}">`,
    `<meta property="og:image" content="${SITE}og.png">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="捏捏乐的桃气包与「捏一下，烦恼软掉」标题">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="application-name" content="捏捏乐">',
  ].join('\n  ');
}

export async function build({ quiet = false } = {}) {
  const html = await readFile(resolve(root, 'index.html'), 'utf8');
  if (!html.includes('<!-- seo -->')) throw new Error('index.html 缺少 seo 占位符。');
  if (!html.includes('href="__SOURCE_REPOSITORY__"')) throw new Error('index.html 缺少源码仓库占位符。');

  const repository = (await readFile(resolve(root, '.release', 'repository.txt'), 'utf8').catch(() => '')).trim();
  const validRepo = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository);
  if (!validRepo) {
    if (!quiet) console.warn('提示：还没有 .release/repository.txt，页脚的源码链接暂时指向 GitHub 首页。');
  }

  let prod = html.replace('<!-- seo -->', seoBlock());
  prod = prod.replace('href="__SOURCE_REPOSITORY__"', validRepo ? `href="${repository}"` : 'href="https://github.com/"');

  await rm(resolve(root, 'dist'), { recursive: true, force: true });
  await mkdir(resolve(root, 'dist'), { recursive: true });

  for (const rel of ['index.html', ...runtimeAssets]) {
    const source = resolve(root, rel);
    if (rel === 'public/og.png') {
      const info = await stat(source).catch(() => null);
      if (!info || info.size < 10000) throw new Error('public/og.png 还没生成（请先运行截图/封面脚本）。');
    }
    const target = resolve(root, 'dist', rel);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, rel === 'index.html' ? prod : await readFile(source));
  }

  const built = await readFile(resolve(root, 'dist', 'index.html'), 'utf8');
  if (built.includes('__SOURCE_REPOSITORY__') || built.includes('<!-- seo -->')) throw new Error('构建后仍有占位符未替换。');
  if (!built.includes(`rel="canonical" href="${SITE}"`)) throw new Error('构建后 canonical 不正确。');
  if (validRepo && !built.includes(`id="source-link" href="${repository}"`)) throw new Error('构建后源码链接未写入。');

  // 防回归：dist 里任何一个 JS 模块的相对 import 都必须能在 dist 里找到对应文件。
  // （v1.1 曾漏掉 src/crispy.js 与 src/crispy-rules.js，部署后线上会直接白屏。）
  for (const rel of runtimeAssets.filter((r) => r.endsWith('.js'))) {
    const source = await readFile(resolve(root, 'dist', rel), 'utf8');
    for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]/g)) {
      const target = resolve(root, 'dist', rel, '..', match[1]);
      const info = await stat(target).catch(() => null);
      if (!info?.isFile()) throw new Error(`dist 缺少模块：${rel} 引用了 ${match[1]}，但它没有被复制进 dist。`);
    }
  }
  if (!quiet) console.log(`dist/ 已生成：index.html + ${runtimeAssets.length} 个资源${validRepo ? '，源码链接已指向 ' + repository : ''}`);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await build();
