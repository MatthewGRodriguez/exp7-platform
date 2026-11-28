// node tests/exp7-composer/composer-lib.test.mjs
import assert from "node:assert/strict";
import {
  FORMAT, VIEW_LAYERS, CURSOR_IDS, HANDLE_SCALE_CURSOR,
  quadMatrix, apply, inv3, H_of, handlesOf, frameOf,
  beginDrag, applyDrag, isProjective, isProportional,
  hitGizmo, cursorForHit, nearBorder,
  gizmoPlacements, gizmoDrawnPlacements, gizmoHandlePoints, gizmoArtScale, gizmoScreenSize, GIZMO_SCREEN_PX, GIZMO_HANDLE_MAX_CSS,
  transformPoint, handleArtRotation,
  paintOrder, reorderLayer, moveLayer,
  saveComposition, checkComposition, loadComposition,
  recordInteraction, livePointerPairs, matrixChanged, mapChanged, hitThroughInverse,
  projectiveCapability, layoutContentBounds, tightInkBounds,
  fitUniformScale, linearStretchRatio, isUniformScale, fittedContentQuad, hugContentQuad,
  nodePaintedText, fieldValueOf, shouldAttachField, atlasItemName, fieldRecords,
  resolveDisplayDpr, eventToCanvas, canvasToClient
} from "./composer-lib.mjs";

let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };

const layer = (o = {}) => Object.assign({
  comp: "budget", name: "Calendar", visible: true, locked: false,
  w: 390, h: 200, q: [[10, 20], [10 + 195, 20], [10 + 195, 20 + 100], [10, 20 + 100]],
  pivot: [10 + 97.5, 20 + 50], taps: 0
}, o);

t("eight fixture views and 14 cursors", () => {
  assert.equal(VIEW_LAYERS.length, 8);
  assert.deepEqual(VIEW_LAYERS.map((x) => x[0]), ["budget", "budget_board", "reqs", "resources", "board_expense", "board_income", "board_debt", "board_asset"]);
  assert.equal(CURSOR_IDS.length, 14);
  assert.ok(CURSOR_IDS.includes("perspective") && CURSOR_IDS.includes("pivot") && CURSOR_IDS.includes("distort"));
});

t("quadMatrix maps the four rect corners to the quad, and the inverse maps back", () => {
  const r = [0, 0, 390, 200], q = [[100, 40], [500, 10], [560, 260], [80, 280]];
  const H = quadMatrix(r, q), Hi = inv3(H);
  const corners = [[0, 0], [390, 0], [390, 200], [0, 200]];
  corners.forEach((c, i) => {
    const p = apply(H, c[0], c[1]);
    assert.ok(Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) < 1e-6, "corner " + i + " " + p);
    const back = apply(Hi, p[0], p[1]);
    assert.ok(Math.hypot(back[0] - c[0], back[1] - c[1]) < 1e-6);
  });
  assert.ok(isProjective(H));
});

t("axis-aligned scale+translate is affine (h6=h7=0)", () => {
  const L = layer();
  const H = H_of(L);
  assert.ok(!isProjective(H, 1e-9));
  const p = apply(H, L.w / 2, L.h / 2);
  assert.ok(Math.hypot(p[0] - L.pivot[0], p[1] - L.pivot[1]) < 1e-6);
});

t("corner scale is proportional by default; Shift frees; the matrix and a mapped pixel change", () => {
  const L = layer(), H0 = H_of(L), pt = [L.w, L.h];
  const g = { kind: "handle", i: 4 }; // SE
  const d = beginDrag(L, L.q[2], g, {});
  assert.equal(d.mode, "scale");
  applyDrag(L, d, [L.q[2][0] + 80, L.q[2][1] + 80], { shift: false });
  assert.ok(isProportional(L), L.q);
  const H1 = H_of(L);
  assert.ok(matrixChanged(H0, H1));
  assert.ok(mapChanged(H0, H1, pt) > 10, mapChanged(H0, H1, pt));
  const L2 = layer();
  const d2 = beginDrag(L2, L2.q[2], g, {});
  applyDrag(L2, d2, [L2.q[2][0] + 80, L2.q[2][1] + 8], { shift: true });
  assert.equal(isProportional(L2, 0.05), false);
});

