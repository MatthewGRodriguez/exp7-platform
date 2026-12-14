/* Layer viewer zoom (exp7-platform 1.8.188: zoom and pan for the public viewer, opt in per viewer; 1.8.189: smooth zoom). Node, no GPU, no DOM: [MOCK].
 * What a browser does with it (drawing, the gestures, Safari) is checked by tools/bench/viewer-zoom.mjs in headless Chrome [MEAS]
 * and by Matthew in Safari and the Shortcuts web view [USER-HW].
 * - the composer's frameOf takes a fit { rect, z }: with none (or z of 1 or less, or something that is not a number) it is the frame it always was; with one the art's
 *   scale is the scale it had in fit.rect times z, however big that is (no longer held to its natural size), and a scene laid out wider about the stage's corner
 *   puts every point at P + z (u - P);
 * - the zoom state's own arithmetic (taken out of the lean and run alone): the range is 1 to MAX, the scene is W1 + (z-1) w1 by H1 + (z-1) h1, a pan never leaves
 *   the scene, a pinch or a button keeps the point under the fingers where it is, and zoom 1 is the screen centred;
 * - 1.8.189 (smooth zoom): the cull that keeps a zoomed load to what the screen shows (taken out of the lean and run alone: what it drops, what it must keep), the margin of the
 *   drawn picture and when a pan or a zoom needs a new one, and that the gesture path draws nothing while input is going on;
 * - 1.8.190 (levels of detail baked ahead of time): the levels, the level drawn at each zoom (and that a broken choice fails the check), a zoomed frame that only
 *   transforms and places a baked level, the gesture and commit paths, the bake, a new screen size, and the way back to 100%;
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
  const ctx = { Math, document: {}, window: { devicePixelRatio: 1 }, slotEl() { return null; } }; vm.createContext(ctx);
  const Z = vm.runInContext(text.slice(a, b) + ';({VZ,vzScene,vzE1,vzClamp,vzAt,vzFrac,vzNeed,vzLow,vzPad,vzActive})', ctx);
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
  /* ---- 1.8.189: smooth zoom ---- */
  const ca = text.indexOf('let CULL=null;'), cb = text.indexOf('function items(b,n)');
  C.ok('the lean has the cull (CULL and outside) in the views layer, used only while a zoomed load asks for it', ca > 0 && cb > ca && /if\(CULL&&outside\(it\)\) continue;/.test(text) && /CULL=vp&&opt\.cull\?\[-vp\.x-4,-vp\.y-4,-vp\.x\+vp\.w\+4,-vp\.y\+vp\.h\+4\]:null; try\{ this\.s\.load\(fullDL\(L,W,VH\)\); \} finally\{ CULL=null; \}/.test(text), sj([ca, cb]));
  const cx = { Infinity, Array, Math }; vm.createContext(cx);
  const K = vm.runInContext(text.slice(ca, cb) + ';({outside,set(c){CULL=c}})', cx), win = [0, 0, 100, 100], sq = (x, y, n) => [['M', x, y], ['L', x + n, y], ['L', x + n, y + n], ['L', x, y + n], ['Z']];
  K.set(win);
  const dropped = [['path', sq(200, 200, 10)], ['path', sq(-50, 20, 10)], ['rect', 300, 10, 20, 20], ['rrect', 10, 400, 30, 30, 4], ['stroke', [['M', 120, 0], ['L', 220, 50]], 0, { width: 2 }], ['path', [['M', 10, 300], ['C', 20, 310, 30, 320, 40, 330], ['Z']]]];
  const kept = [['path', sq(10, 10, 10)], ['path', sq(95, 95, 50)], ['rect', 90, 90, 40, 40], ['rrect', -10, -10, 30, 30, 4], ['stroke', [['M', 110, 50], ['L', 140, 50]], 0, { width: 20 }],
    ['text', 500, 500], ['path', 'sym'], ['path', [['A', 500, 500, 1]]], ['path', [['M', NaN, 500], ['L', 600, 600]]], ['rect', 'x', 1, 1, 1], ['group', 700, 700]], kept2 = [['path', [['M', 5, 5], ['A', 1, 1, 1]]], ['path', []]];
  C.ok('the cull drops only what is wholly outside the screen window (paths, strokes counting their width, rects, rrects)', dropped.every(it => K.outside(it) === true), sj(dropped.filter(it => K.outside(it) !== true)));
  C.ok('the cull keeps what touches the window, what it cannot bound (a segment it does not know, a number that is not finite, text, any other item) and nothing that is not an item list', kept.concat(kept2).every(it => K.outside(it) === false), sj(kept.concat(kept2).filter(it => K.outside(it) !== false)));
  const pad = Z.vzPad({ vw: 1280, vh: 800 });
  C.ok('the margin of a drawn picture is about 4% of the screen, whole pixels, and its backing stays within the pixel budget (no margin on a huge or very dense screen)', pad.x === 51 && pad.y === 32 && Number.isInteger(pad.x) && (1280 + 2 * pad.x) * (800 + 2 * pad.y) <= Z.VZ.PX && sj(Z.vzPad({ vw: 4000, vh: 3000 })) === sj({ x: 0, y: 0 }), sj([pad, Z.vzPad({ vw: 4000, vh: 3000 })]));
  const V = Z.VZ; V.pad = { x: 51, y: 32 };
  const setS = (c, w) => { V.c = Object.assign({}, c); V.want = Object.assign({}, w); };
  setS({ z: 4, tx: -900, ty: -500 }, { z: 4, tx: -900, ty: -500 }); const n0 = Z.vzNeed(), l0 = Z.vzLow();
  setS({ z: 4, tx: -900, ty: -500 }, { z: 4, tx: -920, ty: -510 }); const n1 = Z.vzNeed();
  setS({ z: 4, tx: -900, ty: -500 }, { z: 4, tx: -930, ty: -500 }); const n2 = Z.vzNeed(), l2 = Z.vzLow();
  setS({ z: 4, tx: -900, ty: -500 }, { z: 4, tx: -945, ty: -500 }); const l3 = Z.vzLow();
  setS({ z: 4, tx: -900, ty: -500 }, { z: 5, tx: -900, ty: -500 }); const n4 = Z.vzNeed(), l4 = Z.vzLow();
  setS({ z: 1, tx: 20, ty: 0 }, { z: 1, tx: 20, ty: 0 }); const n5 = Z.vzNeed();
  C.ok('a new picture is needed when the zoom differs, or the pan has used up half the margin; a pan of less than that is a CSS move only; at 100% there is nothing to refill', n0 === false && l0 === false && n1 === false && n2 === true && l2 === false && l3 === true && n4 === true && l4 === false && n5 === false, sj([n0, l0, n1, n2, l2, l3, n4, l4, n5]));
  C.ok('nothing draws while input is going on and for a moment after: draws wait for no pointers, no gesture and an idle time (130 ms after a wheel, 200 ms after a button, 40 ms after release)',
    /IDLE:130/.test(text) && /function vzTick\(\)\{VZ\.timer=0;if\(!VZ\.on\|\|!VV\.drawn\|\|!VZ\.stage\|\|vzActive\(\)\)return;const idle=performance\.now\(\)-VZ\.last;if\(idle<VZ\.hold\)\{vzSchedule\(VZ\.hold-idle\);return\}if\(VV\.drawing\)\{vzSchedule\(30\);return\}if\(vzNeed\(\)\)vzCommit\(\)\}/.test(text)
    && /VZ\.hold=anim\?200:VZ\.IDLE/.test(text) && /VZ\.hold=40/.test(text));
  C.ok('the preview and the buttons are coalesced to one per frame (requestAnimationFrame), and the CSS transform is cleared in the frame the new picture is drawn (not two frames later)', /function vzTo\(w,anim\)\{[^}]*VZ\.dirty=true;[^}]*if\(!VZ\.raf\)VZ\.raf=requestAnimationFrame\(vzFlush\)/.test(text) && /function vzSwap\(\)\{if\(VZ\.swap\)return;VZ\.swap=requestAnimationFrame\(\(\)=>\{VZ\.swap=0;vzPreview\(false\)\}\)\}/.test(text) && !/vzFrames\(2\)/.test(text.slice(a, a + 60000)));
  C.ok('a pan at the zoom already drawn reuses the layout, the margin comes through View.show with a viewport and cull, and a refill during a gesture waits for the margin to be nearly used up', /cull:true,layout:lay/.test(text) && /L=opt\.layout\|\|useLayout\(root,W\)/.test(text) && /VZ\.lay=lk&&r\.L\?\{key:lk,L:r\.L\}:null/.test(text) && /vzActive\(\)&&!VZ\.busy&&!VV\.drawing&&vzLow\(\)/.test(text));
  /* ---- 1.8.190: levels of detail baked ahead of time ---- */
  const la = text.indexOf('function vzLodLevels('), lb = text.indexOf('async function vzBake(');
  C.ok('1.8.190: the lean has the level functions (vzLodLevels, vzLodPick, vzLodDrop)', la > 0 && lb > la && /function vzLodPick\(/.test(text) && /function vzLodDrop\(/.test(text), sj([la, lb]));
  if (la > 0 && lb > la) {
    const lx = { Math }; vm.createContext(lx);
    const mk = src => vm.runInContext(src + ';({vzLodLevels,vzLodPick})', lx);
    const P = mk(text.slice(la, lb)); P.VZ = null;
    const levels = P.vzLodLevels();
    C.ok('1.8.190: the baked levels are 2, 4 and 8, rising, and the last is the zoom limit (8)', sj(levels) === sj([2, 4, 8]) && levels[levels.length - 1] === Z.VZ.MAX, sj(levels));
    const pick = (Q, z, have) => { lx.VZ = { lods: Object.fromEntries(have.map(l => [l, {}])) }; return vm.runInContext('vzLodPick(' + z + ')', lx); };
    const all = [2, 4, 8];
    const table = [[1.01, 2], [1.6, 2], [2, 2], [2.01, 4], [2.5, 4], [3.3, 4], [4, 4], [4.01, 8], [5.5, 8], [8, 8]];
    const got = table.map(([z]) => pick(P, z, all));
    C.ok('1.8.190: the level drawn is the coarsest baked level at least as fine as the zoom (never stretched past the zoom it was baked for), so 2x, 4x and 8x draw their own level', sj(got) === sj(table.map(([, l]) => l)), sj(got));
    let never = true; for (let z = 1.05; z <= 8.0001; z += 0.05) { const l = pick(P, z, all); if (!(l >= z - 1e-9)) never = false; }
    C.ok('1.8.190: at every zoom from 1.05 to 8 the level drawn was baked at that zoom or finer (a level is never magnified)', never);
    C.ok('1.8.190: a level that is not baked is not picked (only baked levels are drawn)', pick(P, 1.6, [4, 8]) === 4 && pick(P, 3, [8]) === 8 && pick(P, 3, []) === 0, sj([pick(P, 1.6, [4, 8]), pick(P, 3, [8]), pick(P, 3, [])]));
    /* mutation: a pick that always takes level 2 magnifies it past 2x, and one that always takes 8 is not the coarsest; the checks above must fail on both */
    /* each mutant runs in its own context: a later script in the same context would replace the earlier vzLodPick */
    const mut = body => { const c = { Math }; vm.createContext(c); vm.runInContext(text.slice(la, lb).replace(/function vzLodPick\(z\)\{/, 'function vzLodPick(z){' + body), c);
      return (z, have) => { c.VZ = { lods: Object.fromEntries(have.map(l => [l, {}])) }; return vm.runInContext('vzLodPick(' + z + ')', c); }; };
    const m1 = mut('return VZ.lods[2]?2:0;'), m2 = mut('return VZ.lods[8]?8:0;');
    const g1 = table.map(([z]) => m1(z, all)), g2 = table.map(([z]) => m2(z, all));
    C.ok('1.8.190 mutation: with the level choice broken (always level 2, or always level 8) the level table no longer holds', sj(g1) !== sj(table.map(([, l]) => l)) && sj(g2) !== sj(table.map(([, l]) => l)) && m1(8, all) === 2 && m2(2, all) === 8, sj([g1, g2]));
  }
  const live = text.slice(text.indexOf('function vzLive(){'), text.indexOf('function vzLeave(){'));
  C.ok('1.8.190: a zoomed frame sets the root group transform (scale z / level about the stage corner) and places the baked level; it lays out nothing and loads no scene', /s\.setGroupTransform\(0,\[k,0,0,k\],\[P\[0\],P\[1\]\]\)/.test(live) && /const l=vzLodPick\(w\.z\)/.test(live) && /VV\.vm\.r\.layout\(\[\{scene:s,/.test(live) && !/fullDL|\.load\(|Exp7VM\.layout|viewerDraw\(/.test(live), live.slice(0, 200));
  C.ok('1.8.190: once the levels are baked, the gesture frame draws the level (no CSS preview) and the commit only saves (no redraw after the gesture)', /function vzFlush\(\)\{VZ\.raf=0;if\(!VZ\.dirty\)return;VZ\.dirty=false;if\(VZ\.baked&&!VZ\.anim\)\{[^}]*\}vzLive\(\)\}else if\(VZ\.baked&&VZ\.anim\)\{vzAnimStart\(\)\}else vzPreview\(VZ\.anim\)/.test(text) && /async function vzCommit\(\)\{[^\n]*\n if\(VZ\.baked\)\{vzSave\(\);return\}/.test(text));
  C.ok('1.8.190: the bake runs after the first draw, one level at a time with a pause between, and a failed bake is recorded (viewer_zoom fail, CONTEXT_FAILED viewer:zoom) and leaves the 1.8.189 path', /setTimeout\(vzBake,0\)/.test(text) && /await vzWait\(0\)\}/.test(text) && /rec\("viewer_zoom","fail",\{why:"levels of detail not baked: "/.test(text) && /VZ\.bakeFailed=true/.test(text) && !/new Worker|OffscreenCanvas/.test(text.slice(la, text.indexOf('function vzReady(){'))));
  C.ok('1.8.190: a new screen size drops the levels baked for the old one and bakes again after the draw', /if\(VZ\.baked\|\|VZ\.live\)vzLodStale\(\);VZ\.key=key;/.test(text) && /if\(VZ\.stage&&!VZ\.baked&&!VZ\.baking&&!VZ\.bakeFailed\)setTimeout\(vzBake,0\)/.test(text));
  C.ok('1.8.190: back at 100% the zoom-1 scene is listed again and the canvas backing is its own size (the picture is the unchanged zoom-1 drawing)', /VV\.vm\._lodBack=true\}viewerDraw\(\)\}/.test(text) && /const lodBack=!!this\._lodBack&&!vp;/.test(text) && /if\(lodBack\)this\.placeScenes\(W,VH\);/.test(text));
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
