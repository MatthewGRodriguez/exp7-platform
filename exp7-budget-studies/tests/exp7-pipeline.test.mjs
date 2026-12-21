// Unit checks for the pipeline block (d20, box and generic parts kinds) in exp7-workflow.html (node tests/exp7-pipeline.test.mjs). No apps, no network.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import zlib from "node:zlib";
import vm from "node:vm";
const html = readFileSync(process.argv[2] || new URL("./exp7-workflow.html", import.meta.url), "utf8");
const block = (re, what) => { const m = html.match(re); if (!m) throw new Error("no " + what); return m[1]; };
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(block(/<script id="exp7-pipeline">\n([\s\S]*?)<\/script>/, "exp7-pipeline block"), ctx);
const P = ctx.window.Exp7Pipeline;
const bridge = block(/^<script type="text\/plain" data-exp7-bridge>\n([\s\S]*?)^<\/script>/m, "bridge block");
const decodePng = new Function("zlib", "Buffer", bridge.match(/function decodePng[\s\S]*?\n}\n/)[0] + "; return decodePng;")(zlib, Buffer);
const ex = JSON.parse(readFileSync(new URL("./exp7-d20-example-spec.json", import.meta.url), "utf8"));
const clone = () => JSON.parse(JSON.stringify(ex));
let n = 0; const t = (name, f) => { if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return; f(); n++; console.log("ok", name); }; // ONLY=<regexp> runs the matching checks
const g = P.icosa(ex.object.edgeMm), nums = P.numbering(g);

/* ---- shadow-catcher fixtures, and a painter for the draw plan (pixels, not shape counts) ---- */
const LINv = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const UNLINv = (v) => 255 * (v <= 0.0031308 ? Math.max(0, v) * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lumOfEnc = (c) => 0.2126 * LINv(c[0]) + 0.7152 * LINv(c[1]) + 0.0722 * LINv(c[2]);
// a soft shadow on a 230-grey ground: a box-shaped shadow, a logistic edge, shifted along the light by the model's px/mm times the lift
// (times o.gain: a finite light shifts a bit more than a distant one), wider and a little lighter the higher the lift
function softCatchers(L, S, o = {}) {
  const W = S.cam.renderW, H = S.cam.renderH, sc = L.render.scale, pr = P.object.shadowModel(L, S).offsetPerMm, out = {};
  const xa = W * 0.3, xb = W * 0.7, ya = H * 0.5, yb = H * 0.8, g = LINv(230);
  S.P.forEach((p) => {
    if (p.hidden) return;
    const lift = p.liftMm || 0, k = (o.sign == null ? 1 : o.sign) * (o.gain == null ? 1.15 : o.gain) * (o.shift ? o.shift(lift) : lift) * sc, dx = pr[0] * k, dy = pr[1] * k;
    const sig = o.sigma ? o.sigma(lift) : 5 + 4 * lift, peak = o.peak ? o.peak(lift) : 0.5 - 0.02 * lift, d = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dd = Math.min(x + 0.5 - (xa + dx), xb + dx - x - 0.5, y + 0.5 - (ya + dy), yb + dy - y - 0.5), sh = o.none ? 0 : peak / (1 + Math.exp(-dd / sig)), v = Math.round(UNLINv(g * (1 - sh))), q = (y * W + x) * 4;
      d[q] = d[q + 1] = d[q + 2] = v; d[q + 3] = 255;
    }
    out[p.name] = { w: W, h: H, data: d };
  });
  return out;
}
// shapes (plan form: anchors/holes of {p}, fill hex, alpha, gradient with stops 0..100) -> polygons with a colour, painted over bg in encoded space
function planToPaint(shapes) {
  return shapes.map((s) => ({ polys: [s.anchors.map((a) => a.p)].concat((s.holes || []).map((h) => h.map((a) => a.p))), fill: s.fill ? hexToRgb(s.fill) : null, alpha: s.alpha == null ? 1 : s.alpha,
    gradient: s.gradient ? { from: s.gradient.from, to: s.gradient.to, stops: s.gradient.stops.map((t) => ({ at: t.location / 100, c: hexToRgb(t.color), a: t.opacity / 100 })) } : null }));
}
function paintShapes(items, W, H, sc, bg) {
  const rgb = new Float32Array(W * H * 3); for (let q = 0; q < W * H; q++) { rgb[q * 3] = bg[0]; rgb[q * 3 + 1] = bg[1]; rgb[q * 3 + 2] = bg[2]; }
  items.forEach((it) => {
    const E = []; let y0 = 1e9, y1 = -1e9;
    it.polys.forEach((P2) => P2.forEach((a, i) => { const b = P2[(i + 1) % P2.length]; E.push([a[0] * sc, a[1] * sc, b[0] * sc, b[1] * sc]); y0 = Math.min(y0, a[1] * sc); y1 = Math.max(y1, a[1] * sc); }));
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
      const yc = y + 0.5, xs = [];
      E.forEach((e) => { if ((e[1] <= yc) !== (e[3] <= yc)) xs.push(e[0] + (yc - e[1]) * (e[2] - e[0]) / (e[3] - e[1])); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(W - 1, Math.ceil(xs[i + 1] - 0.5) - 1); x++) {
        let c = it.fill, a = it.alpha;
        if (it.gradient) {
          const gd = it.gradient, vx = (gd.to[0] - gd.from[0]) * sc, vy = (gd.to[1] - gd.from[1]) * sc, t = Math.max(0, Math.min(1, ((x + 0.5 - gd.from[0] * sc) * vx + (yc - gd.from[1] * sc) * vy) / Math.max(1e-9, vx * vx + vy * vy)));
          let k = 0; while (k < gd.stops.length - 2 && t > gd.stops[k + 1].at) k++;
          const s0 = gd.stops[k], s1 = gd.stops[k + 1], u = Math.max(0, Math.min(1, (t - s0.at) / Math.max(1e-9, s1.at - s0.at)));
          c = [0, 1, 2].map((j) => s0.c[j] + (s1.c[j] - s0.c[j]) * u); a = s0.a + (s1.a - s0.a) * u;
        }
        const q = (y * W + x) * 3; for (let j = 0; j < 3; j++) rgb[q + j] = rgb[q + j] * (1 - a) + c[j] * a;
      }
    }
  });
  return { w: W, h: H, rgb };
}
const greyOf = (img, q) => UNLINv(lumOfEnc([img.rgb[q * 3], img.rgb[q * 3 + 1], img.rgb[q * 3 + 2]]));
// what DesignCraft keeps for a drawing run through dcSteps, then read back by dcToArtSvg (the compiler's subset): returns the SVG's paint items
function viaDesignCraft(drawing, w, h) {
  const st = P.dcSteps({ w, h, drawings: [drawing] }), rgb01 = (hex) => { const c = hexToRgb(hex); return { model: "rgb", r: c[0] / 255, g: c[1] / 255, b: c[2] / 255 }; };
  const swatches = [{ name: "[None]", value: { kind: "none" } }].concat(st.swatches.map((s) => ({ name: s.params.name, value: { kind: "color", color: rgb01(s.params.color) } }))), items = [];
  let gn = 0;
  st.roles.forEach((role, ri) => {
    let cur = null;
    st.batches[role].forEach((step) => {
      const q = step.params;
      if (step.command === "path.create") { cur = { id: items.length + 1, layer: ri + 1, shape: "path", path: { subpaths: [{ anchors: q.anchors, closed: true }] }, fill: { swatch: "[None]" }, stroke: { swatch: "[None]" }, opacity: 1 }; items.push(cur); }
      else if (step.command === P.DC_COMPOUND) { cur = { id: items.length + 1, layer: ri + 1, shape: "path", path: { subpaths: q.paths.map((A) => ({ anchors: A, closed: true })) }, fill: { swatch: "[None]" }, stroke: { swatch: "[None]" }, opacity: 1 }; items.push(cur); }
      else if (step.command === "object.fill") cur.fill = q.swatch === "[None]" ? { swatch: "[None]" } : { swatch: q.swatch, tint: 1 };
      else if (step.command === "object.stroke") cur.stroke = q.swatch === "[None]" ? { swatch: "[None]" } : { swatch: q.swatch, weight: q.weight, align: "center" };
      else if (step.command === "object.opacity") cur.opacity = q.opacity;
      else if (step.command === "object.gradient") { const name = "G" + (++gn); swatches.push({ name, value: { kind: "gradient", gradient: { kind: "Linear", stops: q.stops.map((t) => ({ offset: t.location / 100, color: rgb01(t.color), opacity: t.opacity / 100, midpoint: 0.5 })) } } }); cur.fill = { swatch: name, tint: 1, gradientVector: [q.from[0], q.from[1], q.to[0], q.to[1]] }; }
      else throw new Error("unmocked DesignCraft step " + step.command);
    });
  });
  const doc = { swatches, layers: P.ROLES.map((r, i) => ({ id: i + 1, name: r })), spreads: [{ pages: [{ width: w, height: h, x: 0, y: 0 }], items }] };
  const svg = P.dcToArtSvg(doc, ["x"]).svg, grads = {};
  [...svg.matchAll(/<linearGradient id="(g\d+)" gradientUnits="userSpaceOnUse" x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)">(.*?)<\/linearGradient>/g)].forEach((m) => {
    grads[m[1]] = { from: [+m[2], +m[3]], to: [+m[4], +m[5]], stops: [...m[6].matchAll(/<stop offset="([-\d.]+)" stop-color="#([0-9A-F]{6})" stop-opacity="([-\d.]+)"\/>/g)].map((t) => ({ at: +t[1], c: hexToRgb("#" + t[2]), a: +t[3] })) };
  });
  return [...svg.matchAll(/<path d="([^"]*)" fill="([^"]*)"\/>/g)].map((m) => {
    const polys = m[1].split("M").slice(1).map((sub) => [...sub.matchAll(/([-\d.]+) ([-\d.]+)/g)].map((v) => [+v[1], +v[2]]));
    if (/\sC/.test(m[1])) throw new Error("curves are not painted by this test painter");
    const f = m[2]; if (f.startsWith("url(#")) return { polys, fill: null, alpha: 1, gradient: grads[f.slice(5, -1)] };
    return { polys, fill: hexToRgb(f), alpha: f.length === 9 ? parseInt(f.slice(7, 9), 16) / 255 : 1, gradient: null };
  });
}

