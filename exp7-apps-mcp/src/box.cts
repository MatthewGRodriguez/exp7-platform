/* One app's code, run in a process of its own that has nothing: started by run.ts with no environment but the time zone, no files, no other programs (node --permission) and no network
 * (sandbox-exec on a Mac, a network of its own on Linux). In it each box has a context with the page the platform gives an app's code (layout-apart's page()),
 * and the only way out is a line of JSON to run.ts, which takes it as the platform takes what a worker says: as something not trusted.
 *   in:   { page }   once, first       { box, start, scripts }   a box starts       { box, tell }   something for it
 *   out:  { box, said }                { box, failed }          { box, up }   its scripts have run once */
import vm = require('node:vm');

const out = process.stdout.write.bind(process.stdout), boxes = new Map<string, (m: unknown) => void>(); let page = '';
const say = (box: string, k: string, json: string) => { out(JSON.stringify({ box, [k]: '\u0000' }).replace('"\\u0000"', () => json) + '\n'); };

/* what a worker has and a bare context does not, made in the context itself, over one function of this side. A canvas is there and draws nothing */
const WORKER = `(function (host) {
  'use strict';
  /* an error of the other side has that side's constructors on it, so none is let through */
  function H(k, a, b) { var v, ok = false; try { v = host(k, a, b); ok = true; } catch (e) { /* said below */ } if (!ok) throw new Error('that can not be done here'); return v; }
  var G = globalThis, heard = [], timers = Object.create(null), P = JSON.parse, S = JSON.stringify;
  G.self = G; G.console = { log: function () {}, info: function () {}, debug: function () {}, warn: function () {}, error: function () {} };
  G.postMessage = function (m) { if (m && m.ops) return; if (m && typeof m.failed === 'string') H(0, S(m.failed)); else if (m && 'said' in m) H(1, S(m.said === undefined ? null : m.said)); };
  function timer(again) { return function (f, ms) { if (typeof f !== 'function') throw new Error('a timer takes a function'); var a = Array.prototype.slice.call(arguments, 2), id = H(2, +ms || 0, again); timers[id] = { f: f, a: a, again: again }; return id; }; }
  G.setTimeout = timer(false); G.setInterval = timer(true); G.clearTimeout = G.clearInterval = function (id) { if (timers[id]) { delete timers[id]; H(3, +id); } };
  G.queueMicrotask = function (f) { Promise.resolve().then(f); };
  G.performance = { now: function () { return H(4); }, mark: function () {}, measure: function () {} };
  G.crypto = { getRandomValues: function (a) { var b = P(H(5, a.byteLength)), u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (var i = 0; i < u.length; i++) u[i] = b[i]; return a; }, randomUUID: function () { return H(6); } };
  G.TextEncoder = function () {}; G.TextEncoder.prototype.encode = function (s) { return Uint8Array.from(P(H(7, String(s === undefined ? '' : s)))); };
  G.TextDecoder = function () {}; G.TextDecoder.prototype.decode = function (u) { return u ? H(8, S(Array.from(new Uint8Array(u.buffer || u, u.byteOffset || 0, u.byteLength)))) : ''; };
  G.atob = function (s) { return H(9, String(s)); }; G.btoa = function (s) { return H(10, String(s)); };
  G.structuredClone = function (v) { return v === undefined ? undefined : P(S(v)); };
  G.EventTarget = function () {}; G.EventTarget.prototype.addEventListener = function (t, f) { heard.push(f); };
  G.navigator = { userAgent: 'exp7-apps-mcp', language: 'en-US', languages: ['en-US'], onLine: false, maxTouchPoints: 0 }; G.location = { href: 'about:srcdoc', origin: 'null', protocol: 'about:', host: '', pathname: 'srcdoc', search: '', hash: '' };
  function still() { var set = {}; return new Proxy(function () {}, { get: function (t, k) { return k === 'measureText' ? function (s) { return { width: String(s).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }; } : k === 'getImageData' || k === 'createImageData' ? function (a, b, w, h) { w = w || a; h = h || b; return { width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }; } : /^create|^getTransform/.test(String(k)) ? still : k === Symbol.toPrimitive ? function () { return ''; } : k in set ? set[k] : function () {}; }, set: function (t, k, v) { set[k] = v; return true; } }); }
  G.OffscreenCanvas = function (w, h) { this.width = w; this.height = h; }; G.OffscreenCanvas.prototype.getContext = function (k) { return k === '2d' ? (this._c || (this._c = still())) : null; };
  G.createImageBitmap = function () { return Promise.reject(new Error('nothing is drawn here')); };
  var run = eval; G.importScripts = function (i) { run(G.__scripts[i]); };
  return {
    hear: function (json) { var m = P(json); heard.slice().forEach(function (f) { f.call(G, { data: m }); }); },
    ring: function (id) { var t = timers[id]; if (!t) return; if (!t.again) delete timers[id]; t.f.apply(G, t.a); },
    scripts: function (json) { Object.defineProperty(G, '__scripts', { configurable: true, value: P(json) }); }
  };
})`;

