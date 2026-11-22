/* Exp7 1.8.123: a still page asks for no frames, and loops pose instead of redraw. Node, no GPU. Checks on the lean under test:
 * - it ships the src/ host (exp7-jrender #50): the lean's jrender script is src/jrender.js, with JRender.frame, frameStats and
 *   Patch.pose;
 * - the slabs at rest sleep until their ring next moves: Slabs.prototype.wait(t) is the time to the next 1/8 px step of any slab
 *   kind's ring offset on either axis, so no step is skipped and the wake comes no more than a few ms after one (checked against
 *   the ring offset tick() draws, q8(xy * ring + phase(t - offset)), over many made-up pointers, clocks and offsets);
 * - Slabs.prototype.next asks for a frame at once while momentum runs, and otherwise sets one timer and asks for nothing;
 *   with the ambient motion off, a drag, a scroll or the tab hidden it sets nothing at all;
 * On the 1.8.122 lean (main) these fail: it ships the older host and its slabs have no wait(), so they ask for a frame every frame
 * at rest. Frames counted in a real browser are in tests/gpu/lean.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const q8 = v => Math.round(v * 8) / 8;

export async function idle(load) {
  const C = Checks('idle');
  const W = await load(), J = W.JRender, D = W.Exp7Slabs;

  /* 1 the host */
  const blk = W.__blocks.find(b => b.key === 'jrender'), src = fs.readFileSync(path.join(ROOT, 'src/jrender.js'), 'utf8');
  C.ok('the lean ships the src/ host: its jrender script is src/jrender.js', !!blk && blk.code.trim() === src.trim(), blk ? blk.code.length + ' / ' + src.length + ' chars' : 'no jrender block');
  C.ok('JRender.frame, JRender.frameStats and Patch.pose are there', typeof J.frame === 'function' && typeof J.frameStats === 'function' && typeof J.Patch.prototype.pose === 'function');

  /* 2 wait(): no ring step skipped */
  const S = D && D.Slabs && D.Slabs.prototype, cfg = D && D.config;
  const hasWait = !!S && typeof S.wait === 'function' && typeof S.next === 'function';
  C.ok('the slabs have wait() and next() (sleep until the ring steps)', hasWait);
  if (hasWait) {
    const kinds = Object.keys(cfg.ring), ring = (o, t) => kinds.map(k => { const a = D.phase(k, t - o.offset); return [0, 1].map(j => q8(o.xy[j] * cfg.ring[k] + a[j])).join(','); }).join('|');
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    let skipped = 0, late = 0, never = 0, n = 0, sum = 0, worst = '';
    for (let c = 0; c < 400; c++) {
      const o = { slabs: kinds.map(k => ({ kind: k })), xy: [rnd() * 2 - 1, rnd() * 2 - 1], offset: rnd() * 1e5 }, t = rnd() * 3e5, ms = S.wait.call(o, t);
      if (ms === null) { never++; continue; } n++; sum += ms;
      const r0 = ring(o, t); let moved = -1; for (let d = 1; d <= ms; d++) if (ring(o, t + d) !== r0) { moved = d; break; }
      if (moved >= 0 && moved < ms - 1) { skipped++; if (!worst) worst = JSON.stringify({ xy: o.xy, offset: o.offset, t, ms, moved }); }
      if (moved < 0 && ring(o, t + ms + 3) === r0) late++;
    }
    C.ok('over 400 made-up pointers, clocks and offsets, the ring never steps before wait() wakes the slabs', skipped === 0 && n > 300, skipped + ' skipped of ' + n + ' ' + worst);
    C.ok('and wakes within a few ms after the step it waits for', late === 0, late + ' late');
    C.info('slab wake at rest', 'every ' + Math.round(sum / Math.max(1, n)) + ' ms on average (60 a second would be every 17 ms); ' + never + ' of 400 never step');

    /* 3 next(): sleep at rest, a frame at once with momentum, nothing when the ambient motion is held */
    const run = (o, t) => { let asked = 0; Object.assign(o, { ask() { asked++; }, wait: S.wait, slabs: kinds.map(k => ({ kind: k })), xy: [0.2, -0.4], offset: 0, sleep: 0 });
      S.next.call(o, t); const slept = !!o.sleep; if (o.sleep) clearTimeout(o.sleep); return { asked, slept }; };
    const rest = run({ v: 0 }, 5000), mom = run({ v: 0.3 }, 5000), dr = run({ v: 0, drag: true }, 5000), sc = run({ v: 0, scrolling: true }, 5000), hid = run({ v: 0, paused: true }, 5000);
    C.ok('at rest next() sets one timer and asks for no frame', rest.asked === 0 && rest.slept, JSON.stringify(rest));
    C.ok('with momentum next() asks for the next frame at once', mom.asked === 1 && !mom.slept, JSON.stringify(mom));
    C.ok('during a drag, a scroll or with the tab hidden next() sets nothing', [dr, sc, hid].every(x => x.asked === 0 && !x.slept), JSON.stringify([dr, sc, hid]));
    const was = cfg.ambient.enabled; cfg.ambient.enabled = false; const off = run({ v: 0 }, 5000); cfg.ambient.enabled = was;
    C.ok('with the ambient motion off next() sets nothing', off.asked === 0 && !off.slept, JSON.stringify(off));
  }
  return C;
}
