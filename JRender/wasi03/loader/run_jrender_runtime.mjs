/** Run: node --experimental-wasm-jspi run_jrender_runtime.mjs */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as mod from './js_out/jrender_runtime/jrender_runtime_wasip3.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const counters = Object.create(null);
function hit(name) { counters[name] = (counters[name] || 0) + 1; }

if (typeof WebAssembly.Suspending !== 'function') {
  console.error('DIAG: WebAssembly.Suspending missing — need --experimental-wasm-jspi');
  process.exit(2);
}

const runtime = mod.runtime;
const drawlist = mod.drawlist;
console.log(JSON.stringify({
  identity: 'wasi-0.3',
  component: 'jrender:runtime/{runtime,drawlist}@0.1.0',
  imports: ['wasi:cli@0.3.0', 'wasi:clocks@0.3.0', '@bytecodealliance/preview3-shim'],
  hasRuntime: !!runtime,
  hasDrawlist: !!drawlist,
}, null, 2));

if (!runtime || !drawlist) {
  console.error('DIAG: missing runtime or drawlist exports', Object.keys(mod));
  process.exit(1);
}

const jrb = readFileSync(join(__dirname, '../../web/ui_slab.jrb'));
const loadRc = await runtime.load(new Uint8Array(jrb), 800, 525, 1, false); hit('runtime.load');
const frameFlags = await runtime.frame(0); hit('runtime.frame');
const aspect = await runtime.aspect(); hit('runtime.aspect');
const buf0len = await runtime.bufLen(0); hit('runtime.bufLen');

const h = await drawlist.create(800, 525, 1); hit('drawlist.create');
const flags = await drawlist.sceneFlags(h); hit('drawlist.sceneFlags');
const hitId = await drawlist.hit(h, 10, 10); hit('drawlist.hit');
const pages = await drawlist.memPages(); hit('drawlist.memPages');

const report = {
  ok: loadRc === 0 && h > 0,
  runtime: { loadRc, frameFlags, aspect, buf0len },
  drawlist: { handle: h, flags, hitId, pages },
  counters,
};
console.log(JSON.stringify(report, null, 2));
console.log(report.ok ? 'PASS jco+preview3 runtime+drawlist WASI0.3' : 'FAIL');
process.exit(report.ok ? 0 : 1);
