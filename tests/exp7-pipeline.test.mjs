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
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, ids))), idle = f.poses.idle;
  assert.equal(f.mode, "masks"); assert.deepEqual(idle.order.slice().sort(), ["Lever", "Plate"]);
  const pl = idle.parts.find((x) => x.part === "Plate"), lv = idle.parts.find((x) => x.part === "Lever");
  assert.ok(pl.bands >= 2, "plate has two tones"); assert.ok(lv.layers.some((l) => l.gradient), "the lever's ramp becomes a gradient");
  const plan = P.object.drawPlan(L, f); assert.ok(plan.object.drawings.find((d) => d.id === "idle").shapes.filter((s) => s.role === "body").length >= 3);
  // the plate drawn first, under the lever: its silhouette extends under the lever (no seam)
  if (idle.order[0] === "Plate") { const sil = pl.layers[0].loops[0]; assert.ok(Math.max(...sil.map((q) => q[0])) >= 280 / sc - 0.5); }
  assert.deepEqual(idle.holes, []);
  // a through-hole in the plate is drawn as a cut-out of the plate's silhouette, named for the plate whichever part is painted first
  const idsH = Object.assign({}, ids); idsH.idle = mk((x, y) => (x >= 225 && x < 235 && y >= 400 && y < 420) ? [0, 0, 0] : lever(x, y, 0) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]);
  const fH = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, idsH))), iH = fH.poses.idle;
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
  const iS = P.object.maskTrace(L, {}, images, idsS).poses.idle; assert.equal(iS.holes.length, 0); assert.ok(iS.parts.every((pp) => pp.layers.every((l) => (l.holes || []).every((hs) => hs.length === 0))));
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
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, ids))), idle = f.poses.idle;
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
    const idle = P.object.maskTrace(L, {}, images, ids).poses.idle, names = ["Plate", "Lever"];
    assert.equal(idle.holes.length, 0); assert.deepEqual([...idle.order], [names[ringId - 1], names[islandId - 1]]);
  }
});

