// Development server. Serves site/ and maps vendor/ to node_modules, gzipping as a real host would.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { asText, root, vendored } from './paths.mjs';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.rl': 'application/octet-stream' };
const cache = new Map();

export function serve(port = 0, { gzip = true, isolate = false } = {}) {
  const vendor = new Map(vendored());
  const site = path.join(root, 'site');
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
    if (p.endsWith('/')) p += 'index.html';
    let file = vendor.get(p) ?? path.join(site, p);
    if (!vendor.has(p) && !path.resolve(file).startsWith(site + path.sep)) file = '';
    if (p.endsWith('.rl.txt') && path.resolve(file).startsWith(site + path.sep) && fs.existsSync(file.slice(0, -4))) { res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(asText(file.slice(0, -4))); return; }
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    const ext = path.extname(file);
    const head = { 'content-type': MIME[ext] ?? 'application/octet-stream', 'cache-control': vendor.has(p) ? 'max-age=86400' : 'no-store', ...(isolate && { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }) }; // isolation gives scripts a finer clock
    if (gzip && /gzip/.test(req.headers['accept-encoding'] ?? '') && ext !== '.woff2') {
      const key = `${file}:${fs.statSync(file).mtimeMs}`;
      if (!cache.has(key)) cache.set(key, zlib.gzipSync(fs.readFileSync(file), { level: 6 }));
      res.writeHead(200, { ...head, 'content-encoding': 'gzip' }).end(cache.get(key));
    } else { res.writeHead(200, head); fs.createReadStream(file).pipe(res); }
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 5173);
  await serve(port);
  console.log(`Relate arcade on http://localhost:${port}`);
  for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`On your phone (same network): http://${a.address}:${port}`);
}
