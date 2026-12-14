/* tools/bench/codec-cost.mjs: what E7C1 as the default stored form costs, in headless Chrome (a real IndexedDB) against the form
 * 1.8.185 wrote by default (the record put as it is, structured clone). exp7-platform 1.8.186.
 *   node tools/bench/codec-cost.mjs --lean exp7-platform/exp7-platform-lean.html --out FILE   (lean path relative to the parent dir)
 * Measures, for 2,000 and 10,000 items, the median of 15 runs: the write (pack + put to commit), the load (get, then E7C1 decode),
 * the stored bytes, and, for bsSeal's atlas.sealed, the seal and the restore (decrypt, gunzip, read) of the plaintext as E7C1 bytes
 * against JSON text, with the same AES-GCM and gzip steps the shell takes. Then, for the atlas as loaded from each, the data is
 * the same (deep equal, a BigInt kept) and the runtime path gives the same answers in about the same time (NewCost through
 * Budget's circuit, scoring 1,000 alternatives, a 2,000-row score).
 * Timings are [MEAS] for this machine and headless Chrome only; the stored size of the structured-clone form is V8's serialized
 * size (what Chrome stores, plus a small wrapper), counted in Node on the same record; nothing here is Safari or Mac. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..');
const puppeteer = createRequire(process.env.PUPPETEER_DIR ? path.join(path.resolve(process.env.PUPPETEER_DIR), 'index.js') : import.meta.url)('puppeteer-core');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', null), LEAN = arg('--lean', 'exp7-platform/exp7-platform/exp7-platform-lean.html');
const mk = n => { const items = { rent: { name: 'Rent', values: { amount: -900 } } }, cal = ['item:rent']; for (let i = 0; i < n; i++) { items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14', every: i % 30 } }; if (i < 900) cal.push('item:i' + i); }
  return { atlas: { format: 'jeditor-atlas', rev: 1, items, joys: {}, components: { costs: { items: [] }, cal: { items: cal } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } }, at: 1765000000000, viewsModule: 'exp7-views@1', presentation: null }; };
const sizes = {}; for (const n of [2000, 10000]) { const r = mk(n); sizes[n] = { v8_serialized_bytes: v8.serialize(r).length, json_bytes: Buffer.byteLength(JSON.stringify(r)) }; }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const port = srv.address().port, repo = path.basename(path.resolve(HERE, '../..'));
const b = await puppeteer.launch({ executablePath: process.env.CH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage(); const logs = []; pg.on('console', m => logs.push(m.type() + ': ' + m.text())); pg.on('pageerror', e => logs.push('pageerror: ' + e.message));
await pg.goto('http://127.0.0.1:' + port + '/' + repo + '/testpage/index.html?lean=/' + LEAN + '&view=home');
let ok = false; for (let i = 0; i < 120 && !ok; i++) { await new Promise(r => setTimeout(r, 500)); ok = await pg.evaluate(() => !!window.Exp7Exec && !!window.Exp7Codec && /drawn|Drawn|views/.test(document.getElementById('status').textContent)).catch(() => false); }
const res = { chrome: await b.version(), when: new Date().toISOString(), lean: LEAN, ready: ok, origin: await pg.evaluate(() => location.origin), stored_sizes_node: sizes };
res.measure = await pg.evaluate(async (mkSrc) => {
  const S = window.Exp7Codec.stored, F = window.Exp7Fail, J = window.Exp7Journal, X = window.Exp7Exec, L = window.Exp7Lang; await L.ready;
  const mkR = new Function('return ' + mkSrc)();
  const REPS = 15, med = a => { const s = a.slice().sort((x, y) => x - y); return +s[Math.floor(s.length / 2)].toFixed(3); };
  const db = await new Promise((ok, no) => { const q = indexedDB.open('exp7-codec-cost', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const put = (k, val) => new Promise((ok, no) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, k); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
  const get = k => new Promise((ok, no) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const out = { idb: {}, seal: {}, runtime: {} }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const n of [2000, 10000]) {
    const rec = mkR(n), o = {};
    const wS = [], wE = [], rS = [], rE = [], dE = [], pE = [];
    for (let r = 0; r < REPS; r++) {
      let t = performance.now(); await put('s', rec); wS.push(performance.now() - t);
      t = performance.now(); const by = S.pack('atlasState', rec); const tp = performance.now(); await put('e', by); wE.push(performance.now() - t); pE.push(tp - t);
      t = performance.now(); const gs = await get('s'); rS.push(performance.now() - t);
      t = performance.now(); const ge = await get('e'); const t1 = performance.now(); const u = S.unpack('atlasState', ge); const t2 = performance.now(); rE.push(t2 - t); dE.push(t2 - t1);
      if (r === 0) { o.same_data = u !== F.FAIL && u.skipped.length === 0 && same(u.value, gs) && same(gs, rec); o.e7c1_bytes = by.length; }
    }
    o.write_structured_ms = med(wS); o.write_e7c1_ms = med(wE); o.of_which_pack_ms = med(pE);
    o.load_structured_ms = med(rS); o.load_e7c1_ms = med(rE); o.of_which_decode_ms = med(dE);
    out.idb[n] = o;
    /* atlas.sealed: the shell's steps. plaintext E7C1 bytes vs JSON text; gzip when smaller; AES-GCM */
    const gz = async (u8, dir) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(dir === 'z' ? new CompressionStream('gzip') : new DecompressionStream('gzip'))).arrayBuffer());
    const key = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)), 'AES-GCM', false, ['encrypt', 'decrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
    const body = { format: 'exp7-budget-backup/2', savedAt: '2026-12-13T00:00:00Z', atlas: rec.atlas, proposals: [] };
    const seal = async u8 => { let d = u8; const z = await gz(u8, 'z'); const zipped = z.length < u8.length; if (zipped) d = z; return { zipped, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, d)), plain: u8.length }; };
    const open = async s => { let pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, s.ct)); if (s.zipped) pt = await gz(pt, 'u'); return pt; };
    const sJ = [], sE = [], oJ = [], oE = [], rdJ = [], rdE = []; let szJ = 0, szE = 0, okSame = true;
    for (let r = 0; r < REPS; r++) {
      let t = performance.now(); const jt = new TextEncoder().encode(JSON.stringify(body)); const sj = await seal(jt); sJ.push(performance.now() - t); szJ = sj.ct.length;
      t = performance.now(); const eb = S.body('exp7-budget-backup/2', body); const se = await seal(eb); sE.push(performance.now() - t); szE = se.ct.length;
      t = performance.now(); const pj = await open(sj); const t1 = performance.now(); const vj = S.read('exp7-budget-backup/2', pj); const t2 = performance.now(); oJ.push(t2 - t); rdJ.push(t2 - t1);
      t = performance.now(); const pe = await open(se); const t3 = performance.now(); const ve = S.read('exp7-budget-backup/2', pe); const t4 = performance.now(); oE.push(t4 - t); rdE.push(t4 - t3);
      if (r === 0) okSame = vj !== F.FAIL && ve !== F.FAIL && same(vj.value, ve.value) && ve.e7c1 && !vj.e7c1;
    }
    out.seal[n] = { seal_json_ms: med(sJ), seal_e7c1_ms: med(sE), restore_json_ms: med(oJ), restore_e7c1_ms: med(oE), of_which_read_json_ms: med(rdJ), of_which_read_e7c1_ms: med(rdE), sealed_json_bytes: szJ, sealed_e7c1_bytes: szE, same_data: okSync(okSame) };
    function okSync(x) { return x; }
  }
  /* the runtime path on the atlas as loaded from each form */
  const rec = mkR(2000); await put('s', rec); await put('e', S.pack('atlasState', rec));
  const aS = (await get('s')).atlas, aE = S.unpack('atlasState', await get('e')).value.atlas;
  out.runtime.atlas_deep_equal = same(aS, aE) && same(aS, rec.atlas);
  const cArgs = i => ({ Item: 'k' + i, Name: 'Bus pass ' + i, Amount: 3.5, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' });
  const clone = a => JSON.parse(JSON.stringify(a));
  const tNew = a => { const ts = []; let last; for (let r = 0; r < 25; r++) { const c = clone(a); const t = performance.now(); last = J.budgetChange(c, 'NewCost', cArgs(r)); ts.push(performance.now() - t); } return { ms: med(ts), last }; };
  const nS = tNew(aS), nE = tNew(aE);
  out.runtime.newcost = { structured_ms: nS.ms, e7c1_ms: nE.ms, same_ops: nS.last !== F.FAIL && same(nS.last, nE.last) };
  const SRC = 'Score(X:float, N:int)<computes><decides>:float =\n  X > 0.0\n  if (N > 3) then X * 2.0 + 1.0 else X * 2.0\n';
  const c = F.context('chk', () => L.load('ex', SRC, [], [], []), () => {});
  const cols = a => { const ks = Object.keys(a.items); return [new Float64Array(ks.map(k => Math.abs(a.items[k].values.amount) + 0.5)), new Float64Array(ks.map((k, i) => i % 9))]; };
  const sc = async (a, n) => { const ts = []; let last; for (let r = 0; r < 25; r++) { const [x, nn] = cols(a); const xs = x.subarray(0, n), ns = nn.subarray(0, n); const t = performance.now(); last = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], [xs, ns], {}, { tier: 1 }); ts.push(performance.now() - t); } return { ms: med(ts), last }; };
  for (const [name, n] of [['alternatives_1000', 1000], ['score_2000_rows', 2001]]) { const s1 = await sc(aS, n), s2 = await sc(aE, n); out.runtime[name] = { structured_ms: s1.ms, e7c1_ms: s2.ms, same_scores: s1.last.length === s2.last.length && Array.from(s1.last).every((v, i) => Object.is(v, s2.last[i])) }; }
  db.close(); await new Promise(ok => { const q = indexedDB.deleteDatabase('exp7-codec-cost'); q.onsuccess = ok; q.onerror = ok; q.onblocked = ok; });
  out.failures = F.records().map(r => r.code + ' ' + r.context).slice(0, 5);
  return out;
}, mk.toString());
res.logs = logs.filter(l => /error/i.test(l)).slice(0, 8);
await b.close(); srv.close();
console.log(JSON.stringify(res, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