function start(box: string, tree: unknown, scripts: string[]) {
  const c = vm.createContext(Object.create(null), { codeGeneration: { wasm: true, strings: true } }), clocks = new Map<number, NodeJS.Timeout>(); let count = 0;
  const failed = (e: unknown) => { let w = ''; try { w = String((e as Error)?.message ?? e); } catch { w = 'it failed'; } say(box, 'failed', JSON.stringify(w.slice(0, 300))); };
  /* everything a box can do here, by number; what comes back is a number or a text, never an object of this side */
  const H = (what: number, a: unknown, b: unknown): unknown => {
    switch (what) {
      case 0: say(box, 'failed', String(a)); return 0;
      case 1: say(box, 'said', String(a)); return 0;
      case 2: { const id = ++count, ms = Math.max(b ? 4 : 0, Math.min(Number(a), 2147483647)); if (clocks.size > 5000) return id; clocks.set(id, (b ? setInterval : setTimeout)(() => { if (!b) clocks.delete(id); try { w.ring(id); } catch (e) { failed(e); } }, ms) as NodeJS.Timeout); return id; }
      case 3: clearTimeout(clocks.get(Number(a))); clocks.delete(Number(a)); return 0;
      case 4: return performance.now();
      case 5: return JSON.stringify([...crypto.getRandomValues(new Uint8Array(Math.min(Number(a), 65536)))]);
      case 6: return crypto.randomUUID();
      case 7: return JSON.stringify([...new TextEncoder().encode(String(a))]);
      case 8: return new TextDecoder().decode(Uint8Array.from(JSON.parse(String(a)) as number[]));
      case 9: return Buffer.from(String(a), 'base64').toString('latin1');
      case 10: return Buffer.from(String(a), 'latin1').toString('base64');
      default: return 0;
    }
  };
  const w = vm.runInContext(WORKER, c, { filename: 'worker' })(H) as { hear(json: string): void; ring(id: number): void; scripts(json: string): void };
  boxes.set(box, m => { try { w.hear(JSON.stringify(m)); } catch (e) { failed(e); } });
  try {
    w.scripts(JSON.stringify(scripts)); vm.runInContext('(' + page + ')()', c, { filename: 'page' });
    w.hear(JSON.stringify({ start: tree, canvas: {}, rects: [], view: { w: 430, h: 932, dpr: 1, media: { 'prefers-reduced-motion': 'reduce', 'prefers-color-scheme': 'light', pointer: 'fine', hover: 'none' } }, scripts: scripts.map((_, i) => i) }));
  } catch (e) { failed(e); }
  say(box, 'up', 'true');
}

let rest = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', (d: string) => {
  rest += d; for (let i; (i = rest.indexOf('\n')) >= 0;) {
    const m = JSON.parse(rest.slice(0, i)) as { page?: string; box: string; start?: unknown; scripts?: string[]; tell?: unknown }; rest = rest.slice(i + 1);
    if (m.page !== undefined) page = m.page; else if (m.start !== undefined) start(m.box, m.start, m.scripts || []); else boxes.get(m.box)?.({ tell: m.tell });
  }
});
process.stdin.on('end', () => process.exit(0)); process.on('uncaughtException', () => { /* a page's own failure, after it was told */ }); process.on('unhandledRejection', () => { /* the same */ });