t("rotate around a movable pivot; Shift snaps to 15 deg", () => {
  const L = layer(); L.pivot = [100, 100];
  const start = [200, 100], g = { kind: "rotate", i: 2 };
  const d = beginDrag(L, start, g, {});
  assert.equal(d.mode, "rotate");
  const tgt = [100, 200]; // +90 deg, not on a 15-grid from 0 if we snap? 90 is on the grid
  applyDrag(L, d, tgt, { shift: true });
  const ang = Math.atan2(L.q[1][1] - L.q[0][1], L.q[1][0] - L.q[0][0]) * 180 / Math.PI;
  assert.ok(Math.abs(ang / 15 - Math.round(ang / 15)) < 1e-6, ang);
  assert.deepEqual(L.pivot, [100, 100]);
});

t("move translates the quad and the pivot together", () => {
  const L = layer(), p0 = L.pivot.slice(), q0 = L.q[0].slice();
  const d = beginDrag(L, [50, 50], { kind: "move" }, {});
  applyDrag(L, d, [80, 70], {});
  assert.deepEqual(L.q[0], [q0[0] + 30, q0[1] + 20]);
  assert.deepEqual(L.pivot, [p0[0] + 30, p0[1] + 20]);
});

t("Cmd+corner distorts only that corner; Cmd+Shift+edge skews; Cmd+Opt+Shift is projective", () => {
  const L = layer(), q0 = L.q.map((c) => c.slice());
  let d = beginDrag(L, q0[2], { kind: "handle", i: 4 }, { cmd: true });
  assert.equal(d.mode, "distort");
  applyDrag(L, d, [q0[2][0] + 40, q0[2][1] + 25], {});
  assert.ok(Math.abs(L.q[2][0] - q0[2][0] - 40) < 1e-6);
  assert.equal(L.q[0][0], q0[0][0]);
  const L2 = layer();
  const mid = [(q0[0][0] + q0[1][0]) / 2, q0[0][1]];
  d = beginDrag(L2, mid, { kind: "handle", i: 1 }, { cmd: true, shift: true });
  assert.equal(d.mode, "skew");
  applyDrag(L2, d, [mid[0] + 60, mid[1]], {});
  assert.ok(Math.abs(L2.q[0][0] - q0[0][0] - 60) < 1e-6);
  assert.ok(Math.abs(L2.q[3][0] - q0[3][0]) < 1e-6);
  const L3 = layer();
  d = beginDrag(L3, q0[1], { kind: "handle", i: 2 }, { cmd: true, alt: true, shift: true });
  assert.equal(d.mode, "perspective");
  applyDrag(L3, d, [q0[1][0], q0[1][1] - 50], {});
  assert.ok(isProjective(H_of(L3)));
});

t("empty gizmo space is see-through: interior of the view is not a move hit; the border is", () => {
  const L = layer(), P = { hit: 12, rotIn: 6, rotOut: 24, border: 8 };
  /* centre is the pivot; pick an interior point away from chrome */
  const inside = apply(H_of(L), L.w * 0.3, L.h * 0.3);
  assert.equal(hitGizmo(inside, L, P), null);
  const onBorder = apply(H_of(L), 2, L.h * 0.3);
  const hb = hitGizmo(onBorder, L, P);
  assert.ok(hb && hb.kind === "move", hb);
  const outside = [1000, 800];
  assert.equal(hitGizmo(outside, L, P), null);
  assert.ok(nearBorder(onBorder, L, 8));
});

t("handle / pivot / rotate win over the border; locked or hidden layers are not hittable", () => {
  const L = layer(), P = { hit: 12, rotIn: 6, rotOut: 24, border: 8 };
  const hs = handlesOf(L.q);
  assert.equal(hitGizmo(hs[0], L, P).kind, "handle");
  assert.equal(hitGizmo(L.pivot, L, P).kind, "pivot");
  const rot = [hs[2][0] + 12, hs[2][1] - 12];
  assert.equal(hitGizmo(rot, L, P).kind, "rotate");
  L.locked = true; assert.equal(hitGizmo(hs[0], L, P), null);
  L.locked = false; L.visible = false; assert.equal(hitGizmo(hs[0], L, P), null);
});