t("example spec is valid", () => { const r = P.validate(ex); assert.deepEqual(JSON.parse(JSON.stringify(r.errors || [])), []); assert.ok(r.ok); });
t("spec: unknown key fails; press over 120 ms fails", () => { const s = clone(); s.extra = 1; assert.match(P.validate(s).errors.join(), /extra/); const u = clone(); u.timing.pressMs = 200; assert.match(P.validate(u).errors.join(), /pressMs/); });
t("icosahedron: 20 faces, 30 edges, 12 vertices, exact volume", () => {
  assert.equal(g.F.length, 20); assert.equal(g.V.length, 12);
  const E = new Set(); g.F.forEach((f) => [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => E.add(Math.min(f[a], f[b]) + "-" + Math.max(f[a], f[b])))); assert.equal(E.size, 30);
  assert.ok(Math.abs(g.volume - 5 / 12 * (3 + Math.sqrt(5)) * g.a ** 3) < 1e-9);
});
t("d20 numbering: 1..20 once, opposite faces sum to 21", () => { assert.deepEqual([...nums].sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1)); assert.deepEqual(JSON.parse(JSON.stringify(P.checkNumbering(g, nums))), []); });
t("a wrong numbering is caught", () => { const w = [...nums]; [w[0], w[1]] = [w[1], w[0]]; assert.ok(P.checkNumbering(g, w).length > 0); });
t("settled pose for every number is a rotation with that face up and one silhouette", () => {
  const R20 = P.settledRotation(ex, g, nums, 20), near = (A, B) => A.every((a) => B.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-9));
  for (let k = 1; k <= 20; k++) {
    const R = P.settledRotation(ex, g, nums, k); assert.ok(P.isRotation(R, 1e-9));
    let best = -1, bz = -9; g.N.forEach((nn, q) => { const z = P.mv3(R, nn)[2]; if (z > bz) { bz = z; best = q; } }); assert.equal(nums[best], k); assert.ok(bz > 0.999999);
    assert.ok(near(g.V.map((v) => P.mv3(R, v)), g.V.map((v) => P.mv3(R20, v))));
  }
});
t("parameters file: one light, 85 mm, frustum under 3%, 18 poses", () => {
  const p = P.params(ex); assert.equal(p.light.type, "AREA"); assert.equal(p.camera.focalMm, 85); assert.ok(p.frustum.chosenOk); assert.equal(p.poses.length, 18);
  assert.ok(p.frustum.shortestUnder3pct <= 85); assert.ok(p.light.powerW > 1 && p.light.powerW < 10);
});
t("perspective check passes on its own projection and fails at 24 mm", () => {
  const cam = P.camera(ex, g), poses = P.poses(ex, g, nums), sc = ex.render.scale, bl = { poses: {} };
  poses.forEach((p) => { bl.poses[p.name] = { verts: P.worldVerts(g, p).map((v) => P.project(cam, v).slice(0, 2).map((x) => x * sc)) }; });
  assert.ok(P.perspectiveCheck(ex, bl, { tolPx: 1 }).ok); assert.equal(P.perspectiveCheck(ex, bl, { focalMm: 24, tolPx: 1 }).ok, false);
});
t("numeral layout: 10 visible slots per result, same places for every result, every number shows on its settled face", () => {
  const L = P.numeralLayout(ex), a = L.byResult.settled[20];
  assert.equal(a.length, 10);
  for (let k = 1; k <= 20; k++) { const s = L.byResult.settled[k]; assert.equal(s.length, 10); s.forEach((x, i) => assert.ok(Math.hypot(x.m[4] - a[i].m[4], x.m[5] - a[i].m[5]) < 1e-6)); assert.ok(s.some((x) => x.number === k)); }
  assert.equal(Object.keys(L.fixed).length, ex.poses.tumbleFrames);
});
t("state table: valid, click path <= 120 ms; a slow press is caught", () => {
  const s = P.stateTable(ex); assert.deepEqual(JSON.parse(JSON.stringify(P.checkStateTable(s.json))), []);
  s.json.transitions.find((x) => x.event === "pointerdown").ms = 200; assert.ok(P.checkStateTable(s.json).length > 0);
  assert.match(s.mermaid, /^stateDiagram-v2/);
});
t("roll: 1..20 from getRandomValues without bias; no crypto fails", () => {
  let x = 7; const c = { getRandomValues(a) { for (let i = 0; i < a.length; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; a[i] = x; } return a; } };
  const h = new Array(21).fill(0); for (let i = 0; i < 20000; i++) h[P.rollNumber(c)]++;
  assert.equal(h[0], 0); for (let k = 1; k <= 20; k++) assert.ok(h[k] > 800 && h[k] < 1200, "face " + k + " " + h[k]);
  assert.throws(() => P.rollNumber({}), /getRandomValues/);
});
t("bridge PNG decoder reads RGB and RGBA with every filter", () => {
  const crc = (b) => { let c, t = []; for (let k = 0; k < 256; k++) { c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[k] = c >>> 0; } c = 0xffffffff; for (const v of b) c = t[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty, "latin1"), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  for (const ch of [3, 4]) {
    const w = 5, h = 5, raw = [], px = (x, y) => [x * 40, y * 50, (x * y * 9) & 255, 200].slice(0, ch);
    for (let y = 0; y < h; y++) { raw.push(0); for (let x = 0; x < w; x++) raw.push(...px(x, y)); }   // filter 0 rows, then encode each row with filter y % 5
    const st = w * ch, enc = [];
    for (let y = 0; y < h; y++) { const f = y % 5, cur = raw.slice(y * (st + 1) + 1, (y + 1) * (st + 1)), prev = y ? raw.slice((y - 1) * (st + 1) + 1, y * (st + 1)) : new Array(st).fill(0); enc.push(f);
      for (let i = 0; i < st; i++) { const a = i >= ch ? cur[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0; let pr = 0;
        if (f === 1) pr = a; else if (f === 2) pr = b; else if (f === 3) pr = (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        enc.push((cur[i] - pr) & 255); } }
    const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = ch === 4 ? 6 : 2;
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(Buffer.from(enc))), chunk("IEND", Buffer.alloc(0))]);
    const d = decodePng(png); assert.equal(d.w, 5);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, want = px(x, y); assert.deepEqual([...d.rgba.subarray(o, o + ch)], want); if (ch === 3) assert.equal(d.rgba[o + 3], 255); }
  }
  assert.throws(() => decodePng(Buffer.from("not a png at all")), /not a PNG/);
});
t("art SVG reader: rgb paths, alpha fills, per-object gradients; CMYK and effects fail", () => {
  const doc = { layers: [{ id: 9, name: "body" }, { id: 10, name: "sheen" }], swatches: [{ name: "[None]", value: { kind: "none" } }, { name: "cA", value: { kind: "color", color: { model: "rgb", r: 0.5, g: 0.25, b: 1 } } },
    { name: "Gradient", value: { kind: "gradient", gradient: { kind: "Linear", stops: [{ offset: 0, color: { model: "rgb", r: 1, g: 1, b: 1 }, opacity: 0, midpoint: 0.5 }, { offset: 1, color: { model: "rgb", r: 1, g: 1, b: 1 }, opacity: 0.33, midpoint: 0.5 }] } } },
    { name: "[Black]", value: { kind: "color", color: { model: "cmyk", c: 0, m: 0, y: 0, k: 1 } } }],
    spreads: [{ pages: [{ width: 100, height: 100, x: 0 }], items: [
      { id: 1, layer: 9, shape: "path", path: { subpaths: [{ anchors: [{ p: [5, 5] }, { p: [60, 5] }, { p: [30, 40] }], closed: true }] }, xf: [1, 0, 0, 1, 0, 0], fill: { swatch: "cA", tint: 1 }, stroke: { swatch: "[None]" }, opacity: 0.25, blend: "Normal", effects: { feather: 0 } },
      { id: 2, layer: 10, shape: "path", path: { subpaths: [{ anchors: [{ p: [10, 10] }, { p: [90, 10] }, { p: [50, 80] }], closed: true }] }, xf: [1, 0, 0, 1, 0, 0], fill: { swatch: "Gradient", tint: 1, gradientVector: [10, 10, 50, 80] }, stroke: { swatch: "[None]" }, opacity: 1, blend: "Normal" }] }] };
  const r = P.dcToArtSvg(doc, ["d"]);
  assert.match(r.svg, /fill="#8040FF40"/); assert.match(r.svg, /<linearGradient id="g1" gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="50" y2="80">/); assert.deepEqual(JSON.parse(JSON.stringify(r.counts.d)), { shadow: 0, body: 1, sheen: 1, rim: 0 });
  const bad = JSON.parse(JSON.stringify(doc)); bad.spreads[0].items[0].stroke = { swatch: "[Black]", weight: 1, align: "center" }; bad.spreads[0].items[0].opacity = 1; assert.throws(() => P.dcToArtSvg(bad, ["d"]), /cmyk/);
  const fx = JSON.parse(JSON.stringify(doc)); fx.spreads[0].items[0].effects = { dropShadow: { on: true } }; assert.throws(() => P.dcToArtSvg(fx, ["d"]), /effect/);
});
t("bridge: gates approve only from a trusted page click; Blender job template is fixed", () => {
  assert.match(bridge, /if \(msg\.trusted !== true\)/); assert.match(bridge, /"pipeline\.blender_job": \{/); assert.match(bridge, /timeoutMs: 900000/);
  assert.match(bridge, /const BLENDER_JOB_PY = "# exp7 pipeline Blender job/); assert.match(bridge, /def run_parts\(\)/); assert.match(bridge, /geometry\.objFile/); assert.doesNotMatch(bridge, /name === "gate\.approve"/);
});

// ---------- box kind ----------
const bx = JSON.parse(readFileSync(new URL("./exp7-box-example-spec.json", import.meta.url), "utf8"));
const bclone = () => JSON.parse(JSON.stringify(bx));
t("box example spec is valid; d20 still valid", () => { assert.deepEqual(JSON.parse(JSON.stringify(P.validate(bx).errors)), []); assert.ok(P.validate(ex).ok); });
t("box spec: short-first order, meeting short flaps, unknown kind fail", () => {
  const a = bclone(); a.poses.order = "short-then-long"; assert.match(P.validate(a).errors.join(), /long-then-short/);
  const b = bclone(); b.object.lengthMm = b.object.widthMm; assert.match(P.validate(b).errors.join(), /must not meet/);
  const c = bclone(); c.object.kind = "cube"; assert.match(P.validate(c).errors.join(), /object\.kind/);
});
t("box geometry: 7 bodies, body 14 faces, exact body volume, faces cover every part", () => {
  const G = P.object.boxGeo(bx), o = bx.object, L = o.lengthMm, W = o.widthMm, H = o.heightMm, w = o.wallMm;
  assert.deepEqual(JSON.parse(JSON.stringify(G.parts.map((p) => p.id))), ["Body", "FlapXp", "FlapXn", "FlapYp", "FlapYn", "TapeYp", "TapeYn"]);
  assert.equal(G.faces.filter((f) => f.part === "Body").length, 14);
  assert.ok(Math.abs(G.bodyVolumeMm3 - (L * W * (H - w) - (L - 2 * w) * (W - 2 * w) * (H - 2 * w) - 2 * w * (W - 2 * w) * w)) < 1e-6);
  G.parts.filter((p) => p.id !== "Body").forEach((p) => assert.equal(G.faces.filter((f) => f.part === p.id).length, 6));
});
t("box compiles to the generic model: 4 hinge rotations on one toggle timeline, tape parented to its flap", () => {
  const M = P.object.compile(bx); assert.equal(M.kind, "box"); assert.equal(M.toggle, true); assert.equal(M.motions.length, 4);
  assert.equal(M.G.parts.find((p) => p.id === "TapeYp").parent, "FlapYp");
  const S = P.object.setup(bx), pose = (n) => S.P.find((p) => p.name === n), O = bx.poses.openDeg;
  // flaps go up (centroid rises) and the tape moves with its flap
  ["FlapXp", "FlapYp"].forEach((id) => { const p = M.G.parts.find((q) => q.id === id), c = p.V.reduce((a, v) => a.map((x, k) => x + v[k] / p.V.length), [0, 0, 0]); assert.ok(P.object.world(S.M, id, pose("end"), c)[2] > c[2] + 20, id + " up when open"); });
  const tp = M.G.parts.find((p) => p.id === "TapeYp"), v = tp.V[0], a = P.object.world(S.M, "TapeYp", pose("end"), v), fp = M.G.parts.find((p) => p.id === "FlapYp");
  const R = P.object.rotAxis(fp.axis, O), b = R.map((x) => x); const q = P.mv3(b, [v[0] - fp.pivot[0], v[1] - fp.pivot[1], v[2] - fp.pivot[2]]);
  assert.ok(Math.hypot(a[0] - q[0] - fp.pivot[0], a[1] - q[1] - fp.pivot[1], a[2] - q[2] - fp.pivot[2]) < 1e-9, "tape follows its flap");
});
t("box opening: long flaps lead, short follow, overshoot then settle at openDeg", () => {
  const M = P.object.compile(bx), T = M.timelineMs, ang = (id, u) => P.object.motionValue(M.motions.find((m) => m.part === id), u * T), O = bx.poses.openDeg;
  assert.equal(ang("FlapYp", 0), 0); assert.equal(ang("FlapXp", 0.3), 0); assert.ok(ang("FlapYp", 0.3) > 30);
  assert.ok(Math.abs(ang("FlapYp", 1) - O) < 1e-9 && Math.abs(ang("FlapXp", 1) - O) < 1e-9);
  let mx = 0; for (let u = 0; u <= 1; u += 0.01) mx = Math.max(mx, ang("FlapXp", u)); assert.ok(Math.abs(mx - O - bx.poses.overshootDeg) < 0.05);
  const names = P.object.setup(bx).P.map((p) => p.name); assert.equal(names.filter((n) => /^play-/.test(n)).length, bx.poses.openFrames); ["idle", "hover", "pressed", "end", "end-hover", "end-pressed", "ground"].forEach((n) => assert.ok(names.includes(n)));
});
t("box params: SolidCraft plan expects every body; hinge tests land on the analytic bbox; id colours distinct; matrices per pose", () => {
  const prm = P.object.params(bx), sp = P.object.solidPlan(prm);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(sp.expect).sort())), JSON.parse(JSON.stringify(prm.geometry.parts.map((p) => p.id).sort()))); assert.equal(sp.tests.length, 4);
  const seen = new Set(prm.idColors.map((c) => c.join(","))); assert.equal(seen.size, prm.idColors.length);
  assert.equal(prm.geometry.objFile, "object.obj"); assert.ok(prm.frustum.chosenOk); assert.equal(prm.kind, "object");
  prm.poses.forEach((p) => assert.equal(Object.keys(p.matrices).sort().join(), prm.geometry.parts.map((q) => q.id).sort().join()));
});
t("box state table: click path within 120 ms, open and close both reachable", () => {
  const st = P.object.stateTable(bx).json; assert.deepEqual(JSON.parse(JSON.stringify(P.checkStateTable(st))), []);
  assert.ok(st.transitions.some((x) => x.from === "pressed" && x.to === "playing")); assert.ok(st.transitions.some((x) => x.from === "endPressed" && x.to === "reversing"));
});
t("face-id decoding: exact and dithered colours map back; strange colours are counted", () => {
  const codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)], d = new Uint8Array([...codes[1], 255, codes[2][0] + 1, codes[2][1] - 1, codes[2][2], 255, 1, 1, 1, 255, 250, 5, 250, 255]);
  const r = P.object.decodeIds({ w: 4, h: 1, data: d }, codes); assert.deepEqual(Array.from(r.fid), [1, 2, 0, 255]); assert.equal(r.unknown, 1);
});

