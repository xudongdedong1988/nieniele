import { fileURLToPath } from 'node:url';
import { startServer } from '../tests/support.mjs';

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const server = await startServer(Number(process.env.PORT) || 4173);
  console.log(`捏捏乐 · 软乎乎解压屋\nhttp://127.0.0.1:${server.address().port}`);
}