t("cursors: 8 handle directions, modifier cursors, 14 names", () => {
  assert.equal(cursorForHit({ kind: "handle", i: 0 }, {}), "scale-nwse");
  assert.equal(cursorForHit({ kind: "handle", i: 1 }, {}), "scale-ns");
  assert.equal(cursorForHit({ kind: "handle", i: 2 }, {}), "scale-nesw");
  assert.equal(cursorForHit({ kind: "handle", i: 4 }, { cmd: true }), "distort");
  assert.equal(cursorForHit({ kind: "handle", i: 1 }, { cmd: true, shift: true }), "skew-x");
  assert.equal(cursorForHit({ kind: "handle", i: 2 }, { cmd: true, alt: true, shift: true }), "perspective");
  assert.equal(cursorForHit({ kind: "pivot" }, {}), "pivot");
  assert.equal(HANDLE_SCALE_CURSOR.length, 8);
});

t("authored handle placements sit on the 8 box points; pivot on the pivot", () => {
  const L = layer();
  const parts = {
    Handle: { name: "Handle", center: [86.5, 115.75], bbox: [68.5, 99, 104.5, 132.5], paths: [] },
    Pivot: { name: "Pivot", center: [156.75, 116], bbox: [126, 87, 187.5, 145], paths: [] },
    RotateArc: { name: "RotateArc", center: [232.25, 122], bbox: [203, 94.5, 261.5, 149.5], paths: [] }
  };
  const pl = gizmoPlacements(L, parts);
  assert.equal(pl.filter((x) => x.kind === "handle").length, 8);
  assert.equal(pl.filter((x) => x.kind === "rotate").length, 4);
  assert.equal(pl.filter((x) => x.kind === "pivot").length, 1);
  const hs = handlesOf(L.q);
  pl.filter((x) => x.kind === "handle").forEach((p, i) => {
    assert.ok(Math.hypot(p.at[0] - hs[i][0], p.at[1] - hs[i][1]) < 1e-9);
    const mapped = transformPoint(p, parts.Handle.center[0], parts.Handle.center[1]);
    assert.ok(Math.hypot(mapped[0] - hs[i][0], mapped[1] - hs[i][1]) < 1e-9);
    assert.ok(Number.isFinite(handleArtRotation(i)));
  });
  const pv = pl.find((x) => x.kind === "pivot");
  assert.deepEqual(pv.at, L.pivot);
});

t("gizmo handle count is exactly 8 + pivot drawn, 4 rotate zones hit-only, handle ≤12 CSS px", () => {
  const L = layer();
  const parts = {
    Handle: { name: "Handle", center: [86.5, 115.75], bbox: [68.5, 99, 104.5, 132.5], paths: [] },
    Pivot: { name: "Pivot", center: [156.75, 116], bbox: [126, 87, 187.5, 145], paths: [] },
    RotateArc: { name: "RotateArc", center: [232.25, 122], bbox: [203, 94.5, 261.5, 149.5], paths: [] }
  };
  const pl = gizmoPlacements(L, parts);
  const drawn = gizmoDrawnPlacements(L, parts);
  assert.equal(pl.filter((x) => x.kind === "handle").length, 8);
  assert.equal(pl.filter((x) => x.kind === "pivot").length, 1);
  assert.equal(pl.filter((x) => x.kind === "rotate").length, 4);
  assert.ok(pl.filter((x) => x.kind === "rotate").every((x) => x.draw === false), "rotate zones must not be drawn");
  assert.equal(drawn.length, 9, "drawn gizmo is 8 handles + 1 pivot");
  assert.equal(drawn.filter((x) => x.kind === "handle").length, 8);
  assert.equal(drawn.filter((x) => x.kind === "pivot").length, 1);
  assert.equal(drawn.filter((x) => x.kind === "rotate").length, 0);
  const h = pl.find((x) => x.kind === "handle");
  const sz = gizmoScreenSize(parts.Handle, h.scale);
  const pv = pl.find((x) => x.kind === "pivot");
  const psz = gizmoScreenSize(parts.Pivot, pv.scale);
  assert.ok(Math.abs(sz.max - GIZMO_SCREEN_PX.handle) <= 1, "handle CSS size " + sz.max + " != " + GIZMO_SCREEN_PX.handle);
  assert.ok(sz.max <= GIZMO_HANDLE_MAX_CSS, "handle " + sz.max + " must be ≤ " + GIZMO_HANDLE_MAX_CSS);
  assert.ok(Math.abs(psz.max - GIZMO_SCREEN_PX.pivot) <= 1, "pivot CSS size " + psz.max);
  assert.ok(psz.max <= 14, "pivot stays near 12 CSS px");
  const s1 = gizmoArtScale(parts.Handle, GIZMO_SCREEN_PX.handle);
  const sWrong = s1 * 2;
  assert.equal(s1, gizmoArtScale(parts.Handle, GIZMO_SCREEN_PX.handle));
  assert.ok(Math.abs(gizmoScreenSize(parts.Handle, sWrong).max - GIZMO_SCREEN_PX.handle) > 1);
  assert.ok(Math.abs(h.scale - s1) <= 1e-9);
});