t("draw plan: one tight shadow per part, light-model offset, no hull slab, no hover tint", () => {
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8")), S = P.object.setup(L), sc = L.render.scale;
  const W = S.cam.renderW, H = S.cam.renderH, codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)];
  const mk = (fill) => { const d = new Uint8Array(W * H * 4); for (let q = 0; q < W * H; q++) { const c = fill(q % W, Math.floor(q / W)); d[q * 4] = c[0]; d[q * 4 + 1] = c[1]; d[q * 4 + 2] = c[2]; d[q * 4 + 3] = 255; } return { w: W, h: H, data: d }; };
  const plate = (x, y) => x >= 200 && x < 280 && y >= 200 && y < 480, lever = (x, y, lift) => x >= 240 && x < 470 && y >= 250 - lift && y < 280 - lift;
  const images = { ground: mk(() => [230, 230, 230]) }, ids = {};
  S.P.forEach((p) => { if (p.hidden) return; const lift = Math.round((p.liftMm || 0) * 2); images[p.name] = mk((x, y) => lever(x, y, lift) ? [120, 100, 200] : plate(x, y) ? [150, 200, 170] : [230, 230, 230]); ids[p.name] = mk((x, y) => lever(x, y, lift) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]); });
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, ids)));
  const inLoop = (Lp, x, y) => { let c = false; for (let i = 0, j = Lp.length - 1; i < Lp.length; j = i++) { const a = Lp[i], b = Lp[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const inShape = (s, x, y) => inLoop(s.anchors.map((a) => a.p), x, y) && !(s.holes || []).some((H) => inLoop(H.map((a) => a.p), x, y));
  const mid = (s) => { const P = s.anchors.map((a) => a.p); return [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length]; };
  const plan = P.object.drawPlan(L, f), idle = plan.object.drawings.find((d) => d.id === "idle"), hover = plan.object.drawings.find((d) => d.id === "hover");
  const shI = idle.shapes.filter((s) => s.role === "shadow"), shH = hover.shapes.filter((s) => s.role === "shadow");
  const parts = [...new Set(f.poses.idle.parts.map((p) => p.part))];
  assert.deepEqual([...new Set(shI.map((s) => s.part))].sort(), parts.slice().sort());
  assert.ok(shI.length >= parts.length, "at least one shadow per part");
  // ink, same alpha on idle and hover (the old hull used the hover pose's darker measured peak)
  assert.ok(shI.every((s) => s.fill === L.palette.ink && shH.some((h) => h.part === s.part && h.fill === s.fill && h.alpha === s.alpha)));
  const pr = P.object.shadowModel(L, S).offsetPerMm, idleP = S.P.find((p) => p.name === "idle"), hoverP = S.P.find((p) => p.name === "hover");
  parts.forEach((name) => {
    const a = shI.find((s) => s.part === name), b = shH.find((s) => s.part === name);
    const hi = P.object.partHeightMm(S, idleP, name), hh = P.object.partHeightMm(S, hoverP, name);
    const ownOf = (pose, part) => f.poses[pose].parts.find((p) => p.part === part).own.loops[0];
    const cen = (Lp) => [Lp.reduce((s, q) => s + q[0], 0) / Lp.length, Lp.reduce((s, q) => s + q[1], 0) / Lp.length];
    const ci = mid(a), ch = mid(b), coI = cen(ownOf("idle", name)), coH = cen(ownOf("hover", name));
    assert.ok(Math.hypot(ci[0] - (coI[0] + pr[0] * hi), ci[1] - (coI[1] + pr[1] * hi)) < 1e-6, name + " idle offset follows the light model");
    assert.ok(Math.hypot(ch[0] - (coH[0] + pr[0] * hh), ch[1] - (coH[1] + pr[1] * hh)) < 1e-6, name + " hover offset follows the light model at the lifted height");
    assert.ok(hh - hi > 0.4, name + " hover is lifted");
  });
  // a point in the gap below the lever and to the right of the plate: the all-parts hull covers it; per-part shadows do not
  const gap = [400 / sc, 400 / sc];
  const hull = { anchors: P.object.shadowHull(L, S, idleP).map((q) => ({ p: q })) };
  assert.ok(inShape(hull, gap[0], gap[1]), "the old hull slab filled the gap");
  assert.ok(shI.every((s) => !inShape(s, gap[0], gap[1])), "tight shadows leave the gap");
  // a through-hole in the plate is a hole in that part's own shadow, not only in the extended body silhouette
  const idsH = Object.assign({}, ids); idsH.idle = mk((x, y) => (x >= 225 && x < 235 && y >= 400 && y < 420) ? [0, 0, 0] : lever(x, y, 0) ? codes[2] : plate(x, y) ? codes[1] : [0, 0, 0]);
  const fH = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, idsH)));
  const plSh = P.object.drawPlan(L, fH).object.drawings.find((d) => d.id === "idle").shapes.filter((s) => s.role === "shadow" && s.part === "Plate");
  assert.ok(plSh.some((s) => (s.holes || []).length >= 1));
  assert.ok(plSh.every((s) => !inShape(s, 230 / sc, 410 / sc)), "the plate's shadow is see-through at the hole");
});
t("draw plan: a pivot ring+cross casts a see-through shadow (4 holes), not a solid disc", () => {
  const L = JSON.parse(readFileSync(new URL("./exp7-object-specs/lever.json", import.meta.url), "utf8")), S = P.object.setup(L), sc = L.render.scale;
  const W = S.cam.renderW, H = S.cam.renderH, codes = [[0, 0, 0], P.object.idColor(1), P.object.idColor(2)];
  const mk = (fill) => { const d = new Uint8Array(W * H * 4); for (let q = 0; q < W * H; q++) { const c = fill(q % W, Math.floor(q / W)); d[q * 4] = c[0]; d[q * 4 + 1] = c[1]; d[q * 4 + 2] = c[2]; d[q * 4 + 3] = 255; } return { w: W, h: H, data: d }; };
  const cx = 240, cy = 340, ring = (x, y) => { const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); return r >= 40 && r < 52; }, cross = (x, y) => (Math.abs(x + 0.5 - cx) < 5 && Math.abs(y + 0.5 - cy) < 52) || (Math.abs(y + 0.5 - cy) < 5 && Math.abs(x + 0.5 - cx) < 52);
  const pivot = (x, y) => ring(x, y) || cross(x, y), lever = (x, y) => x >= 320 && x < 470 && y >= 250 && y < 280;
  const images = { ground: mk(() => [230, 230, 230]) }, ids = {};
  S.P.forEach((p) => { if (p.hidden) return; images[p.name] = mk((x, y) => lever(x, y) ? [150, 120, 200] : pivot(x, y) ? [60, 60, 70] : [230, 230, 230]); ids[p.name] = mk((x, y) => lever(x, y) ? codes[2] : pivot(x, y) ? codes[1] : [0, 0, 0]); });
  const f = JSON.parse(JSON.stringify(P.object.maskTrace(L, {}, images, ids)));
  const sh = P.object.drawPlan(L, f).object.drawings.find((d) => d.id === "idle").shapes.filter((s) => s.role === "shadow" && s.part === "Plate");
  assert.ok(sh.some((s) => (s.holes || []).length === 4), JSON.stringify(sh.map((s) => (s.holes || []).length)));
  const inLoop = (Lp, x, y) => { let c = false; for (let i = 0, j = Lp.length - 1; i < Lp.length; j = i++) { const a = Lp[i], b = Lp[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const inShape = (s, x, y) => inLoop(s.anchors.map((a) => a.p), x, y) && !(s.holes || []).some((H) => inLoop(H.map((a) => a.p), x, y));
  const pr = P.object.shadowModel(L, S).offsetPerMm, h = P.object.partHeightMm(S, S.P.find((p) => p.name === "idle"), "Plate");
  // a quadrant centre (near 240-25, 340-25) plus the model offset is outside the shadow
  const qx = (cx - 25) / sc + pr[0] * h, qy = (cy - 25) / sc + pr[1] * h;
  assert.ok(sh.every((s) => !inShape(s, qx, qy)), "pivot shadow is see-through in a quadrant");
  const rx = (cx + 46) / sc + pr[0] * h, ry = cy / sc + pr[1] * h;
  assert.ok(sh.some((s) => inShape(s, rx, ry)), "the ring itself still casts a shadow");
});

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
  assert.match(bridge, /BRIDGE_VERSION = "0\.9\.4"/);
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
  const autoConnect = html.indexOf("connectBridge()", auto);
  assert.ok(auto >= 0 && proofBranch > auto && proofReturn > proofBranch && autoConnect > proofReturn,
    "composer-proof=1 must return from autorun before any connectBridge() so it does not take over the WS");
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

console.log(n + " checks passed");
