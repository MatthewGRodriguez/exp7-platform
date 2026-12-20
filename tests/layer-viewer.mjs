/* Layer viewer (exp7-platform 1.8.184, phase 4 of the runtime upgrade: the public viewer under GitHub's rate limit).
 * Runs launcher/exp7-viewer.html (from the exp7-platform checkout beside the lean under test) in a vm with a stand-in fetch
 * (GitHub's API, raw.githubusercontent.com), a stand-in IndexedDB kept across opens, and a stand-in document. [MOCK]: no
 * network, no browser; what WebKit and Shortcuts do is [USER-HW].
 * - a first open looks up the platform's tip and the content's tip (2 API calls), checks the bytes and opens the platform,
 *   handing it the content's tip (window.__exp7Viewer.sha);
 * - an open within 3 minutes reuses the platform's tip (1 API call: the content's);
 * - a 403 or 429 after that: the last tips seen are used (raw files are not rate limited, bytes still SHA-256 checked) and it opens;
 *   until GitHub's reset time no API call is made at all;
 * - a 429 with nothing cached says the limit was reached and opens nothing; with a verified platform cached but raw files
 *   unreachable too, the cached platform opens;
 * - without IndexedDB (null-origin WebKit) an open still works, and a 429 says so;
 * - the platform (1.8.184) uses the tip the viewer hands it and makes no lookup of its own; its own lookup says rate limit on 403/429. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { Checks } from './lib/check.mjs';
import { leanPath } from './lib/lean.mjs';
import { layerViewerZoom } from './layer-viewer-zoom.mjs';

const PLAT = '<!doctype html><html><head><title>platform</title></head><body>platform v1.8.184</body></html>';
const SHA = s => crypto.createHash('sha256').update(s).digest('hex');
const TIP_P = 'a'.repeat(40), TIP_C = 'c'.repeat(40);
function fakeIdb(store, opt) {
  if (opt.none) return undefined;
  return { open() { if (opt.refuse) { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; }
    const q = {}; setTimeout(() => { q.result = { transaction() { const t = {}; let pending = 0;
      const done = () => { if (--pending === 0) setTimeout(() => t.oncomplete && t.oncomplete(), 0); };
      t.objectStore = () => ({ get(k) { const r = {}; pending++; setTimeout(() => { r.result = store.has(k) ? structuredClone(store.get(k)) : undefined; r.onsuccess && r.onsuccess(); done(); }, 0); return r; },
        put(v, k) { const r = {}; pending++; setTimeout(() => { store.set(k, structuredClone(v)); r.onsuccess && r.onsuccess(); done(); }, 0); return r; } });
      return t; }, close() {} }; q.onsuccess && q.onsuccess(); }, 0); return q; } };
}
/* open(env) -> what the page did: { written, status, api, raw } */
async function open(src, env) {
  const calls = { api: 0, raw: 0 }, out = { written: '', status: '', calls };
  const el = id => ({ id, className: '', textContent: '', append(b) { out.button = b; } }), els = { st: el('st'), off: el('off'), gate: el('gate') };
  const fetch = async url => {
    if (url.startsWith('https://api.github.com/')) { calls.api++; (calls.urls = calls.urls || []).push(url); const st = env.api(url);
      return { ok: st === 200, status: st, headers: { get: k => (k === 'x-ratelimit-reset' && st !== 200 ? String(Math.floor((env.now + 3600000) / 1000)) : null) }, text: async () => JSON.stringify({ sha: /exp7-platform/.test(url) ? TIP_P : TIP_C }) }; }
    if (url.startsWith('https://raw.githubusercontent.com/')) { calls.raw++; if (env.rawDown) throw new TypeError('Failed to fetch');
      const body = /release\.json$/.test(url) ? JSON.stringify({ format: 'exp7-platform-release/1', version: '1.8.184', sha256: SHA(PLAT), file: 'exp7-platform/exp7-platform-lean.html', minLauncherMajor: 1 }) : PLAT;
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => body }; }
    throw new Error('unexpected fetch ' + url);
  };
  const RealDate = Date; class D extends RealDate { constructor(...a) { if (a.length) super(...a); else super(env.now); } static now() { return env.now; } }
  const document = { getElementById: id => els[id] || null, createElement: () => ({ textContent: '' }), open() { out.written = ''; }, write(t) { out.written += t; }, close() {} };
  const ctx = { document, fetch, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, TextEncoder, crypto: globalThis.crypto, indexedDB: fakeIdb(env.store, env.idb || {}), Date: D, JSON, Math, Object, Array, String, Number, Promise, Uint8Array, Uint32Array, DataView, Error, console };
  ctx.window = ctx; ctx.addEventListener = () => {}; vm.createContext(ctx); ctx.window.addEventListener = () => {};
  vm.runInContext(src, ctx);
  for (let i = 0; i < 200 && !out.written && !els.st.className; i++) await new Promise(r => setTimeout(r, 5));
  await new Promise(r => setTimeout(r, 30));
  out.status = els.st.textContent; out.bad = els.st.className === 'bad';
  const m = /window\.__exp7Viewer=Object\.freeze\((\{.*?\})\);/.exec(out.written); out.cfg = m ? JSON.parse(m[1].replace(/\\u003c/g, '<')) : null;
  return out;
}