// ---------- generic parts kind: any rigid parts + motions ----------
const OS = Object.fromEntries(["pyramid", "tin", "lamp", "plunger"].map((k) => [k, JSON.parse(readFileSync(new URL("./exp7-object-specs/" + k + ".json", import.meta.url), "utf8"))]));
t("object example specs (pyramid spin, tin lid lift + twist, lamp arm + shade chain) are valid", () => { Object.entries(OS).forEach(([k, s]) => assert.deepEqual(JSON.parse(JSON.stringify(P.validate(s).errors)), [], k)); });
t("convex parts: exact counts and volumes (pyramid F5/E8/V5, b^2 h/3; 24-gon cylinder F26/E72/V48)", () => {
  const py = P.object.compile(OS.pyramid).G.parts[0], pr = OS.pyramid.object.parts[0].primitive;
  assert.deepEqual([py.faces, py.edges, py.vertices], [5, 8, 5]); assert.ok(Math.abs(py.volumeMm3 - pr.sideMm * pr.sideMm * pr.heightMm / 3) < 1e-6);
  const can = P.object.compile(OS.tin).G.parts[0], r = 50, h = 90; assert.deepEqual([can.faces, can.edges, can.vertices], [26, 72, 48]);
  assert.ok(Math.abs(can.volumeMm3 - 0.5 * 24 * r * r * Math.sin(2 * Math.PI / 24) * h) < 1e-6);
  const shade = P.object.compile(OS.lamp).G.parts.find((p) => p.id === "Shade"); assert.deepEqual([shade.faces, shade.edges, shade.vertices], [10, 24, 16]);
});
t("bad meshes fail alone: non-convex, open, non-planar, unknown parent, toggle-less translate", () => {
  const nc = JSON.parse(JSON.stringify(OS.lamp)); nc.object.parts[3].mesh.vertices[0][2] += 60; assert.match(P.validate(nc).errors.join(), /not (convex|planar)/);
  const op = JSON.parse(JSON.stringify(OS.lamp)); op.object.parts[3].mesh.faces.pop(); assert.match(P.validate(op).errors.join(), /not closed/);
  const pa = JSON.parse(JSON.stringify(OS.lamp)); pa.object.parts[3].parent = "Nope"; assert.match(P.validate(pa).errors.join(), /no part Nope/);
  const tr = JSON.parse(JSON.stringify(OS.tin)); tr.motions.forEach((m) => delete m.toggle); delete tr.card.buttonEnd; assert.match(P.validate(tr).errors.join(), /must end where it started/);
  const lp = JSON.parse(JSON.stringify(OS.pyramid)); lp.motions[0].loop = true; assert.match(P.validate(lp).errors.join(), /interrupt/);
});
t("motions: pyramid spin is a whole turn eased in-out; lamp shade rides its arm (parent chain) and peeks on hover", () => {
  const S = P.object.setup(OS.pyramid), sp = S.M.motions[0]; assert.equal(P.object.motionValue(sp, 0), 0); assert.ok(Math.abs(P.object.motionValue(sp, 450) - 180) < 1e-9); assert.equal(P.object.motionValue(sp, 900), 360);
  assert.equal(S.P.filter((p) => p.kind === "frame").length, 12); assert.ok(!S.P.some((p) => p.name === "end"));
  const L = P.object.setup(OS.lamp), pose = (n) => L.P.find((p) => p.name === n), tip = [124, 0, 118];
  const a0 = P.object.world(L.M, "Shade", pose("idle"), tip), a1 = P.object.world(L.M, "Shade", pose("end"), tip), h = P.object.world(L.M, "Shade", pose("hover"), [150, 0, 118]);
  assert.ok(a1[2] > a0[2] + 40, "raised arm lifts the shade"); assert.ok(Math.abs(h[1]) > 1, "hover peek turns the shade about Z");
  const tin = P.object.setup(OS.tin), lid = P.object.world(tin.M, "Lid", tin.P.find((p) => p.name === "end"), [53, 0, 90]); assert.ok(Math.abs(lid[2] - 135) < 1e-9);
});
t("object params, SolidCraft plans and state tables for every example", () => {
  Object.entries(OS).forEach(([k, s]) => {
    const prm = P.object.params(s), sp = P.object.solidPlan(prm), st = P.object.stateTable(s).json;
    assert.ok(prm.frustum.chosenOk, k + " lens"); assert.ok(prm.framing.ok, k + " framing " + JSON.stringify(prm.framing)); assert.deepEqual(JSON.parse(JSON.stringify(P.checkStateTable(st))), [], k);
    assert.ok(sp.steps.filter((x) => x.command === "solid.split_body").length === prm.geometry.parts.reduce((a, p) => a + p.faces, 0), k + " one split per face plane");
  });
  assert.ok(P.object.stateTable(OS.pyramid).json.states.queued, "pyramid queues a click while spinning");
});
t("press trigger: down plays from -> to and holds, release plays back with its own timing (generic, any part)", () => {
  const s = OS.plunger, M = P.object.compile(s), poses = P.object.poses(M), names = poses.map((p) => p.name);
  assert.equal(M.mode, "press"); assert.equal(M.timelineMs, 260); assert.equal(M.releaseMs, 360);
  assert.ok(!names.includes("pressed"), "no click squish pose in press mode"); assert.ok(names.includes("end"));
  assert.equal(names.filter((n) => /^play-/.test(n)).length, 8); assert.equal(names.filter((n) => /^back-/.test(n)).length, 8);
  const push = M.motions.find((m) => m.id === "push");
  assert.equal(P.object.releaseValue(push, 0), -16); assert.equal(P.object.releaseValue(push, 360), 0);
  assert.ok(Math.max(...poses.filter((p) => /^back-/.test(p.name)).map((p) => p.values.push)) > 1.5, "release overshoot springs past rest");
  assert.ok(poses.filter((p) => /^play-/.test(p.name)).every((p) => p.values.push <= 0 && p.values.push >= -16), "no overshoot on the way down (none set)");
  const st = P.object.stateTable(s).json; assert.deepEqual(Object.keys(st.states).join(), "idle,hover,pressing,held,releasing");
  assert.ok(st.transitions.some((x) => x.from === "pressing" && x.to === "releasing" && /pointerleave/.test(x.event)), "leaving while pressed releases");
  assert.ok(st.transitions.some((x) => x.from === "releasing" && x.to === "pressing"), "pressing again while it returns picks up");
  const bad = (f) => { const c = JSON.parse(JSON.stringify(s)); f(c); return P.validate(c).errors.join(); };
  assert.match(bad((c) => { c.motions[0].toggle = true; }), /no toggle or loop/);
  assert.match(bad((c) => { c.motions[0].to = 0; }), /must move/);
  assert.match(bad((c) => { c.motions[0].release.easing = "bounce"; }), /release\.easing/);
  assert.match(bad((c) => { c.motions.push({ id: "spin", trigger: "click", part: "Base", kind: "rotate", axis: [0, 0, 1], from: 0, to: 360, durationMs: 300, easing: "linear" }); }), /exclude each other/);
  assert.match(bad((c) => { c.interaction.interrupt = "queue"; }), /ignore for press/);
  assert.match(bad((c) => { delete c.card.resultBusyBack; }), /resultBusyBack/);
  assert.match(bad((c) => { c.motions[1].trigger = "click"; c.motions[1].release = { durationMs: 100, easing: "linear" }; }), /only a press motion has a release/);
  const prm = P.object.params(s); assert.equal(prm.timeline.mode, "press"); assert.equal(prm.timeline.releaseFrameMs, 40);
});