t("handle positions follow the full matrix including perspective, within 1px; old mid-of-corners fails", () => {
  /* Strong perspective: the image of the top-edge midpoint is not the midpoint of the screen edge. */
  const L = layer({
    w: 200, h: 120,
    q: [[40, 40], [360, 30], [300, 280], [20, 200]],
    pivot: [180, 140]
  });
  const H = H_of(L);
  const pts = gizmoHandlePoints(L);
  assert.equal(pts.length, 8);
  const local = [[0, 0], [L.w / 2, 0], [L.w, 0], [L.w, L.h / 2], [L.w, L.h], [L.w / 2, L.h], [0, L.h], [0, L.h / 2]];
  pts.forEach((p, i) => {
    const mapped = apply(H, local[i][0], local[i][1]);
    const d = Math.hypot(p[0] - mapped[0], p[1] - mapped[1]);
    assert.ok(d <= 1, "handle " + i + " is " + d + "px from H*local");
  });
  /* Corners must sit on the transformed quad corners. */
  [[0, 0], [2, 1], [4, 2], [6, 3]].forEach(([hi, qi]) => {
    const d = Math.hypot(pts[hi][0] - L.q[qi][0], pts[hi][1] - L.q[qi][1]);
    assert.ok(d <= 1, "corner handle " + hi + " is " + d + "px from q[" + qi + "]");
  });
  const oldMid = handlesOf(L.q)[1];
  const newMid = pts[1];
  const drift = Math.hypot(oldMid[0] - newMid[0], oldMid[1] - newMid[1]);
  assert.ok(drift > 1, "expected old mid(q0,q1) to drift from H*mid under perspective, got " + drift);
  const parts = {
    Handle: { name: "Handle", center: [86.5, 115.75], bbox: [68.5, 99, 104.5, 132.5], paths: [] },
    Pivot: { name: "Pivot", center: [156.75, 116], bbox: [126, 87, 187.5, 145], paths: [] },
    RotateArc: { name: "RotateArc", center: [232.25, 122], bbox: [203, 94.5, 261.5, 149.5], paths: [] }
  };
  const pl = gizmoPlacements(L, parts);
  pl.filter((x) => x.kind === "handle").forEach((p, i) => {
    const d = Math.hypot(p.at[0] - pts[i][0], p.at[1] - pts[i][1]);
    assert.ok(d <= 1, "placement handle " + i + " is " + d + "px from H-mapped anchor");
  });
});

t("layer reorder changes paint order (later paints on top); hidden layers drop out", () => {
  const layers = [layer({ comp: "a", name: "A" }), layer({ comp: "b", name: "B" }), layer({ comp: "c", name: "C", visible: false })];
  assert.deepEqual(paintOrder(layers).map((L) => L.comp), ["a", "b"]);
  const up = reorderLayer(layers, 0, 2); // A was bottom, now top
  assert.deepEqual(up.map((L) => L.comp), ["b", "c", "a"]);
  assert.deepEqual(paintOrder(up).map((L) => L.comp), ["b", "a"]);
  const mv = moveLayer(layers, 0, 1);
  assert.deepEqual(mv.map((L) => L.comp), ["b", "a", "c"]);
  assert.throws(() => reorderLayer(layers, 0, 9), /out of range/);
});

