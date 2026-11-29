// Painted-pixel checks on REAL Blender output of live-run.mjs: traces the catcher renders, draws the plan, paints it, and compares.
// node live-check.mjs <exp7-workflow.html> <workdir> <exp7-pipeline.test.mjs> <evidence-dir>
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import zlib from "node:zlib";
import vm from "node:vm";
import { join } from "node:path";
const [htmlPath, work, testPath, evid] = process.argv.slice(2);
mkdirSync(evid, { recursive: true });
const html = readFileSync(htmlPath, "utf8"), ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(html.match(/<script id="exp7-pipeline">\n([\s\S]*?)<\/script>/)[1], ctx);
const P = ctx.window.Exp7Pipeline, bridge = html.match(/^<script type="text\/plain" data-exp7-bridge>\n([\s\S]*?)^<\/script>/m)[1];
const decodePng = new Function("zlib", "Buffer", bridge.match(/function decodePng[\s\S]*?\n}\n/)[0] + "; return decodePng;")(zlib, Buffer);
const tsrc = readFileSync(testPath, "utf8"), hs = tsrc.indexOf("/* ---- shadow-catcher fixtures"), he = tsrc.indexOf('t("example spec is valid"');
const H = new Function("P", tsrc.slice(hs, he) + "\nreturn { LINv, UNLINv, hexToRgb, lumOfEnc, planToPaint, paintShapes, greyOf, viaDesignCraft };")(P);
const { LINv, UNLINv, hexToRgb, lumOfEnc, planToPaint, paintShapes, greyOf, viaDesignCraft } = H;
function png(w, h, rgba) { // encode RGBA8
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const toRgba = (img) => { const d = new Uint8ClampedArray(img.w * img.h * 4); for (let q = 0; q < img.w * img.h; q++) { d[q * 4] = img.rgb[q * 3]; d[q * 4 + 1] = img.rgb[q * 3 + 1]; d[q * 4 + 2] = img.rgb[q * 3 + 2]; d[q * 4 + 3] = 255; } return new Uint8Array(d.buffer); };
const spec = JSON.parse(readFileSync(join(work, "spec.json"), "utf8")), pj = JSON.parse(readFileSync(join(work, "blender", "projections.json"), "utf8")), params = JSON.parse(readFileSync(join(work, "params.json"), "utf8"));
const sc = spec.render.scale, S = P.object.setup(spec), M = P.object.compile(spec), paper = hexToRgb(spec.palette.paper), out = { poses: {} };
const dec = (f) => { const d = decodePng(readFileSync(join(work, "blender", f))); return { w: d.w, h: d.h, data: new Uint8Array(d.rgba) }; };
const images = {}, ids = {}, shadows = {}, unders = {};
for (const [name, r] of Object.entries(pj.poses)) { images[name] = dec(r.png); if (r.idPng) ids[name] = dec(r.idPng); if (r.shadowPng) shadows[name] = dec(r.shadowPng); if (r.underIdPng) unders[name] = dec(r.underIdPng); }
assert.ok(pj.catcher && pj.catcher.enabled, "the report says the catcher ran"); assert.deepEqual(pj.catcher.fadeParts.slice().sort(), ["Puff1", "Puff2", "Puff3"]);
const Pn = (n) => params.poses.find((p) => p.name === n);
Object.entries(pj.poses).forEach(([n, r]) => { if (!r.hidden) { assert.ok(r.shadowPng && r.idPng, n + " has the catcher and id passes"); assert.deepEqual(Object.keys(r.opacity).sort(), ["Puff1", "Puff2", "Puff3"]); Object.keys(r.opacity).forEach((k) => assert.equal(r.opacity[k], Pn(n).opacity[k])); } });
const t0 = Date.now(), f = JSON.parse(JSON.stringify(P.object.maskTrace(spec, pj, images, ids, shadows, unders)));
console.log("trace ok", ((Date.now() - t0) / 1000).toFixed(1), "s; notes:", f.notes.join(" | "));
const fits = f.fits; console.log("fits", JSON.stringify({ off: fits.offsetPerMm, pred: fits.predicted.offsetPerMm, cos: fits.measuredAgrees, ratio: fits.ratioToModel, r2: fits.linearity, sigma0: fits.sigma0, sigmaPerMm: fits.sigmaPerMm, peak0: fits.peak0, peakPerMm: fits.peakPerMm }));
const plan = P.object.drawPlan(spec, f), W = images.ground.w, Hh = images.ground.h, dwg = (n) => plan.object.drawings.find((d) => d.id === n);
const paint = (shapes) => paintShapes(planToPaint(shapes), W, Hh, sc, paper), paperG = UNLINv(lumOfEnc(paper)), paperLin = lumOfEnc(paper);
const gd = images.ground.data, gLin = (q) => 0.2126 * LINv(gd[q * 4]) + 0.7152 * LINv(gd[q * 4 + 1]) + 0.0722 * LINv(gd[q * 4 + 2]);
const res = {}, inkG = UNLINv(lumOfEnc(hexToRgb(spec.palette.ink)));
for (const name of ["idle", "hover", "play-3", "end"]) {
  const d = dwg(name), sh = d.shapes.filter((s) => s.role === "shadow"), img = paint(sh), cat = shadows[name], errs = []; let dark = 0, mx = 0, mass = 0, cx = 0, cy = 0;
  assert.ok(sh.length >= 8 && sh.every((s) => s.part === undefined), name + ": ring shapes, none per part: " + sh.length);
  for (let q = 0; q < W * Hh; q++) {
    const cl = 0.2126 * LINv(cat.data[q * 4]) + 0.7152 * LINv(cat.data[q * 4 + 1]) + 0.0722 * LINv(cat.data[q * 4 + 2]), S0 = Math.max(0, 1 - cl / gLin(q)); const want = Math.max(inkG, UNLINv(paperLin * (1 - (S0 < 0.03 ? 0 : S0)))); // the ink is as dark as a shadow can paint
    errs.push(Math.abs(greyOf(img, q) - want)); if (S0 > 0.1) dark++;
    const dk = Math.max(0, paperG - greyOf(img, q)); mx = Math.max(mx, dk); mass += dk; cx += dk * ((q % W) + 0.5); cy += dk * (Math.floor(q / W) + 0.5);
  }
  const e = errs.slice().sort((a, b) => a - b), mean = errs.reduce((a, v) => a + v, 0) / errs.length; let foot = 0, mid = 0;
  for (let q = 0; q < W * Hh; q++) { const dk = paperG - greyOf(img, q); if (dk > 0.05 * mx) { foot++; if (dk < 0.85 * mx) mid++; } }
  res[name] = { rings: sh.length, distinctAlphas: new Set(sh.map((s) => s.alpha)).size, meanAbsGrey: mean, p99: e[Math.floor(e.length * 0.99)], p999: e[Math.floor(e.length * 0.999)], darkPx: dark, partialShare: mid / foot, centroid: [cx / mass / sc, cy / mass / sc], peakDarkness: mx };
  console.log(name, JSON.stringify(res[name]));
  { const em = new Uint8ClampedArray(W * Hh * 4); for (let q = 0; q < W * Hh; q++) { const v = Math.min(255, errs[q] * 8); em[q * 4] = v; em[q * 4 + 1] = v; em[q * 4 + 2] = v; em[q * 4 + 3] = 255; } writeFileSync(join(evid, "error-x8-" + name + ".png"), png(W, Hh, em)); }
  writeFileSync(join(evid, "painted-shadow-" + name + ".png"), png(W, Hh, toRgba(img)));
  writeFileSync(join(evid, "catcher-" + name + ".png"), Buffer.from(readFileSync(join(work, "blender", pj.poses[name].shadowPng))));
  writeFileSync(join(evid, "painted-full-" + name + ".png"), png(W, Hh, toRgba(paint(d.shapes))));
  writeFileSync(join(evid, "beauty-" + name + ".png"), readFileSync(join(work, "blender", pj.poses[name].png)));
  assert.ok(dark > 5000, name + ": a real shadow"); assert.ok(mean < 1 && e[Math.floor(e.length * 0.99)] < 6, // the 0.1% worst pixels sit on the umbra's own edge, where the render steps 0 to 1 in one pixel
     name + ": painted shadow reproduces the catcher: mean " + mean.toFixed(3));
  assert.ok(mid / foot > 0.25, name + ": a soft ground shadow, not flat ink (partial share " + (mid / foot).toFixed(2) + ")");
}
// along the light: centroid shift hover - idle against the light's ground direction; shadow lies away from the light relative to the object's origin
const pr = P.object.shadowModel(spec, S).offsetPerMm, dd = [res.hover.centroid[0] - res.idle.centroid[0], res.hover.centroid[1] - res.idle.centroid[1]], dl = Math.hypot(dd[0], dd[1]), cosv = (dd[0] * pr[0] + dd[1] * pr[1]) / (dl * Math.hypot(pr[0], pr[1]));
console.log("painted hover-idle centroid shift", dd.map((v) => v.toFixed(3)).join(","), "page px; light direction", pr.map((v) => v.toFixed(3)).join(","), "px/mm; cos", cosv.toFixed(4), "; per mm", (dl / M.hoverLiftMm).toFixed(3), "vs model", Math.hypot(pr[0], pr[1]).toFixed(3));
assert.ok(cosv > 0.95, "lifted shadow moves along the light"); assert.ok(dl / M.hoverLiftMm / Math.hypot(pr[0], pr[1]) > 0.7 && dl / M.hoverLiftMm / Math.hypot(pr[0], pr[1]) < 2);
const cam = S.cam, p0 = cam.project ? null : null;
// puffs: the plan's alpha follows the pose opacity; painted darkness over each puff's own pixels ramps; exclusive regions at 0 < alpha < 1
const rows = [];
for (const pid of ["Puff1", "Puff2", "Puff3"]) {
  const series = [];
  for (const name of Object.keys(f.poses).filter((n) => /^(play|back)-/.test(n) || n === "end" || n === "idle")) {
    const pp = f.poses[name].parts.find((p) => p.part === pid), a = Pn(name).opacity[pid]; if (!pp) { series.push({ name, a, drawn: false }); continue; }
    assert.ok(Math.abs(pp.alpha - a) < 1e-5, name + " " + pid + " alpha is the pose's");
    if (a >= 0.004 && a < 0.999) assert.ok(pp.exclusive && pp.layers.every((ly) => ly.what.startsWith("exclusive")), name + " " + pid + " exclusive");
    if (a >= 0.999) assert.ok(!pp.exclusive);
    const shapes = dwg(name).shapes.filter((s) => s.role === "body" && s.part === pid);
    if (a < 0.004) { assert.equal(shapes.length, 0, name + " " + pid + " draws nothing at alpha ~0"); series.push({ name, a, drawn: true, shapes: 0 }); continue; }
    assert.ok(shapes.every((s) => s.gradient ? s.gradient.stops.every((t) => Math.abs(t.opacity - a * 100) < 0.01) : Math.abs(s.alpha - Math.round(a * 1000) / 1000) < 1e-9), name + " " + pid + " shape alphas");
    // own pixels of the puff (id pass) not hidden by later parts: compare painted to paper (1 - a) + traced colour x a
    const idi = ids[name], code = P.object.idColor(1 + ["Soleplate", "Shell", "Handle", "SteamButton", "Dial", "Puff1", "Puff2", "Puff3"].indexOf(pid)); let n = 0, err = 0, dk = 0;
    const img = paint(shapes), k = f.calibration.exposureK;
    for (let q = 0; q < W * Hh; q += 3) { const o = q * 4; if (Math.abs(idi.data[o] - code[0]) + Math.abs(idi.data[o + 1] - code[1]) + Math.abs(idi.data[o + 2] - code[2]) > 12) continue;
      const src = [0, 1, 2].map((j) => UNLINv(LINv(images[name].data[o + j]) * k)), want = UNLINv(lumOfEnc([0, 1, 2].map((j) => paper[j] * (1 - a) + src[j] * a))); err += Math.abs(greyOf(img, q) - want); dk += paperG - greyOf(img, q); n++; }
    series.push({ name, a, drawn: true, px: n, meanErr: n ? err / n : null, darkness: n ? dk / n : null });
    if (n > 200) assert.ok(err / n < 14, name + " " + pid + ": painted puff vs paper (1 - a) + colour x a, mean grey error " + (err / n).toFixed(2) + " at alpha " + a.toFixed(3));
  }
  rows.push({ pid, series }); console.log(pid, series.map((s) => s.name + ":a=" + s.a.toFixed(2) + (s.darkness != null ? "/dk=" + s.darkness.toFixed(1) : "")).join(" "));
  const ramp = series.filter((s) => /^play-/.test(s.name) && s.darkness != null && s.px > 200); if (ramp.length >= 3) { const ratio = ramp.map((s) => s.darkness / s.a); console.log(pid, "darkness / alpha over play frames:", ratio.map((v) => v.toFixed(1)).join(" ")); }
}

// every frame, whole painted body (every part, no shadow): (1) nothing is painted on bare ground: where the id pass AND the underlay
// pass show background, the paper stays bare unless a faded part is there; (2) where a faded part is the only thing (underlay shows
// background) the painted colour is the render blended with paper at the part's alpha, never darker than that (the dark blob defect)
{
  const codes = [[0, 0, 0]].concat(params.geometry.parts.map((p, i) => P.object.idColor(i + 1))), names = params.geometry.parts.map((p) => p.id), allRows = [], bad = [], under = [], opq = [];
  for (const name of Object.keys(f.poses)) {
    if (!dwg(name)) { console.log("no drawing for", name); continue; }
    const d = dwg(name), img = paint(d.shapes.filter((s) => s.role === "body")), img0 = img, fid = P.object.decodeIds(ids[name], codes).fid, ufid = unders[name] ? P.object.decodeIds(unders[name], codes).fid : fid, k = f.calibration.exposureK;
    writeFileSync(join(evid, "frame-" + name + ".png"), png(W, Hh, toRgba(paint(d.shapes)))); // the whole painted frame, every part and the shadow rings
    // under a puff that overlaps the iron: the underlay says part J is there. Painted WITHOUT the faded parts, J must continue the tone
    // of its nearest visible pixel (it used to show its darkest base fill, a dark patch seen through the pale puff)
    { const noFade = paint(d.shapes.filter((s) => s.role === "body" && !(Pn(name).opacity && s.part in Pn(name).opacity))); let hn = 0, hsum = 0, hmax = 0;
      for (let q = 0; q < W * Hh; q += 1) { const pf = names[fid[q] - 1], j = names[ufid[q] - 1]; if (!pf || !j || !(Pn(name).opacity && pf in Pn(name).opacity) || (Pn(name).opacity && j in Pn(name).opacity)) continue;
        const x0 = q % W, y0 = (q - x0) / W; let best = null, bd = 1e9; for (let dy = -16; dy <= 16; dy++) for (let dx = -16; dx <= 16; dx++) { const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= Hh) continue; const r = yy * W + xx; if (fid[r] === ufid[q] && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = r; } }
        if (best == null) continue; const o = best * 4, ref = UNLINv(lumOfEnc([0, 1, 2].map((jj) => UNLINv(LINv(images[name].data[o + jj]) * f.calibration.exposureK)))); // grey of the nearest visible pixel of the same part, calibrated like the art
        const dd2 = Math.abs(greyOf(noFade, q) - ref); hn++; hsum += dd2; hmax = Math.max(hmax, dd2); }
      if (hn > 40) { under.push({ name, px: hn, meanDiff: +(hsum / hn).toFixed(2) }); if (!(hsum / hn < 36)) bad.push(name + ": the part under a puff does not continue its own tone: mean " + (hsum / hn).toFixed(1) + " grey over " + hn + " px"); } }
    // a (nearly) opaque puff is still there in the whole painted frame, wherever it sits (over the iron too): painted ~ rendered
    { let on = 0, oerr = 0; for (let q = 0; q < W * Hh; q += 2) { const pf = names[fid[q] - 1], a = pf && Pn(name).opacity && Pn(name).opacity[pf]; if (a == null || a < 0.95) continue; const o = q * 4, want = UNLINv(lumOfEnc([0, 1, 2].map((jj) => UNLINv(LINv(images[name].data[o + jj]) * f.calibration.exposureK)))); on++; oerr += Math.abs(greyOf(img0, q) - want); }
      if (on > 100) { opq.push({ name, px: on, meanErr: +(oerr / on).toFixed(2) }); if (!(oerr / on < 25)) bad.push(name + ": an opaque puff is not painted as rendered, mean error " + (oerr / on).toFixed(1) + " grey over " + on + " px"); } }
    let bare = 0, stray = 0, strayMax = 0, fz = 0, ferr = 0, fdark = 0; const dks = [];
    for (let q = 0; q < W * Hh; q++) {
      if ((fid[q] === 0 || fid[q] === 255) && (ufid[q] === 0 || ufid[q] === 255)) { bare++; const dk = paperG - greyOf(img, q); if (dk > 1) { stray++; strayMax = Math.max(strayMax, dk); } continue; }
      const part = names[fid[q] - 1]; if (!part || !(ufid[q] === 0 || ufid[q] === 255)) continue; const a = Pn(name).opacity && Pn(name).opacity[part]; if (a == null) continue;
      { const xq = q % W, yq = (q - xq) / W; let nearPart = false; for (let dy = -2; dy <= 2 && !nearPart; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = xq + dx, yy = yq + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= Hh) continue; const u = ufid[yy * W + xx]; if (u !== 0 && u !== 255) { nearPart = true; break; } } if (nearPart) continue; } // 2 px clear of the part beneath: its edge rim is geometry, not the puff
      const o = q * 4, src = [0, 1, 2].map((j) => UNLINv(LINv(images[name].data[o + j]) * k)), want = UNLINv(lumOfEnc([0, 1, 2].map((j) => paper[j] * (1 - a) + src[j] * a)));
      fz++; ferr += Math.abs(greyOf(img, q) - want); dks.push(want - greyOf(img, q));
    }
    dks.sort((x, y) => x - y); fdark = dks.length ? dks[Math.floor(dks.length * 0.99)] : 0; const fmax = dks.length ? dks[dks.length - 1] : 0; // the very worst pixels are the id pass's un-antialiased rim
    allRows.push({ name, fadedWorstDarkerPx: +fmax.toFixed(1), bare, stray, strayMax: +strayMax.toFixed(1), fadedOnlyPx: fz, fadedMeanErr: fz ? +(ferr / fz).toFixed(2) : null, fadedWorstDarker: +fdark.toFixed(1) });
    if (!(stray <= bare * 0.002 + 5)) bad.push(name + ": painted on bare ground: " + stray + " of " + bare + " pixels, up to " + strayMax.toFixed(0) + " grey darker than paper");
    if (fz > 100 && !(ferr / fz < 8 && fdark < 30)) bad.push(name + ": faded-only pixels off the alpha blend: mean error " + (ferr / fz).toFixed(2) + ", 99th-percentile darker " + fdark.toFixed(1) + " (worst pixel " + fmax.toFixed(1) + ")"); // band quantisation of a shaded sphere (8 tone regions) is ~20 grey at the 99th; the blob defect is 100+
  }
  res.__bad = bad; console.log("under-puff tone continuity:", JSON.stringify(under), "opaque puffs painted as rendered:", JSON.stringify(opq));
  console.log("whole-frame bare-ground and faded-only checks, all", allRows.length, "poses:", JSON.stringify(allRows.map((r) => [r.name, r.stray, r.fadedMeanErr, r.fadedWorstDarker])));
  res.__frames = allRows; assert.deepEqual(bad, [], "whole-frame checks: " + bad.join(" | "));
}
// composite strip of the painted play frames' puffs for the evidence folder
const names = Object.keys(f.poses).filter((n) => /^play-/.test(n)); const sw = Math.floor(W / 2), strip = new Float32Array(sw * names.length * Hh * 3);
names.forEach((n, i) => { const im = paint(dwg(n).shapes); for (let y = 0; y < Hh; y++) for (let x = 0; x < sw; x++) for (let j = 0; j < 3; j++) strip[(y * sw * names.length + i * sw + x) * 3 + j] = im.rgb[(y * W + x + Math.floor(W / 4)) * 3 + j]; });
writeFileSync(join(evid, "painted-play-frames.png"), png(sw * names.length, Hh, toRgba({ w: sw * names.length, h: Hh, rgb: strip })));
writeFileSync(join(evid, "live-check.json"), JSON.stringify({ fits: { offsetPerMm: fits.offsetPerMm, predicted: fits.predicted, cos: fits.measuredAgrees, ratio: fits.ratioToModel, r2: fits.linearity, sigma0: fits.sigma0, sigmaPerMm: fits.sigmaPerMm, peak0: fits.peak0, peakPerMm: fits.peakPerMm }, shadows: Object.fromEntries(Object.entries(res).filter(([k]) => !k.startsWith("__"))), frames: res.__frames, hoverIdleShift: dd, cos: cosv, puffs: rows, notes: f.notes }, null, 1));
console.log("live check passed");