t("free path: authored parts need bounds + authoring; the lever spec is valid; params carry a per-part id pass", () => {
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8"));
  const v = P.object.validate(L); assert.deepEqual(JSON.parse(JSON.stringify(v.errors)), []);
  const bad = (f) => { const c = JSON.parse(JSON.stringify(L)); f(c); return P.object.validate(c).errors.join(" | "); };
  assert.match(bad((c) => { delete c.authoring; }), /needs spec.authoring/);
  assert.match(bad((c) => { c.authoring.look = "../look.py"; }), /authoring.look/);
  assert.match(bad((c) => { c.authoring.solid = "authored/x.py"; }), /authoring.solid/);
  assert.match(bad((c) => { c.object.parts[0].primitive = { type: "box", sizeMm: [1, 1, 1] }; }), /exactly one of primitive, mesh or boundsMm/);
  assert.match(bad((c) => { c.object.parts[0].boundsMm.max[2] = 0.5; }), /each axis 1..2000/);
  assert.match(bad((c) => { c.authoring.toneBands = 9; }), /toneBands/);
  const prm = P.object.params(L);
  assert.equal(prm.geometry.idMode, "part"); assert.equal(prm.idColors.length, 3); assert.equal(prm.geometry.authoring.look, "authored/look.py");
  assert.ok(prm.framing.ok); assert.equal(P.object.solidPlan(prm).steps.length, 0);
  // the plunger with an authoring block keeps its primitive recipe for its parts and drops the formula checks to structural ones
  const pl = JSON.parse(JSON.stringify(OS.plunger)); pl.authoring = { solid: "authored/solidcraft.json", look: "authored/look.py" };
  const pp = P.object.params(pl); assert.equal(pp.geometry.idMode, "part"); assert.ok(P.object.solidPlan(pp).steps.length > 0); assert.equal(P.object.solidPlan(pp).hinges.length, 0);
});
t("free path: structural solid checks (names, closed, one piece, inside and filling the bounds, hinge on its part)", () => {
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8")), prm = P.object.params(L);
  const good = { bodies: [
    { name: "Plate", closed: true, kernel: { shells: 1 }, volume_mm3: 54788, faces: 10, bbox: { min: [-20, -10, 0], max: [20, 0, 140] } },
    { name: "Lever", closed: true, kernel: { shells: 1 }, volume_mm3: 23313, faces: 7, bbox: { min: [-9, -43.5, 76.5], max: [120.5, -10, 104] } }] };
  const ok = P.object.freeCheck(prm, good); assert.ok(ok.ok, ok.bad.join("; ")); assert.equal(ok.pivots.length, 1);
  const tweak = (f) => { const m = JSON.parse(JSON.stringify(good)); f(m); return P.object.freeCheck(prm, m).bad.join(" | "); };
  assert.match(tweak((m) => { m.bodies[1].kernel.shells = 2; }), /2 separate pieces/);
  assert.match(tweak((m) => { m.bodies[1].closed = false; }), /not closed/);
  assert.match(tweak((m) => { m.bodies[1].bbox.max[0] = 125; }), /outside its declared bounds/);
  assert.match(tweak((m) => { m.bodies[1].bbox.max[0] = 40; }), /fills only/);
  assert.match(tweak((m) => { m.bodies.push({ name: "Extra", closed: true, volume_mm3: 1, bbox: { min: [0, 0, 0], max: [1, 1, 1] } }); }), /SolidCraft bodies/);
  assert.match(tweak((m) => { m.bodies[1].bbox.max[1] = -14; m.bodies[1].bbox.min[1] = -44; }), /pivot .* off Lever/);
});
t("mask trace pieces: crack loops (outer, holes, pinches), Douglas-Peucker, enclosure", () => {
  const w = 40, h = 30, sel = new Uint8Array(w * h);
  for (let y = 5; y < 25; y++) for (let x = 5; x < 30; x++) sel[y * w + x] = 1;
  for (let y = 10; y < 18; y++) for (let x = 12; x < 20; x++) sel[y * w + x] = 0;
  const L = JSON.parse(JSON.stringify(P.object.crackLoops(sel, w, h)));
  assert.deepEqual(L.map((l) => l.area).sort((a, b) => a - b), [-500, 64]);
  assert.deepEqual(P.object.dpClosed(L.find((l) => l.area < 0).pts, 0.7).length, 4);
  assert.equal(P.object.enclosedBy(sel, w, h).length, 64);
  const d = new Uint8Array(w * h); d[0] = 1; d[w + 1] = 1; // diagonal pinch: one figure-eight loop covering both pixels (same orientation, so it fills both)
  assert.equal(JSON.parse(JSON.stringify(P.object.crackLoops(d, w, h))).reduce((a, l) => a + l.area, 0), -2);
});
t("mask trace: synthetic renders give per-part silhouettes, tone bands with gradients, a lift fit; a through-hole is a cut-out", () => {
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8")), S = P.object.setup(L), sc = L.render.scale;
  const W = S.cam.renderW, H = S.cam.renderH, codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)];
  const mk = (fill) => { const d = new Uint8Array(W * H * 4); for (let q = 0; q < W * H; q++) { const c = fill(q % W, Math.floor(q / W)); d[q * 4] = c[0]; d[q * 4 + 1] = c[1]; d[q * 4 + 2] = c[2]; d[q * 4 + 3] = 255; } return { w: W, h: H, data: d }; };
  const images = { ground: mk(() => [230, 230, 230]) }, ids = {};
  const plate = (x, y) => x >= 200 && x < 280 && y >= 200 && y < 480, lever = (x, y, lift) => x >= 240 && x < 470 && y >= 250 - lift && y < 280 - lift;
  S.P.forEach((p) => {
    if (p.hidden) return; const lift = Math.round((p.liftMm || 0) * 2);
    images[p.name] = mk((x, y) => lever(x, y, lift) ? [120 + (x - 240) / 2, 100 + (x - 240) / 2, 200] : plate(x, y) ? (x < 240 ? [150, 200, 170] : [190, 240, 210]) : (x > 280 + lift && x < 330 + lift && y > 300 && y < 480 ? [150, 150, 150] : [230, 230, 230]));
    ids[p.name] = mk((x, y) => lever(x, y, lift) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]);
  });
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, ids, softCatchers(L, S)))), idle = f.poses.idle;
  assert.equal(f.mode, "masks"); assert.deepEqual(idle.order.slice().sort(), ["Lever", "Plate"]);
  const pl = idle.parts.find((x) => x.part === "Plate"), lv = idle.parts.find((x) => x.part === "Lever");
  assert.ok(pl.bands >= 2, "plate has two tones"); assert.ok(lv.layers.some((l) => l.gradient), "the lever's ramp becomes a gradient");
  const plan = P.object.drawPlan(L, f); assert.ok(plan.object.drawings.find((d) => d.id === "idle").shapes.filter((s) => s.role === "body").length >= 3);
  // the plate drawn first, under the lever: its silhouette extends under the lever (no seam)
  if (idle.order[0] === "Plate") { const sil = pl.layers[0].loops[0]; assert.ok(Math.max(...sil.map((q) => q[0])) >= 280 / sc - 0.5); }
  assert.deepEqual(idle.holes, []);
  // a through-hole in the plate is drawn as a cut-out of the plate's silhouette, named for the plate whichever part is painted first
  const idsH = Object.assign({}, ids); idsH.idle = mk((x, y) => (x >= 225 && x < 235 && y >= 400 && y < 420) ? [0, 0, 0] : lever(x, y, 0) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]);
  const fH = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, idsH, softCatchers(L, S)))), iH = fH.poses.idle;
  assert.deepEqual(iH.holes.map((x) => [x.part, x.px]), [["Plate", 200]]);
  assert.ok(fH.notes.some((x) => /idle: the background shows through 1 hole\(s\), drawn as cut-outs: Plate 200 px/.test(x)), fH.notes.join("; "));
  const first = iH.parts[0], sil = first.layers[0];
  assert.equal(sil.loops.length, 1); assert.equal(sil.holes[0].length, 1);
  const area = (Lp) => Lp.reduce((a, u, i) => { const v = Lp[(i + 1) % Lp.length]; return a + u[0] * v[1] - v[0] * u[1]; }, 0) / 2;
  assert.ok(area(sil.loops[0]) < 0 && area(sil.holes[0][0]) > 0, "outer and hole wind opposite ways");
  assert.ok(Math.abs(Math.abs(area(sil.holes[0][0])) - 200 / sc / sc) < 1e-9, "the hole is the 10 x 20 px gap");
  const bodyH = P.object.drawPlan(L, fH).object.drawings.find((d) => d.id === "idle").shapes.filter((x) => x.role === "body" && x.holes);
  assert.ok(bodyH.length >= 1 && bodyH.every((x) => x.holes.every((hh) => hh.every((a) => Array.isArray(a.p)))));
  // negative: a 2 x 2 px gap (under 6 px) is noise, not a hole
  const idsS = Object.assign({}, ids); idsS.idle = mk((x, y) => (x >= 225 && x < 227 && y >= 400 && y < 402) ? [0, 0, 0] : lever(x, y, 0) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]);
  const iS = P.object.maskTrace(L, {}, images, idsS, softCatchers(L, S)).poses.idle; assert.equal(iS.holes.length, 0); assert.ok(iS.parts.every((pp) => pp.layers.every((l) => (l.holes || []).every((hs) => hs.length === 0))));
});
t("holes: a pivot ring with a cross (4 background quadrants) traces to one compound silhouette and one DesignCraft compound path", () => {
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8")), S = P.object.setup(L), sc = L.render.scale;
  const W = S.cam.renderW, H = S.cam.renderH, codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)];
  const mk = (fill) => { const d = new Uint8Array(W * H * 4); for (let q = 0; q < W * H; q++) { const c = fill(q % W, Math.floor(q / W)); d[q * 4] = c[0]; d[q * 4 + 1] = c[1]; d[q * 4 + 2] = c[2]; d[q * 4 + 3] = 255; } return { w: W, h: H, data: d }; };
  // the pivot glyph: ring r 40..52 around (240, 340) plus a 10 px cross; the quadrants between are background (pi 40^2 / 4 - 2 * 5 * 40 + 25, about 882 px each)
  const cx = 240, cy = 340, ring = (x, y) => { const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); return r >= 40 && r < 52; }, cross = (x, y) => (Math.abs(x + 0.5 - cx) < 5 && Math.abs(y + 0.5 - cy) < 52) || (Math.abs(y + 0.5 - cy) < 5 && Math.abs(x + 0.5 - cx) < 52);
  const pivot = (x, y) => ring(x, y) || cross(x, y), lever = (x, y) => x >= 320 && x < 470 && y >= 250 && y < 280;
  const images = { ground: mk(() => [230, 230, 230]) }, ids = {};
  S.P.forEach((p) => { if (p.hidden) return; images[p.name] = mk((x, y) => lever(x, y) ? [150, 120, 200] : pivot(x, y) ? [60, 60, 70] : [230, 230, 230]); ids[p.name] = mk((x, y) => lever(x, y) ? codes[2] : pivot(x, y) ? codes[1] : [0, 0, 0]); });
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, ids, softCatchers(L, S)))), idle = f.poses.idle;
  assert.equal(idle.holes.length, 4); assert.ok(idle.holes.every((x) => x.part === "Plate" && x.px > 850 && x.px < 910), JSON.stringify(idle.holes));
  const pv = idle.parts.find((x) => x.part === "Plate"), sil = pv.layers[0];
  assert.equal(sil.loops.length, 1); assert.equal(sil.holes[0].length, 4);
  const area = (Lp) => Lp.reduce((a, u, i) => { const v = Lp[(i + 1) % Lp.length]; return a + u[0] * v[1] - v[0] * u[1]; }, 0) / 2;
  assert.ok(area(sil.loops[0]) < 0 && sil.holes[0].every((hh) => area(hh) > 0));
  // drawn: one body shape with 4 holes per pivot layer; dcSteps makes one $compound (5 paths), counted as one shape
  const doc = P.object.drawPlan(L, f).object, d = doc.drawings.find((x) => x.id === "idle"), comp = d.shapes.filter((x) => x.role === "body" && x.holes);
  // the pivot's silhouette holds the 4 quadrants; a part painted before it extends under it, so its silhouette is cut there too
  assert.equal(comp.find((x) => x.part === "Plate" && x.band === 0).holes.length, 4);
  if (idle.order[0] === "Lever") assert.equal(comp.find((x) => x.part === "Lever" && x.band === 0).holes.length, 4);
  const one = { w: doc.w, h: doc.h, drawings: [d] }, st = P.dcSteps(one), cs = st.batches.body.filter((x) => x.command === P.DC_COMPOUND);
  assert.equal(cs.length, comp.length); assert.equal(st.compounds, d.shapes.filter((x) => x.holes).length); assert.equal(cs[0].params.paths.length, 1 + comp[0].holes.length);
  assert.equal(st.perDrawing[0].counts.body, d.shapes.filter((x) => x.role === "body").length);
  const ch = JSON.parse(JSON.stringify(P.dcChunks(st.batches.body, 400)));
  const ip = ch.findIndex((c) => c.kind === "paths"); assert.ok(ip >= 0); assert.equal(ch[ip + 1].kind, "compound");
  assert.deepEqual(ch[ip].commands.map((c) => c.command), Array(1 + cs[0].params.paths.length - 1).fill("path.create"));
  assert.match(ch[ip + 1].commands[0].command, /object\.(fill|gradient)/, "the compound's style follows makeCompoundPath in the same batch");
  // the saved compound (as DesignCraft writes it) becomes one SVG path with 5 subpaths, nonzero = even-odd
  const toSub = (A) => ({ closed: true, anchors: A.map((a) => ({ p: a.p })) }), shp = comp.find((x) => x.part === "Plate" && x.band === 0);
  const dcDoc = (subs) => ({ swatches: [{ name: "c1", value: { kind: "color", color: { model: "rgb", r: 0.2, g: 0.2, b: 0.25 } } }], layers: [1, 2, 3, 4].map((i) => ({ id: i, name: P.ROLES[i - 1] })),
    spreads: [{ pages: [{ width: doc.w, height: doc.h, x: 0, y: 0 }], items: [{ id: 9, layer: 2, shape: "path", path: { subpaths: subs }, fill: { swatch: "c1", tint: 1 }, stroke: { swatch: "[None]" } }] }] });
  const svg = P.dcToArtSvg(dcDoc([shp.anchors].concat(shp.holes).map(toSub)), ["idle"]);
  assert.equal((svg.svg.match(/M/g) || []).length, 5); assert.equal(svg.counts.idle.body, 1);
  // negative: a hole wound like its outer would be filled under nonzero: refused
  assert.throws(() => P.dcToArtSvg(dcDoc([toSub(shp.anchors), toSub(shp.holes[0].slice().reverse())]), ["idle"]), /winds the same way as subpath 0/);
});
t("holes: negative cases (a hole outside every outer, a part ringing an earlier one still reorders, compound needs a hole)", () => {
  const sq = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]]; // negative area in y-down coords = outer winding
  assert.throws(() => P.object.compound([sq(0, 0, 10, 10)], [sq(20, 20, 22, 22).reverse()]), /lies in no outer loop/);
  // an island inside a hole keeps its own hole (the smallest outer holding it wins); windings are normalised
  const c = JSON.parse(JSON.stringify(P.object.compound([sq(0, 0, 100, 100), sq(30, 30, 70, 70).reverse()], [sq(10, 10, 90, 90), sq(45, 45, 55, 55)])));
  assert.deepEqual(c.holes.map((h) => h.length), [1, 1]);
  const area = (Lp) => Lp.reduce((a, u, i) => { const v = Lp[(i + 1) % Lp.length]; return a + u[0] * v[1] - v[0] * u[1]; }, 0) / 2;
  assert.ok(c.loops.every((l) => area(l) < 0) && c.holes.every((hs) => hs.every((h) => area(h) > 0)));
  assert.throws(() => P.dcChunks([{ command: P.DC_COMPOUND, params: { spread: 0, paths: [[{ p: [0, 0] }]] } }], 400), /at least one hole/);
  // a ring part around another part: no background hole, the ringed part is painted after the ring
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8")), S = P.object.setup(L), W = S.cam.renderW, H = S.cam.renderH, codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)];
  const mk = (fill) => { const d = new Uint8Array(W * H * 4); for (let q = 0; q < W * H; q++) { const cc = fill(q % W, Math.floor(q / W)); d[q * 4] = cc[0]; d[q * 4 + 1] = cc[1]; d[q * 4 + 2] = cc[2]; d[q * 4 + 3] = 255; } return { w: W, h: H, data: d }; };
  const outer = (x, y) => x >= 200 && x < 300 && y >= 300 && y < 400, inner = (x, y) => x >= 230 && x < 270 && y >= 330 && y < 370;
  for (const [ringId, islandId] of [[1, 2], [2, 1]]) {
    const images = { ground: mk(() => [230, 230, 230]) }, ids = {};
    S.P.forEach((p) => { if (p.hidden) return; images[p.name] = mk((x, y) => inner(x, y) ? [150, 120, 200] : outer(x, y) ? [60, 60, 70] : [230, 230, 230]); ids[p.name] = mk((x, y) => inner(x, y) ? codes[islandId] : outer(x, y) ? codes[ringId] : [0, 0, 0]); });
    const idle = P.object.maskTrace(L, {}, images, ids, softCatchers(L, S)).poses.idle, names = ["Plate", "Lever"];
    assert.equal(idle.holes.length, 0); assert.deepEqual([...idle.order], [names[ringId - 1], names[islandId - 1]]);
  }
});

