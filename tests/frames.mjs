/* Frame scheduling of the JS host in src/ (exp7-jrender ash/frames-loops-paints, 2026-11-22). Runs src/jrender.js in Node with a
 * counting requestAnimationFrame and no GPU (a renderer with no canvas size presents nothing, but every present is counted).
 * Checks:
 * - an idle page asks for no frames, before and after changes;
 * - N draw() calls in one task are one present, and ask for no frame;
 * - a scene change followed by draw() in the same task asks for no frame; a change alone asks for one frame and presents once;
 * - Exp7Art.playView's pattern (its own rAF: Patch.replace + r.draw() per frame) costs one rAF a frame and one present a frame;
 *   the 1.8.122 host (git main) costs two of each, which is the doubling Claude measured in Chrome on Matthew's Mac;
 * - JRender.frame callbacks share one rAF a frame and each renderer presents once a frame however many draw() calls it gets;
 * - a cancelled frame callback leaves nothing asked for; a throwing callback is rethrown and the rest still run;
 * - a destroyed renderer never presents. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const OLD_REF = process.env.EXP7_FRAMES_OLD_REF || 'b583593'; // exp7-jrender main with the 1.8.122 host

/* a page: counting rAF (frames run by tick()), microtasks with errors caught, the host source loaded */
function page(src) {
  const P = { asked: 0, cancelled: 0, q: new Map(), id: 0, errors: [], now: 0 };
  const ctx = { console, WebAssembly, TextDecoder, TextEncoder, setTimeout, clearTimeout, performance };
  ctx.requestAnimationFrame = (fn) => { P.asked++; const id = ++P.id; P.q.set(id, fn); return id; };
  ctx.cancelAnimationFrame = (id) => { if (P.q.delete(id)) P.cancelled++; };
  ctx.queueMicrotask = (fn) => queueMicrotask(() => { try { fn(); } catch (e) { P.errors.push(e); } });
  ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'jrender.js' });
  P.JR = ctx.JRender; P.ctx = ctx;
  /* run one animation frame: every callback asked for before it, in order */
  P.tick = async () => { P.now += 16.7; const fns = [...P.q.values()]; P.q.clear(); for (const f of fns) f(P.now); await settle(); return fns.length; };
  return P;
}
const settle = () => new Promise(r => setTimeout(r, 0));
/* a renderer with no GPU: present() runs the host's bookkeeping and returns at its "no canvas" check; presents are counted */
function renderer(P) { const r = Object.create(P.JR.Renderer.prototype); r.entries = []; r.fields = []; r.M = { buf: 0, tex: 0, peak: 0 }; r.n = 0;
  r.present = function () { this.n++; return P.JR.Renderer.prototype.present.call(this); }; return r; }
/* the old host has no present(): its draw() is the present; count its calls */
function oldRenderer(P) { const r = Object.create(P.JR.Renderer.prototype); r.entries = []; r.fields = []; r.M = { buf: 0, tex: 0, peak: 0 }; r.n = 0; r.raf = 0;
  r.draw = function () { this.n++; return P.JR.Renderer.prototype.draw.call(this); }; return r; }
/* a scene whose patches kick the renderer as a placed scene does */
async function scene(P, r) { const c = await P.JR.Core.create(fs.readFileSync(path.join(ROOT, 'src/jrender.wasm'))); const s = c.createScene(200, 100, 1); s.gpu = { r };
  const d = new P.JR.DL(); d.node(1).rect(0, 0, 50, 20, P.JR.rgba(10, 20, 30)); s.load(d); return s; }