t("save / load exp7-composition/1; real financial data is refused", () => {
  const layers = [layer(), layer({ comp: "reqs", name: "Plan", q: [[400, 20], [600, 20], [600, 220], [400, 220]], pivot: [500, 120] })];
  const rec = saveComposition(layers, { w: 1280, h: 900 });
  assert.equal(rec.format, FORMAT);
  assert.equal(rec.data, "made-up fixtures");
  assert.equal(checkComposition(rec).join(), "");
  const bad = JSON.parse(JSON.stringify(rec)); bad.format = "nope";
  assert.ok(checkComposition(bad).length);
  const real = JSON.parse(JSON.stringify(rec)); real.data = "Matthew's real budget";
  assert.match(checkComposition(real).join(), /made-up fixtures/);
  layers[0].q = layers[0].q.map((c) => [c[0] + 99, c[1] + 7]);
  loadComposition(rec, layers);
  assert.equal(layers[0].q[0][0], 10);
  assert.equal(layers[1].pivot[0], 500);
});

t("taps land through the inverse map: a point on the quad is inside the view rect, a desk point is not", () => {
  const L = layer();
  L.q = [[380, 80], [380 + L.w * 1.2, 30], [380 + L.w * 1.2, 30 + L.h * 1.3], [380, 80 + L.h * 1.05]];
  const H = H_of(L);
  const mid = apply(H, L.w / 2, L.h / 2);
  const a = hitThroughInverse(H, mid[0], mid[1], L.w, L.h);
  assert.ok(a.inRect);
  assert.ok(Math.hypot(a.local[0] - L.w / 2, a.local[1] - L.h / 2) < 1e-6);
  const b = hitThroughInverse(H, 0, 0, L.w, L.h);
  assert.equal(b.inRect, false);
});

t("interaction log records live transforms", () => {
  const log = [];
  recordInteraction(log, { type: "begin", mode: "scale", view: "budget", at: "2026-11-28T15:00:00Z", source: "pointer" });
  recordInteraction(log, { type: "end", mode: "scale", view: "budget", source: "pointer" });
  assert.equal(log.length, 2);
  assert.equal(log[0].mode, "scale");
  assert.equal(log[0].source, "pointer");
});

t("live-interactions counts only source=pointer begin+end pairs; proof and untagged begins do not pass", () => {
  const officialFalsePass = [
    { at: "2026-11-28T17:50:38.085Z", type: "begin", mode: "scale", view: "budget", h: 4 },
    { at: "2026-11-28T17:50:38.167Z", type: "begin", mode: "scale", view: "budget", h: 4 },
    { at: "2026-11-28T17:50:38.170Z", type: "begin", mode: "rotate", view: "budget", h: 2 },
    { at: "2026-11-28T17:50:38.190Z", type: "begin", mode: "skew", view: "budget", h: 1 },
    { at: "2026-11-28T17:50:38.207Z", type: "begin", mode: "distort", view: "budget", h: 4 },
    { at: "2026-11-28T17:50:38.225Z", type: "begin", mode: "perspective", view: "budget", h: 2 }
  ];
  assert.equal(livePointerPairs(officialFalsePass).length, 0, "the official 11:50 CT untagged proof begins must stay blocked");

  const proof = [];
  recordInteraction(proof, { type: "begin", mode: "scale", view: "budget", source: "proof" });
  recordInteraction(proof, { type: "end", mode: "scale", view: "budget", source: "proof" });
  assert.equal(livePointerPairs(proof).length, 0);

  const beginOnly = [];
  recordInteraction(beginOnly, { type: "begin", mode: "rotate", view: "budget", source: "pointer" });
  assert.equal(livePointerPairs(beginOnly).length, 0, "a pointer begin without end is not a pair");

  const live = [];
  recordInteraction(live, { type: "begin", mode: "rotate", view: "budget", source: "pointer" });
  recordInteraction(live, { type: "end", mode: "rotate", view: "budget", source: "pointer" });
  recordInteraction(live, { type: "begin", mode: "scale", view: "budget", source: "proof" });
  recordInteraction(live, { type: "end", mode: "scale", view: "budget", source: "proof" });
  recordInteraction(live, { type: "reorder", from: 0, to: 1, source: "pointer" });
  assert.equal(livePointerPairs(live).length, 1);
  assert.equal(livePointerPairs(live)[0].begin.mode, "rotate");
  assert.equal(livePointerPairs(live)[0].end.type, "end");
});