/* the per-part ghost shadow tests (a flat copy of each part's outline shifted by the light model) are gone: the drawn shadow now comes only from the shadow-catcher renders; see "shadow catcher" tests below */
t("cursor hits: handle=scale-nwse, pivot (holes are move), rotate-ne, object box=move; missing part fails", () => {
  const sq = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const part = (name, loops, holes) => ({ part: name, own: { loops, holes: holes || loops.map(() => []) } });
  const pose = { parts: [
    part("HandleEdge", [sq(10, 10, 8, 20)]),
    part("HandleFace", [sq(12, 12, 16, 16)]),
    part("Pivot", [sq(50, 10, 40, 40)], [[sq(54, 14, 12, 12), sq(74, 14, 12, 12), sq(54, 34, 12, 12), sq(74, 34, 12, 12)]]),
    part("RotateArc", [sq(100, 10, 20, 40)]),
    part("Chip", [sq(20, 60, 90, 20)])
  ] };
  const hits = P.object.cursorHits(pose), R = hits.regions;
  assert.equal(R.handle.cursor, "scale-nwse");
  assert.equal(R.pivot.cursor, "pivot");
  assert.equal(R.rotate.cursor, "rotate-ne");
  assert.equal(R.move.cursor, "move");
  assert.equal(P.object.hitAt(hits, 14, 14).id, "handle");
  assert.equal(P.object.hitAt(hits, 51.5, 11.5).id, "pivot");
  assert.equal(P.object.hitAt(hits, 60, 20).id, "move", "a pivot quadrant is move, not pivot");
  assert.equal(P.object.hitAt(hits, 110, 30).id, "rotate");
  assert.equal(P.object.hitAt(hits, 65, 70).id, "move", "the chip sits in the object box");
  assert.equal(P.object.hitAt(hits, 0, 0), null);
  const covers = (spans, x, y) => spans.some((s) => x >= s[0] && y >= s[1] && x < s[0] + s[2] && y < s[1] + s[3]);
  assert.ok(covers(R.pivot.spans, 51.5, 11.5), "a ring pixel is a pivot hit span");
  assert.ok(!covers(R.pivot.spans, 60.5, 20.5), "a quadrant pixel is not a pivot hit span");
  const missing = { parts: pose.parts.filter((p) => p.part !== "RotateArc") };
  assert.throws(() => P.object.cursorHits(missing), /no silhouette for part RotateArc/);
  // HandleFace sits in HandleEdge's opening: it must still count as handle (not cut out by the edge hole)
  const framed = { parts: [
    part("HandleEdge", [sq(10, 10, 30, 30)], [[sq(16, 16, 18, 18)]]),
    part("HandleFace", [sq(16, 16, 18, 18)]),
    part("Pivot", [sq(50, 10, 40, 40)], [[sq(54, 14, 12, 12), sq(74, 14, 12, 12), sq(54, 34, 12, 12), sq(74, 34, 12, 12)]]),
    part("RotateArc", [sq(100, 10, 20, 40)]),
    part("Chip", [sq(20, 60, 90, 20)])
  ] };
  const fHits = P.object.cursorHits(framed);
  assert.equal(P.object.hitAt(fHits, 25, 25).id, "handle", "the face inside the edge opening is handle");
  assert.ok(fHits.regions.handle.spans.some((s) => 25 >= s[0] && 25 < s[0] + s[2] && 25 >= s[1] && 25 < s[1] + s[3]), "the face is in handle spans");
  const plan = P.object.cursorHitNodes(fHits);
  assert.equal(plan.nodes[0].cursor, "move");
  assert.ok(plan.nodes.slice(1).every((n) => n.cursor !== "move"));
  assert.ok(plan.nodes.every((n) => n.rect && n.rect.length === 4));
  assert.equal(new Set(plan.nodes.map((n) => n.id)).size, plan.nodes.length);
});

