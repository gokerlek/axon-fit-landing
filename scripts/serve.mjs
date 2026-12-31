// Yerelde bakmak için: her sayfa açılışında yeniden derler.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const build = fileURLToPath(new URL('./build.mjs', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

createServer(async (request, response) => {
  try {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    if (path === '/') execFileSync(process.execPath, [build]);
    const file = join(dist, path === '/' ? (/text\/markdown/.test(request.headers.accept) ? 'index.md' : 'index.html') : path === '/p' || path === '/convex' || path === '/ask' ? `${path}/index.html` : path), { size } = await stat(file);
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
    const start = range ? Number(range[1]) : 0, end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    response.writeHead(range ? 206 : 200, { 'content-type': types[extname(file)] ?? 'text/plain', 'content-length': end - start + 1, 'accept-ranges': 'bytes', 'cache-control': 'no-store', ...(range ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) });
    createReadStream(file, { start, end }).pipe(response);
  } catch { response.writeHead(404).end(); }
}).listen(4173, '127.0.0.1');