t("projectiveCapability states clearly when the page JRender lacks PR #53", () => {
  const no = projectiveCapability({});
  assert.equal(no.hasQuadMatrix, false);
  assert.match(no.detail, /8be9160/);
  assert.match(no.detail, /ash\/projective-groups/);
  const yes = projectiveCapability({ quadMatrix: quadMatrix, DLScene: { prototype: { setGroupMatrix: function () {} } } });
  assert.equal(yes.hasQuadMatrix, true);
});


t("loadComposition applies a layer pose when artboard/data are omitted; a bad layer still fails", () => {
  const layers = [
    { comp: "budget", name: "Calendar", visible: true, locked: false, w: 100, h: 80, q: [[0,0],[100,0],[100,80],[0,80]], pivot: [50,40] },
  ];
  loadComposition({ format: "exp7-composition/1", layers: [{ view: "budget", visible: false, locked: true, quad: [[1,1],[2,1],[2,2],[1,2]], pivot: [1.5, 1.5] }] }, layers);
  assert.equal(layers[0].visible, false);
  assert.equal(layers[0].locked, true);
  assert.deepEqual(layers[0].q[0], [1, 1]);
  assert.throws(() => loadComposition({ format: "exp7-composition/1", layers: [{ visible: true, locked: false, quad: [[0,0],[1,0],[1,1],[0,1]], pivot: [0,0] }] }, layers));
});


t("layoutContentBounds unions node hits and rects; empty layout is empty", () => {
  const b = layoutContentBounds({
    H: 800,
    nodes: [
      { hit: [10, 20, 100, 50], items: [["rect", 10, 20, 100, 50, [255, 255, 255, 255]]] },
      { hit: [10, 200, 80, 40], items: [["rrect", 10, 200, 80, 40, 4, [255, 255, 255, 255]]] }
    ]
  });
  assert.equal(b.empty, false);
  assert.equal(b.x, 10);
  assert.equal(b.y, 20);
  assert.equal(b.w, 100);
  assert.equal(b.h, 220);
  const e = layoutContentBounds({ H: 800, nodes: [] });
  assert.equal(e.empty, true);
});



t("tightInkBounds hugs a solid card and ignores a far clip-edge hairline", () => {
  const artW = 1280, artH = 900;
  const col = new Uint32Array(artW), row = new Uint32Array(artH);
  const x0 = 338, x1 = 647, y0 = 24, y1 = 173; /* ~310 x 150 card */
  for (let x = x0; x <= x1; x++) col[x] = y1 - y0 + 1;
  for (let y = y0; y <= y1; y++) row[y] = x1 - x0 + 1;
  /* 1-px layout-width hairline 50 px to the right, even if it is full height */
  col[701] = y1 - y0 + 1;
  const ink = (x1 - x0 + 1) * (y1 - y0 + 1) + (y1 - y0 + 1);
  const b = tightInkBounds(col, row, artW, artH, ink);
  assert.equal(b.empty, false);
  assert.equal(b.x, 338);
  assert.equal(b.y, 24);
  assert.equal(b.w, 310);
  assert.equal(b.h, 150);
  assert.ok(b.raw.w >= 364, "raw min/max still sees the hairline");
});

