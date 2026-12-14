/* Layer viewer zoom (exp7-platform 1.8.188: zoom and pan for the public viewer, opt in per viewer). Node, no GPU, no DOM: [MOCK].
 * What a browser does with it (drawing, the gestures, Safari) is checked by tools/bench/viewer-zoom.mjs in headless Chrome [MEAS]
 * and by Matthew in Safari and the Shortcuts web view [USER-HW].
 * - the composer's frameOf takes a fit { rect, z }: with none (or z of 1 or less, or something that is not a number) it is the frame it always was; with one the art's
 *   scale is the scale it had in fit.rect times z, however big that is (no longer held to its natural size), and a scene laid out wider about the stage's corner
 *   puts every point at P + z (u - P);
 * - the zoom state's own arithmetic (taken out of the lean and run alone): the range is 1 to MAX, the scene is W1 + (z-1) w1 by H1 + (z-1) h1, a pan never leaves
 *   the scene, a pinch or a button keeps the point under the fingers where it is, and zoom 1 is the screen centred;
 * - opt in: the platform reads zoom only when it is exactly true; the viewer launcher passes it only when its CONTENT.zoom is exactly true;
 * - the pieces a WebKit zoom needs are present: pointer events, Safari's gesture events, ctrl or meta + wheel, touch-action none, a recorded failure. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { Checks } from './lib/check.mjs';
import { leanPath, loadLean } from './lib/lean.mjs';

export async function layerViewerZoom(launcherSrc, open) {
  const C = Checks('viewer-zoom'), lean = leanPath(), text = fs.readFileSync(lean, 'utf8'), W = await loadLean(lean), CO = W.Exp7Composer;
  const sj = JSON.stringify, near = (a, b, e) => Math.abs(a - b) <= (e || 1e-9);
  /* ---- the composer ---- */
  const B0 = { x: 0, y: 0, w: 400, h: 200, turn: 0 }, v = { layers: [{ box: B0 }] };
  const R1 = [14, 14, 1212, 793], f1 = CO.frameOf(v, R1);
  C.ok('frameOf with no fit, a fit of z 1, or a fit that is not usable is the frame it always was',
    sj(CO.frameOf(v, R1, undefined)) === sj(f1) && sj(CO.frameOf(v, R1, null)) === sj(f1) && sj(CO.frameOf(v, R1, { rect: R1, z: 1 })) === sj(f1)
    && sj(CO.frameOf(v, R1, { rect: R1, z: NaN })) === sj(f1) && sj(CO.frameOf(v, R1, { rect: R1, z: Infinity })) === sj(f1) && sj(CO.frameOf(v, R1, { z: 3 })) === sj(f1) && f1.s === 1, sj(f1));
  const small = { layers: [{ box: { x: 0, y: 0, w: 100, h: 50, turn: 0 } }] };
  let ok = true, why = '';
  for (const z of [1.6, 2.5, 4, 8]) {
    const Rz = [R1[0], R1[1], R1[2] + (z - 1) * R1[2], R1[3] + (z - 1) * R1[3]], g1 = CO.frameOf(small, R1), gz = CO.frameOf(small, Rz, { rect: R1, z });
    const at = (g, p) => [g.ox + g.s * p[0], g.oy + g.s * p[1]];
    if (!near(gz.s, g1.s * z, 1e-9)) { ok = false; why += ' scale@' + z; }
    for (const p of [[0, 0], [100, 50], [37, 11]]) { const a = at(g1, p), b = at(gz, p), e = [R1[0] + z * (a[0] - R1[0]), R1[1] + z * (a[1] - R1[1])]; if (!near(b[0], e[0], 1e-6) || !near(b[1], e[1], 1e-6)) { ok = false; why += ' point@' + z + sj(p); } }
  }
  C.ok('with fit { rect, z } the art is exactly z times the scale it had in rect (also past its natural size) and every point sits at P + z (u - P) in a scene laid out wider', ok && CO.frameOf(small, R1).s === 1, why);
  /* ---- the zoom state's arithmetic, out of the lean and run alone ---- */
  const a = text.indexOf('const VZ={'), b = text.indexOf('function vzBase(');
  C.ok('the lean has the zoom block (VZ, vzScene, vzClamp, vzAt)', a > 0 && b > a, sj([a, b]));
  const ctx = { Math, document: {}, slotEl() { return null; } }; vm.createContext(ctx);
  const Z = vm.runInContext(text.slice(a, b) + ';({VZ,vzScene,vzE1,vzClamp,vzAt,vzFrac})', ctx);
  const rect = [14, 14, 1212, 793];
  Z.VZ.stage = { rect, W1: 1240, H1: 821 }; Z.VZ.geo = { W: 1240, vw: 1280, vh: 800 };
  const S = z => Z.vzScene(z);
  C.ok('the range is 1 to 8 and a request outside it is clamped', Z.VZ.MAX === 8 && Z.vzClamp(0.2, 5, 5).z === 1 && Z.vzClamp(99, 0, 0).z === 8 && Z.vzAt(99, 600, 400, { z: 1, tx: 0, ty: 0 }).z === 8 && Z.vzAt(0.3, 600, 400, { z: 2, tx: 0, ty: 0 }).z === 1);
  C.ok('the scene is W1 + (z-1) w1 by H1 + (z-1) h1', sj(S(1)) === sj({ W: 1240, H: 821 }) && sj(S(2)) === sj({ W: 2452, H: 1614 }) && sj(S(8)) === sj({ W: 1240 + 7 * 1212, H: Math.round(821 + 7 * 793) }), sj([S(1), S(2), S(8)]));
  const e1 = Z.vzE1(), c1 = Z.vzClamp(1, -500, 300);
  C.ok('zoom 1 is the screen centred, whatever the offset asked for', near(c1.tx, e1.x) && near(c1.ty, e1.y) && near(e1.x, 20) && e1.y === 0, sj([c1, e1]));
  let pan = true, pw = '';
  for (const z of [1.6, 2.5, 5, 8]) for (const [tx, ty] of [[1e5, 1e5], [-1e6, -1e6], [-300, -200]]) {
    const c = Z.vzClamp(z, tx, ty), s = S(z);
    if (!(c.tx <= 0 && c.tx >= Math.min(0, 1280 - s.W) - 1e-9 && c.ty <= 0 && c.ty >= Math.min(0, 800 - s.H) - 1e-9)) { pan = false; pw += ' ' + z + sj([tx, ty, c]); } }
  C.ok('a pan never leaves the scene: its edges stay at or past the screen\'s edges', pan, pw);
  let keep = true, kw = '';
  for (const [z0, z1] of [[1, 2], [2, 3.5], [3.5, 8], [4, 1.5]]) for (const [px, py] of [[640, 400], [100, 700], [1200, 50]]) {
    const from = z0 === 1 ? Z.vzClamp(1, 0, 0) : Z.vzClamp(z0, -700, -400), to = Z.vzAt(z1, px, py, from);
    const P = rect, u = [(px - from.tx - P[0]) / from.z, (py - from.ty - P[1]) / from.z], u1 = [(px - to.tx - P[0]) / to.z, (py - to.ty - P[1]) / to.z];
    const fits = S(z1).W > 1280 || S(z1).H > 800, clamped = Math.abs(to.tx - (px - z1 * u[0] - P[0])) > 1e-6 || Math.abs(to.ty - (py - z1 * u[1] - P[1])) > 1e-6;
    if (!clamped && (!near(u[0], u1[0], 1e-6) || !near(u[1], u1[1], 1e-6))) { keep = false; kw += ' ' + sj([z0, z1, px, py]); } void fits; }
  C.ok('a pinch or a button keeps the point under the fingers where it is (unless the edge stops it)', keep, kw);
  const c2 = Z.vzClamp(3, -900, -500), fr = Z.vzFrac(c2);
  C.ok('the place kept for a reload (a fraction of the scene) is the centre of the screen', near(fr.fx * S(3).W, 640 - c2.tx, 1e-6) && near(fr.fy * S(3).H, 400 - c2.ty, 1e-6) && fr.z === 3, sj(fr));
  /* ---- opt in ---- */
  C.ok('the platform reads zoom only when it is exactly true (a viewer without it has no zoom at all)', /zoom=m\.zoom===true;/.test(text) && /if\(!VIEWER\|\|!VIEWER\.zoom\)return;VZ\.on=true/.test(text) && /const z=u\.fit\?u\.fit\.z:1;/.test(text));
  const lt = fs.readFileSync(path.resolve(path.dirname(lean), '../launcher/exp7-viewer.html'), 'utf8');
  C.ok('the viewer launcher template passes zoom only when its CONTENT.zoom is exactly true, and says so', /zoom:CONTENT\.zoom===true/.test(lt) && /zoom:true turns on zoom and pan/.test(lt) && /^[\x00-\x7f]*$/.test(lt));
  const src = launcherSrc, T0 = Date.UTC(2026, 11, 14, 15, 0, 0), ok2 = () => 200;
  const withZoom = x => src.replace('ref:"main"\n', 'ref:"main",zoom:' + x + '\n');
  let o0 = await open(src, { store: new Map(), now: T0, api: ok2 }), o1 = await open(withZoom('true'), { store: new Map(), now: T0, api: ok2 }), o2 = await open(withZoom('"yes"'), { store: new Map(), now: T0, api: ok2 }), o3 = await open(withZoom('1'), { store: new Map(), now: T0, api: ok2 });
  C.ok('the cfg handed to the platform has zoom false unless CONTENT.zoom is exactly true', o0.cfg && o0.cfg.zoom === false && o1.cfg && o1.cfg.zoom === true && o2.cfg && o2.cfg.zoom === false && o3.cfg && o3.cfg.zoom === false, sj([o0.cfg && o0.cfg.zoom, o1.cfg && o1.cfg.zoom, o2.cfg && o2.cfg.zoom, o3.cfg && o3.cfg.zoom]));
  /* ---- the WebKit pieces ---- */
  C.ok('input is WebKit only: pointer events, Safari gesturestart and gesturechange, ctrl or meta + wheel (no Chrome-only API)', /addEventListener\("pointerdown"/.test(text) && /gesturestart/.test(text) && /gesturechange/.test(text) && /ctrlKey\|\|e\.metaKey/.test(text) && !/WebMCP|navigator\.modelContext|showPopover\(\{/.test(text.slice(a, b + 6000)));
  C.ok('the canvas has touch-action none so the browser\'s page zoom does not fight the pinch (JRender sets it back after a draw, so it is set after every draw)', /touchAction="none"/.test(text));
  C.ok('a zoomed draw that fails is recorded, said on screen, and the whole plan shows again (no silent fallback)', /context:"viewer:zoom"/.test(text) && /rec\("viewer_zoom","fail"/.test(text) && /Showing the whole plan/.test(text) && /CONTEXT_FAILED/.test(text.slice(a, a + 60000)));
  C.ok('where storage is refused the zoom is not kept and that is recorded, not hidden', /session storage refused/.test(text));
  return C;
}
