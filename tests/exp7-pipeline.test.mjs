// Unit checks for the pipeline block (d20 and box kinds) in exp7-workflow.html (node tests/exp7-pipeline.test.mjs). No apps, no network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };
const g = P.icosa(ex.object.edgeMm), nums = P.numbering(g);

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
  assert.match(bridge, /const BLENDER_JOB_PY = "# exp7 pipeline Blender job/); assert.match(bridge, /def run_box\(\)/); assert.match(bridge, /geometry\.objFile/); assert.doesNotMatch(bridge, /name === "gate\.approve"/);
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
  const G = P.box.geo(bx), o = bx.object, L = o.lengthMm, W = o.widthMm, H = o.heightMm, w = o.wallMm;
  assert.deepEqual(JSON.parse(JSON.stringify(G.parts.map((p) => p.id))), ["Body", "FlapXp", "FlapXn", "FlapYp", "FlapYn", "TapeYp", "TapeYn"]);
  assert.equal(G.faces.filter((f) => f.part === "Body").length, 14);
  assert.ok(Math.abs(G.bodyVolumeMm3 - (L * W * (H - w) - (L - 2 * w) * (W - 2 * w) * (H - 2 * w) - 2 * w * (W - 2 * w) * w)) < 1e-6);
  G.parts.filter((p) => p.id !== "Body").forEach((p) => assert.equal(G.faces.filter((f) => f.part === p.id).length, 6));
});
t("box hinges: flaps turn about their own top edge, outward and up; tape follows its flap", () => {
  const G = P.box.geo(bx);
  G.parts.filter((p) => p.pivot).forEach((p) => {
    const R = P.box.rotAxis(p.axis, 90), c = p.V.reduce((a, v) => [a[0] + v[0] / p.V.length, a[1] + v[1] / p.V.length, a[2] + v[2] / p.V.length], [0, 0, 0]);
    const q = P.mv3(R, [c[0] - p.pivot[0], c[1] - p.pivot[1], c[2] - p.pivot[2]]); assert.ok(q[2] > 20, p.id + " goes up");
    assert.ok(p.V.some((v) => Math.abs(v[0] - p.pivot[0]) + Math.abs(v[1] - p.pivot[1]) < 1e-9 || (p.axis[0] && Math.abs(v[1] - p.pivot[1]) < 1e-9 && Math.abs(v[2] - p.pivot[2]) < 1e-9) || (p.axis[1] && Math.abs(v[0] - p.pivot[0]) < 1e-9 && Math.abs(v[2] - p.pivot[2]) < 1e-9)) || p.kind === "tape", p.id + " hinge on an edge");
  });
  assert.equal(G.parts.find((p) => p.id === "TapeYp").follows, "FlapYp");
});
t("box opening: long flaps lead, short follow, overshoot then settle at openDeg", () => {
  const A = (u) => P.box.angles(bx, u), O = bx.poses.openDeg;
  assert.equal(A(0).FlapYp, 0); assert.equal(A(0.3).FlapXp, 0); assert.ok(A(0.3).FlapYp > 30);
  assert.ok(Math.abs(A(1).FlapYp - O) < 1e-9 && Math.abs(A(1).FlapXp - O) < 1e-9);
  let mx = 0; for (let u = 0; u <= 1; u += 0.01) mx = Math.max(mx, A(u).FlapXp); assert.ok(Math.abs(mx - O - bx.poses.overshootDeg) < 0.05);
  const names = P.box.poses(bx).map((p) => p.name); assert.deepEqual(names.filter((n) => /^opening-/.test(n)).length, bx.poses.openFrames); ["closed", "hover", "pressed", "open", "open-hover", "open-pressed", "ground"].forEach((n) => assert.ok(names.includes(n)));
});
t("box params: SolidCraft plan expects every body; hinge tests land on the analytic bbox; id colours distinct", () => {
  const prm = P.box.params(bx), sp = P.box.solidPlan(prm);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(sp.expect).sort())), JSON.parse(JSON.stringify(prm.geometry.parts.map((p) => p.id).sort()))); assert.equal(sp.hinges.length, 4);
  const seen = new Set(prm.idColors.map((c) => c.join(","))); assert.equal(seen.size, prm.idColors.length);
  assert.equal(prm.geometry.objFile, "box.obj"); assert.ok(prm.frustum.chosenOk);
});
t("box state table: click path within 120 ms, open and close both reachable", () => {
  const st = P.box.stateTable(bx).json; assert.deepEqual(JSON.parse(JSON.stringify(P.checkStateTable(st))), []);
  assert.ok(st.transitions.some((x) => x.from === "pressed" && x.to === "opening")); assert.ok(st.transitions.some((x) => x.from === "openPressed" && x.to === "closing"));
});
t("box face-id decoding: exact and dithered colours map back; strange colours are counted", () => {
  const codes = [[0, 0, 0], P.box.idColor(1), P.box.idColor(2)], d = new Uint8Array([...codes[1], 255, codes[2][0] + 1, codes[2][1] - 1, codes[2][2], 255, 1, 1, 1, 255, 250, 5, 250, 255]);
  const r = P.box.decodeIds({ w: 4, h: 1, data: d }, codes); assert.deepEqual(Array.from(r.fid), [1, 2, 0, 255]); assert.equal(r.unknown, 1);
});
console.log(n + " checks passed");
