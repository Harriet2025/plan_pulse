// A tiny static server with the app's "every path is index.html" fallback.  node scripts/shots/serve.mjs <folder> [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(process.argv[2] || 'dist');
const PORT = Number(process.argv[3] || 4210);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2' };
createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  for (const f of [p === '/' ? '/index.html' : p, '/index.html']) {
    try {
      const b = await readFile(join(ROOT, f));
      res.writeHead(200, { 'content-type': T[extname(f)] || 'text/html', 'cache-control': 'no-store' });
      return res.end(b);
    } catch { /* try the fallback */ }
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log(`ready ${PORT}`));
