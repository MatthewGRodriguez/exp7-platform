// Loopback-only static server for the composer bundle (~/Downloads/exp7-composer): serves this folder on 127.0.0.1 and saves a
// proof run POSTed by composer.html?proof=1 as proof-<browser>-<time>.json next to it. usage: node serve.mjs [port=8796]
import { createServer } from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { join, normalize, extname } from 'node:path';
const ROOT = new URL('.', import.meta.url).pathname, PORT = +(process.argv[2] || 8796);
const TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png' };
createServer(async (q, s) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (q.method === 'POST' && u === '/proof-result') { let b = ''; for await (const c of q) b += c; const j = JSON.parse(b);
    const name = (j.format === 'exp7-jrender-gpu/1' ? 'gpu-' : 'proof-') + (/Version\/[\d.]+.*Safari/.test(j.ua) && !/Chrome/.test(j.ua) ? 'safari' : 'browser') + '-' + j.at.replace(/[:.]/g, '-') + '.json';
    await writeFile(join(ROOT, name), JSON.stringify(j, null, 1)); console.log('saved', name, j.format, j.passed, 'passed', j.failed, 'failed'); s.writeHead(200); s.end('ok'); return; }
  const f = normalize(join(ROOT, u.endsWith('/') ? u + 'index.html' : u)); if (!f.startsWith(ROOT)) { s.writeHead(403); s.end(); return; }
  try { const d = await readFile(f); s.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); s.end(d); } catch { s.writeHead(404); s.end('not found'); }
}).listen(PORT, '127.0.0.1', () => console.log('composer on http://127.0.0.1:' + PORT + '/composer/composer.html'));