export async function frames() {
  const C = Checks('frames');
  const SRC = fs.readFileSync(path.join(ROOT, 'src/jrender.js'), 'utf8');

  /* 1 idle, N draw() calls in one task, change + draw, change alone */
  { const P = page(SRC), r = renderer(P), s = await scene(P, r); await settle(); await P.tick(); r.n = 0; P.asked = 0;
    for (let i = 0; i < 5; i++) await P.tick();
    C.ok('idle: no frame asked for over 5 frames', P.asked === 0, P.asked);
    for (let i = 0; i < 10; i++) r.draw(); await settle();
    C.ok('10 draw() calls in one task: 1 present, no frame asked for', r.n === 1 && P.asked === 0, r.n + ' presents, ' + P.asked + ' frames');
    C.ok('frameStats counts the 9 folded draw() calls', P.JR.frameStats().coalesced >= 9, JSON.stringify(P.JR.frameStats()));
    r.n = 0; s.patch(new P.JR.Patch().color(1, P.JR.rgba(200, 0, 0))); r.draw(); r.draw(); await settle();
    C.ok('a patch then draw() in one task: 1 present, no frame asked for', r.n === 1 && P.asked === 0, r.n + ' presents, ' + P.asked + ' frames');
    r.n = 0; s.patch(new P.JR.Patch().color(1, P.JR.rgba(0, 200, 0))); await settle();
    C.ok('a patch alone asks for 1 frame and presents nothing yet', P.asked === 1 && r.n === 0, P.asked + ' frames, ' + r.n + ' presents');
    await P.tick(); C.ok('that frame presents once', r.n === 1, r.n);
    P.asked = 0; for (let i = 0; i < 5; i++) await P.tick(); C.ok('idle again: no frame asked for', P.asked === 0, P.asked);
    r.n = 0; s.patch(new P.JR.Patch().color(1, P.JR.rgba(0, 0, 200))); await settle(); r.draw(); await settle();
    C.ok('a draw() after a frame was asked for presents and cancels the frame', r.n === 1 && P.q.size === 0 && P.cancelled >= 1, r.n + ' presents, ' + P.q.size + ' waiting');
    await P.tick(); C.ok('the cancelled frame presents nothing more', r.n === 1, r.n); }

  /* 2 Exp7Art.playView's pattern: its own rAF; per frame Patch.replace of the node + r.draw(), for 60 frames */
  const loop = async (P, r, s, frames) => { let asked0 = P.asked, n0 = r.n, k = 0;
    const step = () => { s.patch(new P.JR.Patch().replace(1, q => q.rect(k, 0, 50, 20, P.JR.rgba(10, 20, 30)))); r.draw(); k++; if (k < frames) P.ctx.requestAnimationFrame(step); };
    P.ctx.requestAnimationFrame(step); for (let i = 0; i < frames + 3; i++) await P.tick(); return { asked: P.asked - asked0, presents: r.n - n0 }; };
  { const P = page(SRC), r = renderer(P), s = await scene(P, r); await settle(); await P.tick();
    const m = await loop(P, r, s, 60);
    C.ok('playView pattern on this host: 60 rAF and 60 presents for 60 frames', m.asked === 60 && m.presents === 60, JSON.stringify(m));
    C.info('playView pattern, 60 frames, this host', m.asked + ' requestAnimationFrame calls, ' + m.presents + ' presents'); }
  { let OLD = null; try { OLD = execFileSync('git', ['-C', ROOT, 'show', OLD_REF + ':src/jrender.js'], { maxBuffer: 1 << 24 }).toString(); } catch (e) { C.ok('the 1.8.122 host is readable from git (' + OLD_REF + ')', false, e.message); }
    if (OLD) { const P = page(OLD), r = oldRenderer(P), s = await scene(P, r); await settle(); await P.tick(); r.n = 0;
      const m = await loop(P, r, s, 60);
      C.ok('playView pattern on the 1.8.122 host: 120 rAF and 120 presents for 60 frames (the doubling seen in Chrome)', m.asked === 120 && m.presents === 120, JSON.stringify(m));
      C.info('playView pattern, 60 frames, 1.8.122 host', m.asked + ' requestAnimationFrame calls, ' + m.presents + ' presents');
      P.asked = 0; for (let i = 0; i < 5; i++) await P.tick(); C.ok('the 1.8.122 host is idle with nothing changing too (the idle 60 a second is not the renderer)', P.asked === 0, P.asked); } }

  /* 3 JRender.frame: two renderers, three scenes, five draw() calls per frame, 60 frames */
  { const P = page(SRC), r1 = renderer(P), r2 = renderer(P), a = await scene(P, r1), b = await scene(P, r1), c = await scene(P, r2); await settle(); await P.tick();
    r1.n = r2.n = 0; P.asked = 0; let k = 0;
    const step = () => { for (const s of [a, b, c]) s.patch(new P.JR.Patch().xform(1, [1, 0, 0, 1, k, 0])); for (let i = 0; i < 5; i++) { r1.draw(); r2.draw(); } k++; if (k < 60) P.JR.frame(step); };
    P.JR.frame(step); for (let i = 0; i < 63; i++) await P.tick();
    C.ok('JRender.frame loop: 60 rAF for 60 frames, each renderer presents 60 times', P.asked === 60 && r1.n === 60 && r2.n === 60, P.asked + ' frames, ' + r1.n + ' and ' + r2.n + ' presents');
    C.info('JRender.frame loop, 60 frames, 2 renderers x 5 draw() calls a frame', P.asked + ' requestAnimationFrame calls, ' + (r1.n + r2.n) + ' presents');
    P.asked = 0; for (let i = 0; i < 5; i++) await P.tick(); C.ok('idle after the loop', P.asked === 0, P.asked);
    const off = P.JR.frame(() => { throw Error('never'); }); off(); await settle(); C.ok('a cancelled frame callback leaves no frame asked for', P.q.size === 0, P.q.size);
    let ran = 0; P.JR.frame(() => { throw Error('one fault'); }); P.JR.frame(() => { ran++; r1.draw(); }); r1.n = 0; await P.tick();
    C.ok('a throwing frame callback is rethrown; the next callback runs and its renderer presents', ran === 1 && r1.n === 1 && P.errors.some(e => e.message === 'one fault'), ran + ' ran, ' + r1.n + ' presents, errors ' + P.errors.map(e => e.message));
    C.ok('JRender.frame refuses a non-function', (() => { try { P.JR.frame(null); return false; } catch (e) { return /function/.test(e.message); } })());
    const r3 = renderer(P); r3.gc = { rs: new Set(), users: 1, destroy() {} }; r3.ctx = { unconfigure() {} }; r3.core = a.core; r3.destroy(); r3.n = 0; r3.draw(); r3.request(); await settle(); await P.tick();
    C.ok('a destroyed renderer never presents', r3.n === 0, r3.n); }
  return C;
}