t("cursor CSS: 14 image-set cursors, WebKit-prefixed, hotspots as drawn", () => {
  const imgs = P.object.cursorImages;
  assert.equal(Object.keys(imgs).length, 14);
  const hs = (id) => JSON.parse(JSON.stringify(imgs[id].hotspot));
  assert.deepEqual(hs("scale-nwse"), [16, 16]);
  assert.deepEqual(hs("rotate-ne"), [25, 7]);
  assert.deepEqual(hs("distort"), [27, 6]);
  assert.deepEqual(hs("pivot"), [16, 16]);
  const css = P.object.cursorCss();
  for (const id of Object.keys(imgs)) {
    assert.ok(css.includes('[data-jr-cursor="' + id + '"]'), id + " selector");
    const hs = imgs[id].hotspot[0] + " " + imgs[id].hotspot[1];
    assert.ok(css.includes('url("data:image/png;base64,') && css.includes(") " + hs + ", auto"), id + " 1x hotspot " + hs);
  }
  assert.ok(css.includes("-webkit-image-set("), "WebKit image-set");
  assert.ok(/cursor:image-set\(url\("data:image\/png;base64,/.test(css), "standard image-set after the prefixed rule");
  // each rule stacks url fallback, -webkit-image-set, image-set, all with the same hotspot
  assert.match(css, /\[data-jr-cursor="rotate-ne"\]\{cursor:url\("data:image\/png;base64,[A-Za-z0-9+/=]+"\) 25 7, auto;cursor:-webkit-image-set\(url\("data:image\/png;base64,[A-Za-z0-9+/=]+"\) 1x, url\("data:image\/png;base64,[A-Za-z0-9+/=]+"\) 2x\) 25 7, auto;cursor:image-set\(url\("data:image\/png;base64,[A-Za-z0-9+/=]+"\) 1x, url\("data:image\/png;base64,[A-Za-z0-9+/=]+"\) 2x\) 25 7, auto;\}/);
});

// Real JRender wasm + JS from this page (not a reimplementation): Core.create has no GPU.
const jrStart = html.indexOf("<script>\n/* JRender:");
const jrEnd = html.indexOf("\n</script>", jrStart);
if (jrStart < 0 || jrEnd < 0) throw new Error("no JRender script in the page");
vm.runInThisContext(html.slice(jrStart + "<script>".length, jrEnd));
const JRender = globalThis.JRender;
const wasmB64 = html.match(/id="jr-wasm"[^>]*>([\s\S]*?)<\/script>/)[1].trim();
const wasm = Buffer.from(wasmB64, "base64");
const idleOwn = JSON.parse(readFileSync(new URL("./gizmo-cursors/idle-own.json", import.meta.url), "utf8"));
const jrCore = await JRender.Core.create(new Uint8Array(wasm));

t("JRender hit: all six probes on the real idle trace (one node per span; 70.5,115.5 is handle)", () => {
  const hits = P.object.cursorHits(idleOwn), plan = P.object.cursorHitNodes(hits), R = hits.regions;
  const dd = new JRender.DL();
  dd.group(900, 0, 0, 0, 2048, 2048);
  plan.nodes.forEach((n) => { dd.node(n.id, JRender.NF.HIT); dd.hit(n.rect[0], n.rect[1], n.rect[2], n.rect[3]); });
  dd.end();
  const box = jrCore.createScene(320, 320, 1);
  box.load(dd.bytes());
  box.cursors = plan.cursors;
  const cd = new JRender.DL();
  cd.node(10, JRender.NF.HIT).hit(28, 248, 120, 44);
  const card = jrCore.createScene(400, 320, 1);
  card.load(cd.bytes());
  card.cursors = { 10: "pointer" };
  const cur = (scene, pt) => P.object.cursorOf(scene.cursors, scene.hit(pt[0], pt[1]));
  // the six stage-8 probes: handle, pivot, pivot hole (move), rotate, outside, button
  assert.equal(cur(box, R.handle.probe), "scale-nwse", "handle probe");
  assert.equal(cur(box, R.pivot.probe), "pivot", "pivot probe");
  assert.ok(R.pivot.holeProbe, "pivot hole probe");
  assert.equal(cur(box, R.pivot.holeProbe), "move", "pivot hole is move");
  assert.equal(cur(box, R.rotate.probe), "rotate-ne", "rotate probe");
  assert.equal(cur(box, [R.move.bbox[0] - 4, R.move.bbox[1] - 4]), null, "outside");
  assert.equal(cur(card, [28 + 60, 248 + 22]), "pointer", "card button");
  // the point that failed on the live page (only the last of many hit() on one node was live)
  assert.equal(cur(box, [70.5, 115.5]), "scale-nwse", "historic handle probe 70.5,115.5");
  // HandleFace sits in HandleEdge's opening
  const face = idleOwn.parts.find((p) => p.part === "HandleFace").own.loops[0];
  const fx = face.reduce((s, p) => s + p[0], 0) / face.length, fy = face.reduce((s, p) => s + p[1], 0) / face.length;
  assert.equal(cur(box, [fx, fy]), "scale-nwse", "face centre is handle");
  assert.equal(plan.nodes[0].id, P.object.HIT_MOVE);
  assert.equal(plan.nodes[0].cursor, "move");
});

t("stage 11 is a gated composer on the official pipeline (0..11)", () => {
  assert.match(html, /n: 11, id: "composer"/);
  assert.match(html, /name: "Composer: gizmos, live views, layers"/);
  assert.match(html, /id="plComposer"/);
  assert.match(html, /async function pl11/);
  assert.match(html, /async function pb11/);
  assert.match(html, /PL_FNS = \[pl0, pl1, pl2, pl3, pl4, pl5, pl6, pl7, pl8, pl9, pl10, pl11\]/);
  assert.match(html, /stage must be 0\.\.11/);
  assert.match(bridge, /st < 1 \|\| st > 11/);
  assert.match(bridge, /pipeline stage 1\.\.11/);
  assert.match(html, /whole number 0\.\.11/);
  assert.match(bridge, /function serveComposer/);
  assert.match(bridge, /function loadGates/);
  assert.match(bridge, /exp7-bridge-gates\/1/);
  assert.match(bridge, /BRIDGE_VERSION = "0\.9\.8"/);
  assert.match(bridge, /readBody\(req, 400e6\); \} catch \(e\) \{ reject\(res, 413, "view-store too large"/);
  assert.match(bridge, /readBody\(req, 400e6\); \} catch \(e\) \{ reject\(res, 413, "view-art too large"/);
  assert.match(bridge, /st\.size > 400e6/);
  assert.match(bridge, /timeoutMs: 21600000/);
  assert.match(bridge, /pathName === "\/view-store"/);
  assert.match(bridge, /exp7-view-store\/1/);
  assert.match(bridge, /pathName === "\/view-art"/);
  assert.match(bridge, /exp7-view-art\/1/);
  assert.match(html, /allow="gpu; webgpu"/);
  assert.match(bridge, /\/composer-result/);
  {
    const iResult = bridge.indexOf('pathName === "/composer-result"');
    const iPrefix = bridge.indexOf('pathName.startsWith("/composer")');
    assert.ok(iResult >= 0 && iPrefix >= 0 && iResult < iPrefix, "/composer-result must be routed before the /composer file prefix");
  }
  assert.match(bridge, /\/exp7-workflow\.html/);
  assert.match(html, /resultToken/);
  assert.match(html, /pollInbox/);
});
t("stage 11 composition and gizmo policy live in composer-lib", () => {
  assert.match(html, /exp7-composition\/1/);
  assert.match(html, /Empty gizmo space is see-through/);
  assert.match(html, /ash\/projective-groups/);
  assert.match(html, /made-up fixtures/);
});
t("stage 11 official composer path is in-document for Shortcuts WKWebView", () => {
  const comp = readFileSync(new URL("./exp7-composer/composer.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("./exp7-composer/composer-app.mjs", import.meta.url), "utf8");
  const embed = readFileSync(new URL("./exp7-composer/composer-embed.js", import.meta.url), "utf8");
  assert.match(app, /export async function mountComposer/);
  assert.match(app, /PACK_KEYS/);
  assert.match(app, /Exp7Views/);
  assert.match(app, /Exp7Journal/);
  assert.match(app, /runProofsAndReport/);
  assert.match(app, /postInbox/);
  assert.match(app, /\/composer-result/);
  assert.match(app, /resultToken/);
  assert.match(app, /reportBootFailure/);
  assert.match(comp, /mountComposer/);
  assert.match(comp, /__COMPOSER_PACK__/);
  assert.match(html, /Exp7ComposerEmbed\.embed/);
  assert.match(html, /id="plComposerMount"/);
  assert.match(html, /method: "in-document"/);
  assert.match(html, /embed-mode/);
  assert.match(html, /livePointerPairs/);
  assert.match(html, /source=pointer/);
  assert.match(embed, /livePointerPairs/);
  assert.match(app, /composer-live-interactions/);
  assert.match(app, /source: "pointer"/);
  assert.match(app, /source: "proof"/);
  assert.match(html, /__COMPOSER_PARAMS__/);
  assert.match(html, /__COMPOSER_BLOBS__/);
  assert.match(html, /URL\.createObjectURL/);
  assert.match(embed, /OFFICIAL_METHOD: "in-document"/);
  assert.match(embed, /ACCEPTANCE_HOST: "shortcuts-wkwebview"/);
  assert.match(embed, /mountInDocument/);
  assert.doesNotMatch(html, /If the composer frame is blank, open http:\/\/127\.0\.0\.1/);
});

t("every inline script in the page parses (no raw </script> inside script strings)", () => {
  const lower = html.toLowerCase();
  const isJsType = (type) => {
    if (!type) return true;
    const typ = type.toLowerCase();
    if (typ === "module") return true;
    return typ.startsWith("text/javascript") || typ.startsWith("application/javascript") || typ.startsWith("application/ecmascript") || typ.startsWith("text/ecmascript");
  };
  const scripts = [];
  let i = 0;
  while (true) {
    const open = lower.indexOf("<script", i);
    if (open < 0) break;
    const next = html[open + 7] || "";
    if (/[a-z0-9-]/i.test(next)) { i = open + 7; continue; }
    const gt = html.indexOf(">", open);
    if (gt < 0) break;
    const attrs = html.slice(open + 7, gt);
    const close = lower.indexOf("</script>", gt + 1);
    if (close < 0) throw new Error("unterminated <script> at " + open);
    i = close + 9;
    if (/\bsrc\s*=/.test(attrs)) continue;
    const typeM = attrs.match(/\btype\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const type = (typeM && (typeM[2] || typeM[3] || typeM[4])) || "";
    if (!isJsType(type)) continue;
    scripts.push({ type, body: html.slice(gt + 1, close), open, close });
  }
  assert.ok(scripts.length >= 4, "expected several inline JS scripts, got " + scripts.length);
  const dir = mkdtempSync(join(tmpdir(), "exp7-page-scripts-"));
  try {
    scripts.forEach((s, n) => {
      const module = s.type.toLowerCase() === "module";
      const file = join(dir, "script-" + n + (module ? ".mjs" : ".js"));
      writeFileSync(file, s.body);
      const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
      assert.equal(r.status, 0, "inline script #" + n + " starting at " + s.open + " (" + s.body.length + " B) failed to parse — a raw </script> inside a JS string closes the HTML script early. stderr: " + (r.stderr || r.stdout || "").slice(0, 500));
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // The shared embed helper (inlined in the page and used by the probe) builds the
  // inject closer as "</" + "script>" so a raw closer never appears in page source.
  const embedOpen = html.indexOf("<script data-exp7-composer-embed>");
  const embedGt = html.indexOf(">", embedOpen);
  const embedClose = html.toLowerCase().indexOf("</script>", embedGt);
  assert.ok(embedOpen >= 0 && embedClose > embedGt, "workflow page must inline the shared embed helper in a data-exp7-composer-embed script");
  const embedInline = html.slice(embedGt + 1, embedClose).trim();
  const embedFile = readFileSync(new URL("./exp7-composer/composer-embed.js", import.meta.url), "utf8").trim();
  assert.equal(embedInline, embedFile, "inlined Exp7ComposerEmbed must be byte-identical to tests/exp7-composer/composer-embed.js");
  assert.ok(!/<\/script>/i.test(embedFile), "composer-embed.js must not contain a raw script closer");
  assert.ok(embedFile.includes('"</" + "script>"'), "inject closer must be built from split string parts");
  assert.match(embedFile, /frame\.srcdoc = html/);
  assert.match(html, /async function runHostComposerProof/);
  assert.match(html, /q\.get\("composer-proof"\) === "1"/);
  const auto = html.indexOf("function autorun()");
  const proofBranch = html.indexOf('q.get("composer-proof") === "1"', auto);
  const proofReturn = html.indexOf("return;", proofBranch);
  const proofBody = html.slice(proofBranch, proofReturn);
  // the only connectBridge() inside the proof branch is the explicit opt-in ?connect=1 (a test host that cannot click); a plain ?composer-proof=1 never connects
  const inProof = proofBody.match(/connectBridge\(\)/g) || [];
  assert.ok(auto >= 0 && proofBranch > auto && proofReturn > proofBranch, "composer-proof=1 returns from autorun");
  assert.ok(inProof.length === 0 || (inProof.length === 1 && /q\.get\("connect"\) === "1" \? connectBridge\(\)/.test(proofBody)),
    "composer-proof=1 must not connectBridge() unless ?connect=1 is given, so it does not take over the WS");
  const autoConnect = html.indexOf("connectBridge()", proofReturn);
  assert.ok(autoConnect > proofReturn, "the autorun=1 branch still connects after the proof branch has returned");
  // composer-webkit-probe.html is Safari-supporting evidence only; Shortcuts WKWebView is the acceptance host.
  const probe = readFileSync(new URL("./exp7-composer/composer-webkit-probe.html", import.meta.url), "utf8");
  assert.match(probe, /composer\/composer-embed\.js/);
  assert.match(probe, /Exp7ComposerEmbed\.preloadPack/);
  assert.match(probe, /Exp7ComposerEmbed\.buildSrcdoc/);
  assert.match(probe, /Exp7ComposerEmbed\.applySrcdoc/);
  assert.match(probe, /composer-live-interactions/);
});

t("Safari-supporting only: shared embed still builds srcdoc HTML with pack params and blob imports", () => {
  const src = readFileSync(new URL("./exp7-composer/composer-embed.js", import.meta.url), "utf8");
  const g = {};
  vm.runInNewContext(src, g);
  const E = g.Exp7ComposerEmbed;
  assert.equal(typeof E.buildSrcdoc, "function");
  assert.equal(E.OFFICIAL_METHOD, "in-document");
  assert.equal(E.ACCEPTANCE_HOST, "shortcuts-wkwebview");
  assert.equal(typeof E.mountInDocument, "function");
  assert.equal(typeof E.livePointerPairs, "function");
  assert.equal(E.livePointerPairs([{ type: "begin", mode: "scale", view: "budget", source: "proof" }, { type: "end", mode: "scale", view: "budget", source: "proof" }]).length, 0);
  assert.equal(E.livePointerPairs([{ type: "begin", mode: "scale", view: "budget" }, { type: "end", mode: "scale", view: "budget" }]).length, 0);
  assert.equal(E.livePointerPairs([{ type: "begin", mode: "scale", view: "budget", source: "pointer" }, { type: "end", mode: "scale", view: "budget", source: "pointer" }]).length, 1);
  assert.ok(E.PACK_FILES.includes("composer-app.mjs"));
  assert.ok(E.PACK_FILES.includes("composer-lib.mjs"));
  assert.ok(E.PACK_FILES.includes("gizmo-probe/lean-1.8.125.html"));
  const pack = "http://127.0.0.1:8978/composer/";
  const blobs = {};
  blobs[pack + "composer-lib.mjs"] = "blob:null/lib";
  blobs[pack + "fixtures-budget.mjs"] = "blob:null/fx";
  const page = "<!doctype html><html><head></head><body><script type=\"module\">import * as CL from \"./composer-lib.mjs\";\nimport { fixtureAtlas } from \"./fixtures-budget.mjs\";</script></body></html>";
  const out = E.buildSrcdoc(page, pack, { resultToken: "t1", src: pack + "exp7-jrender/src/" }, blobs);
  assert.match(out, /window\.__COMPOSER_PACK__="http:\/\/127\.0\.0\.1:8978\/composer\/"/);
  assert.match(out, /window\.__COMPOSER_PARAMS__/);
  assert.match(out, /"resultToken":"t1"/);
  assert.match(out, /window\.__COMPOSER_BLOBS__/);
  assert.match(out, /from ["']blob:null\/lib["']/);
  assert.match(out, /from ["']blob:null\/fx["']/);
  assert.ok(out.indexOf("<head>") >= 0 && out.indexOf("window.__COMPOSER_PACK__") > out.indexOf("<head>"));
});

/* ---- shadow catcher, per-pose opacity (fade), strict failures, painted-pixel checks ---- */
const leverSpec = () => JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8"));
const fadeSpec = () => { const s = leverSpec(); s.motions.push({ id: "veil", trigger: "press", part: "Lever", kind: "fade", from: 0, to: 1, durationMs: 220, easing: "easeOut", release: { durationMs: 380, easing: "easeOut" } }); return s; };
// synthetic renders of the two lever parts (flat id masks, a ramp on the lever) + the soft catchers; the lever is fixed at 240..470 x 250..280
function synthRenders(L, S, o = {}) {
  const W = S.cam.renderW, H = S.cam.renderH, codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)];
  const mk = (fill) => { const d = new Uint8Array(W * H * 4); for (let q = 0; q < W * H; q++) { const c = fill(q % W, Math.floor(q / W)); d[q * 4] = c[0]; d[q * 4 + 1] = c[1]; d[q * 4 + 2] = c[2]; d[q * 4 + 3] = 255; } return { w: W, h: H, data: d }; };
  const plate = (x, y) => x >= 200 && x < 280 && y >= 200 && y < 480, lever = (x, y) => x >= 240 && x < 470 && y >= 250 && y < 280, ramp = (x) => o.plateOnTop ? [235 - (x - 240) / 2, 215 - (x - 240) / 2, 200] : [120 + (x - 240) / 2, 100 + (x - 240) / 2, 200]; // plateOnTop: brightest next to the plate, so the base fill (darkest band) differs from the tone beside the overlap
  const images = { ground: mk(() => [230, 230, 230]) }, ids = {};
  const unders = {}; // the id pass with the lever hidden: what lies under it (the plate, or nothing)
  S.P.forEach((p) => { if (p.hidden) return; const lv = (x, y) => lever(x, y) && !(o.plateOnTop && plate(x, y)), isl = (x, y) => (o.islands || []).some(([ix, iy]) => x >= ix && x < ix + 2 && y >= iy && y < iy + 2); images[p.name] = mk((x, y) => lv(x, y) ? (isl(x, y) ? ramp(x).map((c, i) => i < 2 ? Math.min(255, c + 90) : c) : ramp(x)) : plate(x, y) ? [150, 200, 170] : [230, 230, 230]); ids[p.name] = mk((x, y) => lv(x, y) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]); unders[p.name] = mk((x, y) => o.fadePart === "Plate" ? (lever(x, y) ? codes[2] : [0, 0, 0]) : (plate(x, y) ? codes[1] : [0, 0, 0])); });
  return { images, ids, unders, shadows: softCatchers(L, S, o), W, H, plate, lever };
}
const darkness = (img, q, bg) => UNLINv(lumOfEnc(bg)) - greyOf(img, q);
t("shadow catcher: the traced rings are a soft gradient that the painted pixels reproduce, shifted along the light, not a ghost silhouette", () => {
  const L = leverSpec(), S = P.object.setup(L), sc = L.render.scale, R = synthRenders(L, S), paper = hexToRgb(L.palette.paper);
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, R.unders)));
  assert.equal(f.fits.source, "shadow-catcher render"); assert.ok(f.fits.linearity > 0.999 && f.fits.measuredAgrees > 0.999, JSON.stringify(f.fits));
  assert.ok(Math.abs(f.fits.ratioToModel - 1.15) < 0.03, "the fit recovers the catcher's own 1.15 x drift: " + f.fits.ratioToModel); assert.ok(f.fits.sigmaPerMm > 1.5 && f.fits.peakPerMm < 0);
  const plan = P.object.drawPlan(L, f), idle = plan.object.drawings.find((d) => d.id === "idle"), hover = plan.object.drawings.find((d) => d.id === "hover");
  const sh = idle.shapes.filter((s) => s.role === "shadow");
  assert.ok(sh.length >= 10 && sh.every((s) => s.part === undefined && s.fill === L.palette.ink && s.alpha > 0 && s.alpha < 0.5), "ring shapes of the ink, none per part: " + sh.length);
  assert.ok(new Set(sh.map((s) => s.alpha)).size >= 10, "at least ten different ring alphas");
  assert.ok(idle.shapes.every((s) => s.role !== "shadow" || s.part === undefined) && !idle.shapes.some((s) => s.role === "shadow" && JSON.stringify(s.anchors) === JSON.stringify(idle.shapes.find((b) => b.role === "body").anchors)), "no ghost copy of a part's outline");
  const W = R.W, H = R.H, paintOf = (d, roles) => paintShapes(planToPaint(d.shapes.filter((s) => roles.includes(s.role))), W, H, sc, paper);
  // 1. the painted shadow is the catcher's shadow: expected grey = unlin(paperLin (1 - S)) where S = 1 - lum(catcher) / lum(ground)
  const gLin = LINv(230), paperLin = lumOfEnc(paper), errs = [];
  [["idle", idle], ["hover", hover]].forEach(([name, d]) => {
    const img = paintOf(d, ["shadow"]), cat = R.shadows[name]; errs.length = 0; let dark = 0;
    for (let q = 0; q < W * H; q++) { const Sx = Math.max(0, 1 - LINv(cat.data[q * 4]) / gLin), want = UNLINv(paperLin * (1 - (Sx < 0.03 ? 0 : Sx))); errs.push(Math.abs(greyOf(img, q) - want)); if (Sx > 0.1) dark++; }
    const e = errs.slice().sort((a, b) => a - b), mean = errs.reduce((a, v) => a + v, 0) / errs.length;
    assert.ok(dark > 2000, name + ": a real shadow"); assert.ok(mean < 1.2 && e[Math.floor(e.length * 0.999)] < 9, name + ": painted shadow vs catcher: mean abs grey error " + mean.toFixed(3) + ", 99.9th " + e[Math.floor(e.length * 0.999)].toFixed(2));
  });
  // 2. soft: across the shadow's edge the painted grey steps through many levels, monotonically (a ghost silhouette is one flat step)
  const imI = paintOf(idle, ["shadow"]), row = Math.floor(H * 0.65), vals = []; for (let x = Math.floor(R.W * 0.3) - 60; x < Math.floor(R.W * 0.3) + 60; x++) vals.push(Math.round(greyOf(imI, row * W + x) * 4) / 4);
  assert.ok(new Set(vals).size >= 8, "levels across the edge: " + new Set(vals).size); for (let i = 1; i < vals.length; i++) assert.ok(vals[i] <= vals[i - 1] + 0.5, "monotone into the shadow at " + i);
  const cen = (img) => { let m = 0, cx = 0, cy = 0; const bgG = UNLINv(paperLin); for (let q = 0; q < W * H; q++) { const dk = Math.max(0, bgG - greyOf(img, q)); m += dk; cx += dk * ((q % W) + 0.5); cy += dk * (Math.floor(q / W) + 0.5); } return [cx / m, cy / m, m]; };
  const cI = cen(imI), cH = cen(paintOf(hover, ["shadow"])), pr = P.object.shadowModel(L, S).offsetPerMm, d = [cH[0] - cI[0], cH[1] - cI[1]], dl = Math.hypot(d[0], d[1]);
  const cosv = (d[0] * pr[0] + d[1] * pr[1]) / (dl * Math.hypot(pr[0], pr[1]));
  assert.ok(cosv > 0.99, "the lifted shadow moves along the light (cos " + cosv.toFixed(4) + ")"); assert.ok(Math.abs(dl / (Math.hypot(pr[0], pr[1]) * 5 * sc * 1.15) - 1) < 0.08, "by the lift's amount: " + (dl / sc).toFixed(3) + " page px");
  // 3. not a ghost: a good share of the shadow's footprint sits at partial darkness (a flat ghost has none)
  let foot = 0, mid = 0, mx = 0; const bgG = UNLINv(paperLin); for (let q = 0; q < W * H; q++) mx = Math.max(mx, bgG - greyOf(imI, q));
  for (let q = 0; q < W * H; q++) { const dk = bgG - greyOf(imI, q); if (dk > 0.05 * mx) { foot++; if (dk < 0.85 * mx) mid++; } }
  assert.ok(mid / foot > 0.25, "partial-darkness share of the footprint " + (mid / foot).toFixed(2));
  // 4. through DesignCraft's steps and the art SVG reader: the same pixels
  const via = paintShapes(viaDesignCraft({ id: "idle", shapes: idle.shapes.filter((s) => s.role === "shadow") }, plan.object.w, plan.object.h), W, H, sc, paper); let worst = 0;
  const direct = paintOf(idle, ["shadow"]); for (let q = 0; q < W * H; q++) worst = Math.max(worst, Math.abs(greyOf(via, q) - greyOf(direct, q)));
  assert.ok(worst < 2.5, "DesignCraft round trip repaints the plan within 2.5 grey levels (ring alphas are 8-bit in the art SVG): " + worst.toFixed(2));
});
t("shadow catcher: strict, no fallback (missing pass, no shadow, wrong direction, no drift, non-linear drift, no softening, plan without rings)", () => {
  const L = leverSpec(), S = P.object.setup(L), R = synthRenders(L, S), tr = (shadows, imgs = R) => P.object.maskTrace(L, {}, imgs.images, imgs.ids, shadows);
  assert.throws(() => P.object.maskTrace(L, {}, R.images, R.ids), /no shadow-catcher render for pose idle/);
  const miss = Object.assign({}, R.shadows); delete miss.hover; assert.throws(() => tr(miss), /no shadow-catcher render for pose hover .*no light-model shadow to fall back on/);
  const small = Object.assign({}, R.shadows, { idle: { w: 8, h: 8, data: new Uint8Array(256) } }); assert.throws(() => tr(small), /differs from the ground render/);
  assert.throws(() => tr(softCatchers(L, S, { none: true })), /shows no shadow/);
  assert.throws(() => tr(softCatchers(L, S, { sign: -1 })), /off the light's direction/);
  assert.throws(() => tr(softCatchers(L, S, { gain: 0.1 })), / x what the light's geometry gives/);
  assert.throws(() => tr(softCatchers(L, S, { gain: 1, shift: (l) => l * l / 15 })), /not linear in the lift/);
  assert.throws(() => tr(softCatchers(L, S, { sigma: (l) => 40 - 2 * l })), /penumbra does not widen/);
  const f = JSON.parse(JSON.stringify(tr(R.shadows))); delete f.poses.idle.shadow.levels;
  assert.throws(() => P.object.drawPlan(L, f), /no shadow-catcher rings in the fits/);
  const g = JSON.parse(JSON.stringify(tr(R.shadows))); g.poses.hover.shadow = { found: false }; assert.throws(() => P.object.drawPlan(L, g), /drawn from the catcher pass or not at all/);
  const h = JSON.parse(JSON.stringify(tr(R.shadows))); h.poses.idle.shadow.source = "light model"; assert.throws(() => P.object.drawPlan(L, h), /no light-model fallback/);
  // a bridge run that never made the catcher renders is refused by stage 3's check (page code)
  assert.match(html, /no shadow-catcher pass for: /); assert.match(html, /the Blender report does not say the shadow catcher ran/); assert.match(html, /no per-pose opacity recorded for the fading part/);
});
t("fade motion: validated (0..1, no axis, authored path only), eased like any motion, poses carry the opacity, geometry unchanged", () => {
  const ok = fadeSpec(), r = P.validate(ok); assert.deepEqual(JSON.parse(JSON.stringify(r.errors || [])), []); assert.ok(r.ok);
  const bad = (f, spec = fadeSpec) => { const c = spec(); f(c.motions.find((m) => m.id === "veil") || c.motions[0], c); return P.validate(c).errors.join(" | "); };
  assert.match(bad((m) => { m.axis = [0, 0, 1]; }), /a fade has no axis/);
  assert.match(bad((m) => { m.to = 1.5; }), /opacity 0\.\.1 for a fade/);
  assert.match(bad((m) => { m.from = -0.2; }), /opacity 0\.\.1 for a fade/);
  assert.match(bad((m) => { m.overshoot = 0.2; }), /none on a fade/);
  assert.match(bad((m) => { m.kind = "wobble"; }), /rotate, translate or fade/);
  assert.match(bad((m) => { m.to = 0; }), /must move/);
  assert.match(bad((m, c) => { delete c.authoring; }), /fade needs the authored path/);
  assert.match(bad((m) => { delete m.axis; m.kind = "rotate"; }), /axis: a non-zero/);
  const M = P.object.compile(ok), poses = P.object.poses(M), by = Object.fromEntries(poses.map((p) => [p.name, p]));
  assert.deepEqual(JSON.parse(JSON.stringify(P.object.fadeParts(M))), ["Lever"]); assert.equal(M.motions.find((m) => m.id === "veil").axis, null);
  const op = (n) => P.object.opacity(M, "Lever", by[n]); assert.equal(op("idle"), 0); assert.equal(op("hover"), 0); assert.equal(op("end"), 1); assert.equal(P.object.opacity(M, "Plate", by.end), 1);
  const up = poses.filter((p) => /^play-/.test(p.name)).map((p) => op(p.name)), down = poses.filter((p) => /^back-/.test(p.name)).map((p) => op(p.name));
  assert.equal(up.length, 8); assert.ok(up.every((v, i) => v > 0 && v < 1 && (i === 0 || v > up[i - 1])), "play frames fade in: " + up.map((v) => v.toFixed(3)).join(" "));
  assert.ok(down.every((v, i) => v > 0 && v < 1 && (i === 0 || v < down[i - 1])) && down[0] < 1, "back frames fade out: " + down.map((v) => v.toFixed(3)).join(" "));
  // a parent's fade carries to its children
  const kid = fadeSpec(); kid.object.parts.find((p) => p.name === "Lever").parent = "Plate"; kid.motions.find((m) => m.id === "veil").part = "Plate";
  const Mk = P.object.compile(kid); assert.deepEqual(JSON.parse(JSON.stringify(P.object.fadeParts(Mk))).sort(), ["Lever", "Plate"]); assert.equal(P.object.opacity(Mk, "Lever", P.object.poses(Mk).find((p) => p.name === "end")), 1);
  // params: fadeParts, the catcher switch, an opacity per pose, and matrices as without the fade motion
  const prm = P.object.params(ok), plain = P.object.params(leverSpec());
  assert.deepEqual(JSON.parse(JSON.stringify(prm.geometry.fadeParts)), ["Lever"]); assert.equal(prm.render.catcher, true); assert.equal(plain.geometry.fadeParts, undefined);
  assert.ok(prm.poses.every((p) => typeof p.opacity.Lever === "number")); assert.equal(prm.poses.find((p) => p.name === "play-3").opacity.Lever, Math.round(op("play-3") * 1e6) / 1e6);
  assert.deepEqual(JSON.parse(JSON.stringify(prm.poses.map((p) => p.matrices))), JSON.parse(JSON.stringify(plain.poses.map((p) => p.matrices)))); assert.match(JSON.stringify(P.object.stateTable(ok).json), /veil: press fade Lever 0->1 opacity over 220 ms/);
  assert.ok(prm.poses.every((p) => p.values.veil != null));
});
t("fade: the part is drawn as exclusive tone regions at the pose's alpha, gone at alpha 0; painted pixels ramp with the alpha, through DesignCraft too", () => {
  const L = fadeSpec(), S = P.object.setup(L), sc = L.render.scale, R = synthRenders(L, S), paper = hexToRgb(L.palette.paper), M = P.object.compile(L), by = Object.fromEntries(P.object.poses(M).map((p) => [p.name, p]));
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, R.unders))), plan = P.object.drawPlan(L, f), W = R.W, H = R.H, k = f.calibration.exposureK;
  const idle = f.poses.idle.parts.find((p) => p.part === "Lever"); assert.equal(idle.alpha, 0); assert.deepEqual(idle.layers, []); assert.equal(f.poses.idle.opacity.Lever, 0);
  assert.ok(!plan.object.drawings.find((d) => d.id === "idle").shapes.some((s) => s.role === "body" && s.part === "Lever"), "nothing of the lever is drawn at alpha 0");
  assert.ok(plan.object.drawings.find((d) => d.id === "idle").shapes.some((s) => s.role === "body" && s.part === "Plate"), "the plate still is");
  const end = f.poses.end.parts.find((p) => p.part === "Lever"); assert.equal(end.alpha, 1); assert.equal(end.exclusive, false); assert.equal(end.layers[0].band, 0, "full opacity keeps the nested bands");
  const lever = (d) => d.shapes.filter((s) => s.role === "body" && s.part === "Lever"), dark = [], dk = [];
  const probe = []; for (let y = 256; y < 275; y += 2) for (let x = 300; x < 450; x += 2) probe.push(y * W + x);
  for (let i = 0; i < 8; i++) {
    const name = "play-" + i, pp = f.poses[name].parts.find((p) => p.part === "Lever"), a = P.object.opacity(M, "Lever", by[name]), d = plan.object.drawings.find((x) => x.id === name), ls = lever(d);
    assert.ok(pp.exclusive && Math.abs(pp.alpha - a) < 1e-9, name + " exclusive at its alpha"); assert.ok(pp.layers.length >= 2 && pp.layers.every((ly) => ly.what.startsWith("exclusive tone region")), "no nested silhouette");
    assert.ok(ls.every((s) => s.gradient ? s.alpha === 1 && s.gradient.stops.every((t) => Math.abs(t.opacity - a * 100) < 0.01) : Math.abs(s.alpha - Math.round(a * 1000) / 1000) < 1e-9), name + " every shape at the pose's alpha");
    // exclusive: no two lever shapes of one pose overlap (so alphas never stack): the regions are disjoint pixel sets
    const direct = paintShapes(planToPaint(ls), W, H, sc, paper), via = paintShapes(viaDesignCraft({ id: name, shapes: ls }, plan.object.w, plan.object.h), W, H, sc, paper);
    let err = 0, sum = 0, worst = 0, n = 0; probe.forEach((q) => { const src = [R.images[name].data[q * 4], R.images[name].data[q * 4 + 1], R.images[name].data[q * 4 + 2]].map((c) => UNLINv(LINv(c) * k)), want = UNLINv(lumOfEnc([0, 1, 2].map((j) => paper[j] * (1 - a) + src[j] * a)));
      err += Math.abs(greyOf(direct, q) - want); sum += UNLINv(lumOfEnc(paper)) - greyOf(direct, q); worst = Math.max(worst, Math.abs(greyOf(via, q) - greyOf(direct, q))); n++; });
    assert.ok(err / n < 6, name + ": painted lever vs paper (1 - a) + traced colour x a, mean abs grey error " + (err / n).toFixed(2) + " at alpha " + a.toFixed(3)); assert.ok(worst < 1.5, name + ": DesignCraft round trip " + worst.toFixed(2));
    dk.push(sum / n); dark.push(a);
  }
  assert.ok(dk.every((v, i) => i === 0 || v > dk[i - 1]), "painted darkness ramps up over the play frames: " + dk.map((v) => v.toFixed(1)).join(" "));
  const ratios = dk.map((v, i) => v / dark[i]); assert.ok(Math.max(...ratios) / Math.min(...ratios) < 1.25, "painted darkness is proportional to alpha: " + ratios.map((v) => v.toFixed(1)).join(" "));
  const back = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const d = plan.object.drawings.find((x) => x.id === "back-" + i), im = paintShapes(planToPaint(lever(d)), W, H, sc, paper); return probe.reduce((a, q) => a + UNLINv(lumOfEnc(paper)) - greyOf(im, q), 0) / probe.length; });
  assert.ok(back.every((v, i) => i === 0 || v < back[i - 1]) && back[0] < Math.max(...dk) * 1.5, "painted darkness ramps down over the release frames: " + back.map((v) => v.toFixed(1)).join(" "));
  const endImg = paintShapes(planToPaint(lever(plan.object.drawings.find((x) => x.id === "end"))), W, H, sc, paper), idleImg = paintShapes(planToPaint(lever(plan.object.drawings.find((x) => x.id === "idle"))), W, H, sc, paper);
  assert.ok(probe.every((q) => greyOf(idleImg, q) === greyOf({ rgb: Float32Array.from(paper.concat(paper)) }, 0)), "alpha 0 paints nothing"); assert.ok(probe.reduce((a, q) => a + UNLINv(lumOfEnc(paper)) - greyOf(endImg, q), 0) / probe.length > Math.max(...dk), "full opacity is the darkest");
});
t("fade: a part that no longer covers leaves nothing of the part drawn before it (the dark blob); painted frames never darker than their render", () => {
  // The defect (live, painted-full-end.png): an opaque part's silhouette was extended under every part painted after it, a puff
  // floating over bare ground included. When that puff faded to nothing the earlier part's dark base fill stayed behind as an
  // opaque blob. Here the PLATE fades (it is painted after the lever, whose silhouette used to be extended under all of it, bare
  // ground included). Whole frames are painted, every body shape of every part, not only the faded part's own shapes.
  const L = fadeSpec(); L.motions.find((m) => m.id === "veil").part = "Plate"; const S = P.object.setup(L), sc = L.render.scale, R = synthRenders(L, S, { fadePart: "Plate" }), paper = hexToRgb(L.palette.paper), M = P.object.compile(L), by = Object.fromEntries(P.object.poses(M).map((p) => [p.name, p]));
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, R.unders))), plan = P.object.drawPlan(L, f), W = R.W, H = R.H, k = f.calibration.exposureK, paperG = UNLINv(lumOfEnc(paper));
  assert.deepEqual(f.poses.idle.order, ["Lever", "Plate"], "the faded plate is painted after the lever");
  const plateOnly = []; for (let y = 210; y < 470; y += 3) for (let x = 204; x < 276; x += 3) if (R.plate(x, y) && !R.lever(x, y)) plateOnly.push(y * W + x);
  let checked = 0, seenPartial = 0;
  for (const name of ["idle", "play-0", "play-1", "play-2", "play-4", "play-7", "end", "back-0", "back-2", "back-5", "back-7"]) {
    const a = P.object.opacity(M, "Plate", by[name]), d = plan.object.drawings.find((x) => x.id === name), img = paintShapes(planToPaint(d.shapes.filter((s) => s.role === "body")), W, H, sc, paper);
    let err = 0, worstDark = 0;
    plateOnly.forEach((q) => {
      const src = [0, 1, 2].map((j) => UNLINv(LINv(R.images[name].data[q * 4 + j]) * k)), want = UNLINv(lumOfEnc([0, 1, 2].map((j) => paper[j] * (1 - a) + src[j] * a)));
      err += Math.abs(greyOf(img, q) - want); worstDark = Math.max(worstDark, want - greyOf(img, q)); // how much darker than (paper (1 - a) + render x a) it is painted
    });
    assert.ok(err / plateOnly.length < 6, name + ": painted pixels where only the faded part is: mean grey error " + (err / plateOnly.length).toFixed(2) + " at alpha " + a.toFixed(3));
    assert.ok(worstDark < 10, name + ": no pixel of the faded part is painted darker than its render blended at the alpha: worst " + worstDark.toFixed(1) + " grey");
    if (a < 0.004) plateOnly.forEach((q) => assert.ok(Math.abs(greyOf(img, q) - paperG) < 1, name + ": alpha 0 leaves bare paper, got grey " + greyOf(img, q).toFixed(1) + " vs paper " + paperG.toFixed(1)));
    if (a > 0.05 && a < 0.95) seenPartial++;
    checked++;
  }
  assert.equal(checked, 11); assert.ok(seenPartial >= 3, "partial alphas were checked: " + seenPartial);
  // strict: a part fades here, so the underlay pass is required, never guessed
  assert.throws(() => P.object.maskTrace(L, {}, R.images, R.ids, R.shadows), /no underlay part-id render for pose/);
  assert.throws(() => P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, Object.assign({}, R.unders, { "play-3": { w: 10, h: 10, data: new Uint8Array(400) } })), /underlay part-id render 10x10 differs/);
  // the lever is still extended under the plate where the underlay says it really lies there (the overlap): half-faded plate, lever's own silhouette has no hole
  const img1 = paintShapes(planToPaint(plan.object.drawings.find((x) => x.id === "play-1").shapes.filter((s) => s.role === "body" && s.part === "Lever")), W, H, sc, paper);
  const lev = []; for (let y = 254; y < 278; y += 2) for (let x = 292; x < 460; x += 4) if (R.lever(x, y) && !R.plate(x, y)) lev.push(y * W + x);
  assert.ok(lev.every((q) => paperG - greyOf(img1, q) > 10), "the lever's own pixels are painted");
});
t("fade: what lies under a faded part (underlay pass) takes the tone of the nearest visible pixel of its part, not the part's darkest base fill", () => {
  // the plate is on top of the lever where they overlap and fades; the lever's pixels there are hidden in the render but the underlay shows them
  const L = fadeSpec(); L.motions.find((m) => m.id === "veil").part = "Plate"; const S = P.object.setup(L), sc = L.render.scale, R = synthRenders(L, S, { fadePart: "Plate", plateOnTop: true }), paper = hexToRgb(L.palette.paper), M = P.object.compile(L), by = Object.fromEntries(P.object.poses(M).map((p) => [p.name, p]));
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, R.unders))), plan = P.object.drawPlan(L, f), W = R.W, H = R.H;
  const lever = (name) => paintShapes(planToPaint(plan.object.drawings.find((x) => x.id === name).shapes.filter((s) => s.role === "body" && s.part === "Lever")), W, H, sc, paper);
  for (const name of ["idle", "play-0", "play-1", "back-3"]) { // faded (alpha < 1); at alpha 1 the plate covers the lever and the base fill is right
    const img = lever(name), at = (x, y) => greyOf(img, y * W + x); let worst = 0, n = 0;
    for (let y = 254; y < 278; y += 2) for (let x = 246; x < 276; x += 3) { const ref = at(282, y); worst = Math.max(worst, Math.abs(at(x, y) - ref)); n++; }
    assert.ok(n > 60 && worst < 2.5, name + ": the lever under the plate continues the lever's tone just outside it (worst difference " + worst.toFixed(2) + " grey)");
  }
});
t("fade: a faded part seen in front of another part (underlay) is painted after it whatever the mean depths say; a part behind stays behind", () => {
  const L = fadeSpec(), S = P.object.setup(L), R = synthRenders(L, S), M = P.object.compile(L);
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, R.unders)));
  assert.deepEqual(f.poses["play-1"].order, ["Plate", "Lever"], "the lever overlaps the plate in the id pass and the underlay shows the plate under it: lever after plate (mean depth alone had it first)");
  // same lever with the plate in front of it (plateOnTop): the underlay shows the lever under the faded plate, plate after lever
  const L2 = fadeSpec(); L2.motions.find((m) => m.id === "veil").part = "Plate"; const R2 = synthRenders(L2, P.object.setup(L2), { fadePart: "Plate", plateOnTop: true });
  const f2 = JSON.parse(JSON.stringify(P.object.maskTrace(L2, {}, R2.images, R2.ids, R2.shadows, R2.unders))); assert.deepEqual(f2.poses["play-1"].order, ["Lever", "Plate"]);
});
t("fade: tiny tone islands in a faded part do not leave holes (specks of what lies beneath)", () => {
  const islands = [[330, 262], [380, 268], [420, 260]], L = fadeSpec(), S = P.object.setup(L), sc = L.render.scale, R = synthRenders(L, S, { islands }), paper = hexToRgb(L.palette.paper), M = P.object.compile(L), by = Object.fromEntries(P.object.poses(M).map((p) => [p.name, p]));
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, R.images, R.ids, R.shadows, R.unders))), plan = P.object.drawPlan(L, f), W = R.W, H = R.H; let worst = 0, n = 0;
  for (const name of ["play-1", "play-2", "play-4", "back-0"]) {
    const a = P.object.opacity(M, "Lever", by[name]); assert.ok(a > 0.1 && a < 0.999, name + " is a faded pose: " + a);
    const img = paintShapes(planToPaint(plan.object.drawings.find((x) => x.id === name).shapes.filter((s) => s.role === "body" && s.part === "Lever")), W, H, sc, paper);
    islands.forEach(([x, y]) => { for (const [dx, dy] of [[0, 0], [1, 1]]) { const here = greyOf(img, (y + dy) * W + x + dx), nb = greyOf(img, (y + dy) * W + x + dx - 5); worst = Math.max(worst, Math.abs(here - nb)); n++; } });
  }
  assert.ok(n === 24 && worst < 28, "painted island pixels sit within " + worst.toFixed(1) + " grey of the tone 5 px beside them (a ramp steps ~15 grey over 5 px; a hole shows bare paper, 60+ off)");
});
t("blender job: shadow-catcher render, fading materials, resume; Python parses; caps and timeouts raised", () => {
  const job = new Function("return " + bridge.match(/^const BLENDER_JOB_PY = (".*");$/m)[1])();
  for (const needle of ["CATCHER = bool(R.get(\"catcher\"))", "o.visible_camera = False", "o.visible_camera = True", ".shadow.png", "\"shadowPng\"", "Is Shadow Ray", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "1.0 - min(1.0, max(0.0, float(opac[pid])))", "m0.copy()", "hide_render = hide", "\".under.id.png\"", "\"underIdPng\"", ".rec.json", ".job-key", "hashlib.sha256", "report[\"resumed\"]", "has no opacity for the fading part", "fade: part %s has no rendered object to fade"]) assert.ok(job.includes(needle), "job has " + needle);
  const free = job.slice(job.indexOf("def run_free()")), iBeauty = free.indexOf("bpy.ops.render.render(write_still=True)"), iCat = free.indexOf("o.visible_camera = False"), iId = free.indexOf("rec[\"idPng\"] = ");
  assert.ok(iBeauty > 0 && iCat > iBeauty && iId > iCat, "beauty, then the catcher, then the id pass");
  assert.ok(free.indexOf("o.visible_camera = True") > iCat && free.indexOf("o.visible_camera = True") < iId, "camera visibility restored before the id pass");
  const py = spawnSync("python3", ["-c", "import ast,sys; ast.parse(sys.stdin.read())"], { input: job, encoding: "utf8" }); if (py.error) console.log("  (python3 not found: job syntax not checked)"); else assert.equal(py.status, 0, py.stderr);
  assert.match(bridge, /\/\/ \S|\/\*/); assert.match(html, /"pipeline\.blender_script" : "pipeline\.blender_job", dir: PL\.dir \}, 21660000\)/);
  assert.match(bridge, /composer-result too large/); assert.match(bridge, /readBody\(req, 400e6\)/);
});

console.log(n + " checks passed");