export async function layerViewer() {
  const C = Checks('viewer'), lean = leanPath(), file = path.resolve(path.dirname(lean), '../launcher/exp7-viewer.html');
  const html = fs.readFileSync(file, 'utf8'), src = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('<\/script>'));
  C.ok('the viewer is pure ASCII and says launcher 1.8.184', /^[\x00-\x7f]*$/.test(html) && /launcher 1\.8\.184/.test(html));
  const store = new Map(), ok = () => 200, T0 = Date.UTC(2026, 11, 13, 15, 0, 0);
  let env = { store, now: T0, api: ok };
  let o = await open(src, env);
  C.ok('first open: 2 API calls (the platform\'s tip, the content\'s), the checked platform opens with the content\'s tip handed over', o.calls.api === 2 && /platform v1\.8\.184/.test(o.written) && o.cfg && o.cfg.sha === TIP_C, JSON.stringify({ calls: o.calls, status: o.status, cfg: o.cfg }));
  env = { store, now: T0 + 60000, api: ok }; o = await open(src, env);
  C.ok('an open a minute later reuses the platform\'s tip: 1 API call (the content\'s)', o.calls.api === 1 && /platform v1\.8\.184/.test(o.written), JSON.stringify(o.calls));
  env = { store, now: T0 + 400000, api: () => 429 }; o = await open(src, env);
  C.ok('after 3 minutes a 429: the last tips seen are used, the platform (SHA-256 checked) still opens', /platform v1\.8\.184/.test(o.written) && o.cfg && o.cfg.sha === TIP_C && o.calls.api === 1, JSON.stringify({ calls: o.calls, status: o.status }));
  env = { store, now: T0 + 500000, api: () => { throw new Error('no API call while limited'); } }; o = await open(src, env);
  C.ok('until GitHub\'s reset time no API call is made at all, and it opens', o.calls.api === 0 && /platform v1\.8\.184/.test(o.written), JSON.stringify(o.calls));
  env = { store, now: T0 + 600000, api: () => 403, rawDown: true }; o = await open(src, env);
  C.ok('limited and raw files unreachable: the last verified platform in the cache opens', /platform v1\.8\.184/.test(o.written) && o.calls.api === 0, JSON.stringify({ calls: o.calls, status: o.status }));
  /* 1.8.199: the platform is a fork of Unreal Engine whose default branch is ue6-main, with no main (GitHub answers 422 for a
   * branch that is not there); the atlas repo's own ref stays main */
  env = { store: new Map(), now: T0, api: u => /exp7-platform\/commits\/main$/.test(u) ? 422 : 200 }; o = await open(src, env);
  const pu = (o.calls.urls || []).filter(u => /exp7-platform\//.test(u)), cu = (o.calls.urls || []).filter(u => /exp7-app-data\//.test(u));
  C.ok('1.8.199: the viewer looks up the platform\'s tip on ue6-main (a GitHub with no main), opens the checked platform, and the content\'s tip is still the atlas repo\'s main',
    /platform v1\.8\.184/.test(o.written) && pu.length === 1 && /\/repos\/MatthewGRodriguez\/exp7-platform\/commits\/ue6-main$/.test(pu[0]) && cu.length === 1 && /\/commits\/main$/.test(cu[0]) && o.cfg && o.cfg.ref === 'main' && o.cfg.sha === TIP_C,
    JSON.stringify({ urls: o.calls.urls, status: o.status }));
  C.ok('...its PLATFORM.ref is ue6-main and CONTENT.ref || "main" is kept for the atlas repo', /const PLATFORM=Object\.freeze\(\{owner:"MatthewGRodriguez",repo:"exp7-platform",ref:"ue6-main",manifest:"exp7-platform\/release\.json"\}\);/.test(src)
    && /tipSha\(CONTENT\.owner,CONTENT\.repo,CONTENT\.ref\|\|"main",0\)/.test(src) && /ref:CONTENT\.ref\|\|"main"/.test(src));
  env = { store: new Map(), now: T0, api: () => 429 }; o = await open(src, env);
  C.ok('a 429 with nothing cached says the limit was reached and opens nothing', o.bad && /rate limit/.test(o.status) && !o.written, o.status);
  env = { store: new Map(), now: T0, api: ok, idb: { refuse: true } }; o = await open(src, env);
  C.ok('without IndexedDB (SecurityError, null-origin WebKit) an open still works', /platform v1\.8\.184/.test(o.written) && o.calls.api === 2, JSON.stringify({ calls: o.calls, status: o.status }));
  env = { store: new Map(), now: T0, api: () => 429, idb: { none: true } }; o = await open(src, env);
  C.ok('without IndexedDB a 429 says the limit was reached', o.bad && /rate limit/.test(o.status), o.status);
  const lt = fs.readFileSync(lean, 'utf8');
  C.ok('the platform keeps the tip the viewer hands it (VIEWER.sha, 40 hex) and its own lookup is skipped when there is one', /const sha=typeof m\.sha==="string"&&\/\^\[0-9a-f\]\{40\}\$\/\.test\(m\.sha\)\?m\.sha:null;/.test(lt) && /return Object\.freeze\(\{owner:m\.owner,repo:m\.repo,kind:m\.kind,id:id,ref:ref,path:path,sha:sha,zoom:zoom\}\)/.test(lt) && /async function viewerLoad\(V\)\{const tip=V\.sha\?\{sha:V\.sha\}:await viewerTip\(V\);/.test(lt));
  C.ok('the platform\'s own lookup says rate limit on a 403 or 429', /r\.status===403\|\|r\.status===429\?"GitHub rate limit reached - try again in a few minutes\."/.test(lt));
  const Z = await layerViewerZoom(src, open); Z.list && Z.list.forEach(x => C.list.push(x));
  return C;
}