t("tightInkBounds keeps a 2 px rounded cap fringe next to the solid body", () => {
  const artW = 400, artH = 200;
  const col = new Uint32Array(artW), row = new Uint32Array(artH);
  for (let x = 20; x <= 219; x++) col[x] = 80;
  col[18] = 8; col[19] = 20; col[220] = 20; col[221] = 8; /* cap fringe */
  for (let y = 10; y <= 89; y++) row[y] = 200;
  row[8] = 40; row[9] = 80; row[90] = 80; row[91] = 40;
  const b = tightInkBounds(col, row, artW, artH, 200 * 80);
  assert.equal(b.x, 18);
  assert.equal(b.y, 8);
  assert.equal(b.w, 204);
  assert.equal(b.h, 84);
});

t("H_of maps the content origin, not 0,0, when originX/originY are set", () => {
  const L = { originX: 13, originY: 14, w: 364, h: 807, q: [[24, 24], [213, 24], [213, 444], [24, 444]] };
  const H = H_of(L);
  const a = apply(H, 13, 14), b = apply(H, 13 + 364, 14 + 807);
  assert.ok(Math.hypot(a[0] - 24, a[1] - 24) < 1e-6, "origin maps to q[0]");
  assert.ok(Math.hypot(b[0] - 213, b[1] - 444) < 1e-6, "far content corner maps to q[2]");
  const H0 = H_of({ w: 364, h: 807, q: L.q });
  const c = apply(H0, 13, 14);
  assert.ok(Math.hypot(c[0] - 24, c[1] - 24) > 2, "the old 0,0 source does not put the painted origin on q[0]");
});


t("resolveDisplayDpr uses the real devicePixelRatio even when proofs or a resultToken are set", () => {
  assert.equal(resolveDisplayDpr({ devicePixelRatio: 2, proof: true, resultToken: "g11-x" }), 2);
  assert.equal(resolveDisplayDpr({ devicePixelRatio: 2 }), 2);
  assert.equal(resolveDisplayDpr({ explicit: 1, devicePixelRatio: 2 }), 1);
  assert.equal(resolveDisplayDpr({ explicit: "2", devicePixelRatio: 1 }), 2);
  assert.equal(resolveDisplayDpr({}), 1);
});

t("fitUniformScale shrinks to the box and never stretches", () => {
  assert.equal(fitUniformScale(200, 100, 200, 100), 1);
  assert.equal(fitUniformScale(200, 100, 400, 200), 1, "a larger box does not stretch");
  assert.ok(Math.abs(fitUniformScale(200, 100, 100, 100) - 0.5) < 1e-12);
  assert.ok(Math.abs(fitUniformScale(200, 100, 200, 40) - 0.4) < 1e-12);
});

t("fittedContentQuad is a uniform shrink inside the bounds; it does not stretch to fill", () => {
  const box = [[0, 0], [200, 0], [200, 50], [0, 50]];
  const fit = fittedContentQuad(box, 200, 100);
  assert.ok(Math.abs(fit.k - 0.5) < 1e-12);
  assert.ok(Math.abs(fit.fitW - 100) < 1e-9 && Math.abs(fit.fitH - 50) < 1e-9);
  assert.ok(Math.hypot(fit.quad[1][0] - 100, fit.quad[1][1] - 0) < 1e-9);
  assert.ok(Math.hypot(fit.quad[2][0] - 100, fit.quad[2][1] - 50) < 1e-9);
  const H = H_of({ originX: 0, originY: 0, w: 200, h: 100, q: fit.quad });
  assert.ok(isUniformScale(H), "mapping content onto the fitted quad is not a stretch, ratio=" + linearStretchRatio(H));
});

t("affine stretch of a box is detectable as a non-uniform H (the old scale behaviour)", () => {
  const L0 = layer();
  const stretched = { originX: 0, originY: 0, w: L0.w, h: L0.h, q: [L0.q[0], L0.q[1], [L0.q[2][0], L0.q[0][1] + (L0.q[2][1] - L0.q[0][1]) * 0.5], [L0.q[3][0], L0.q[0][1] + (L0.q[3][1] - L0.q[0][1]) * 0.5]] };
  const H = H_of(stretched);
  assert.ok(linearStretchRatio(H) > 1.2, "halving only the height is a stretch, ratio=" + linearStretchRatio(H));
});

t("eventToCanvas maps client coords through getBoundingClientRect without multiplying by dpr, including when the canvas is scrolled or CSS-scaled", () => {
  const rect = { left: 40, top: 80, width: 1560, height: 940 };
  const p = eventToCanvas({ clientX: 40 + 100, clientY: 80 + 50 }, rect, 1560, 940);
  assert.ok(Math.hypot(p[0] - 100, p[1] - 50) < 1e-9);
  const scrolled = { left: -200, top: -60, width: 1560, height: 940 };
  const q = eventToCanvas({ clientX: 12, clientY: 20 }, scrolled, 1560, 940);
  assert.ok(Math.hypot(q[0] - 212, q[1] - 80) < 1e-9);
  const squashed = { left: 0, top: 0, width: 780, height: 470 };
  const r = eventToCanvas({ clientX: 390, clientY: 235 }, squashed, 1560, 940);
  assert.ok(Math.hypot(r[0] - 780, r[1] - 470) < 1e-9);
  const back = canvasToClient(780, 470, squashed, 1560, 940);
  assert.ok(Math.hypot(back.clientX - 390, back.clientY - 235) < 1e-9);
  const mid = canvasToClient(100, 50, rect, 1560, 940);
  const hit = eventToCanvas(mid, rect, 1560, 940);
  assert.ok(Math.hypot(hit[0] - 100, hit[1] - 50) < 1, "round-trip is within 1 CSS px");
});


t("hugContentQuad follows content height and does not keep a short box when the view grows", () => {
  const box = [[0, 0], [364, 0], [364, 150], [0, 150]];
  const fit = hugContentQuad(box, 364, 300);
  assert.ok(Math.abs(fit.fitH - 300) < 1e-6 && Math.abs(fit.fitW - 364) < 1e-6);
  const qh = Math.hypot(fit.quad[3][0] - fit.quad[0][0], fit.quad[3][1] - fit.quad[0][1]);
  assert.ok(Math.abs(qh - 300) < 1e-6, "gizmo height follows the laid-out view, got " + qh);
  assert.ok(isUniformScale(H_of({ originX: 0, originY: 0, w: 364, h: 300, q: fit.quad })));
});

t("hugContentQuad keeps the existing box width when the laid-out content is narrower", () => {
  const box = [[0, 0], [364, 0], [364, 150], [0, 150]];
  const fit = hugContentQuad(box, 338, 300);
  const qw = Math.hypot(fit.quad[1][0] - fit.quad[0][0], fit.quad[1][1] - fit.quad[0][1]);
  const qh = Math.hypot(fit.quad[3][0] - fit.quad[0][0], fit.quad[3][1] - fit.quad[0][1]);
  assert.ok(Math.abs(qw - 364) < 1e-6, "width stays 364, got " + qw);
  assert.ok(Math.abs(qh - 300) < 1e-6, "height follows content, got " + qh);
});



t("fieldValueOf reads ren: names from the atlas (or V.ren) and does not default a named field to empty", () => {
  const L = { A: { items: { pay11: { id: "pay11", name: "Paycheck" } } }, V: { form: null, ren: {} }, lay: { nodes: [] } };
  const n = { tf: "ren:pay11", hit: [10, 10, 120, 28], items: [["text", 12, 28, 16, [0, 0, 0, 255], "Paycheck"]] };
  assert.equal(fieldValueOf(L, n), "Paycheck");
  assert.equal(shouldAttachField(L, n), true);
  assert.equal(shouldAttachField(L, { tf: "name", hit: [0, 0, 10, 10] }), false, "form fields stay unattached without a form");
  L.V.form = { name: "New" };
  assert.equal(fieldValueOf(L, { tf: "name", hit: [0, 0, 10, 10] }), "New");
  assert.equal(shouldAttachField(L, { tf: "name", hit: [0, 0, 10, 10] }), true);
  L.V.ren = { pay11: "Payday" };
  assert.equal(fieldValueOf(L, n), "Payday");
  assert.equal(nodePaintedText(n).indexOf("Paycheck") >= 0, true);
});

console.log(n + " passed");

