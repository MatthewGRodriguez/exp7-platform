/* Pure composer helpers: Free Transform maths, exp7-composition/1, authored gizmo placement,
 * see-through hit policy, layer reorder, interaction log. No renderer, no network, fixtures only. */
export const FORMAT = "exp7-composition/1";
export const VIEW_LAYERS = [
  ["budget", "Calendar"],
  ["budget_board", "Board"],
  ["reqs", "Plan"],
  ["resources", "Resources"],
  ["board_expense", "Expense board"],
  ["board_income", "Income board"],
  ["board_debt", "Debt board"],
  ["board_asset", "Asset board"]
];
export const CURSOR_IDS = [
  "move", "scale-ns", "scale-ew", "scale-nesw", "scale-nwse",
  "rotate-ne", "rotate-se", "rotate-sw", "rotate-nw",
  "skew-x", "skew-y", "distort", "perspective", "pivot"
];
/* handle index 0=NW, 1=N, 2=NE, 3=E, 4=SE, 5=S, 6=SW, 7=W */
export const HANDLE_SCALE_CURSOR = [
  "scale-nwse", "scale-ns", "scale-nesw", "scale-ew",
  "scale-nwse", "scale-ns", "scale-nesw", "scale-ew"
];
export const HANDLE_ROTATE_CURSOR = [
  "rotate-nw", "rotate-ne", "rotate-ne", "rotate-se",
  "rotate-se", "rotate-sw", "rotate-sw", "rotate-nw"
];

export function quadMatrix(r, q) {
  /* Same Heckbert construction as exp7-jrender (ash/projective-groups) JRender.quadMatrix. */
  if (!r || r.length !== 4 || !(r[2] > 0 && r[3] > 0) || !q || q.length !== 4)
    throw new Error("quadMatrix: r = [x, y, w, h] (w, h > 0) and q = four [x, y] corners");
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1; if (!(Math.abs(den) > 1e-12)) throw new Error("quadMatrix: degenerate quad");
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  const S = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  const N = [1 / r[2], 0, -r[0] / r[2], 0, 1 / r[3], -r[1] / r[3], 0, 0, 1], M = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M.push(S[i * 3] * N[j] + S[i * 3 + 1] * N[3 + j] + S[i * 3 + 2] * N[6 + j]);
  if (!M.every(Number.isFinite)) throw new Error("quadMatrix: degenerate quad");
  return M;
}

export function apply(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
export function inv3(m) {
  const c0 = m[4] * m[8] - m[5] * m[7], c1 = m[5] * m[6] - m[3] * m[8], c2 = m[3] * m[7] - m[4] * m[6];
  const d = m[0] * c0 + m[1] * c1 + m[2] * c2;
  return [c0 / d, (m[2] * m[7] - m[1] * m[8]) / d, (m[1] * m[5] - m[2] * m[4]) / d,
    c1 / d, (m[0] * m[8] - m[2] * m[6]) / d, (m[2] * m[3] - m[0] * m[5]) / d,
    c2 / d, (m[1] * m[6] - m[0] * m[7]) / d, (m[0] * m[4] - m[1] * m[3]) / d];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const vec = { sub, add, mul, dot, hypot: (a) => Math.hypot(a[0], a[1]) };

export function handlesOf(q) {
  const mid = (a, b) => mul(add(a, b), 0.5);
  return [q[0], mid(q[0], q[1]), q[1], mid(q[1], q[2]), q[2], mid(q[2], q[3]), q[3], mid(q[3], q[0])];
}
export function frameOf(L) {
  const q = L.q, ex = mul(sub(q[1], q[0]), 1 / L.w), ey = mul(sub(q[3], q[0]), 1 / L.h);
  const det = ex[0] * ey[1] - ex[1] * ey[0];
  return {
    o: q[0], ex, ey,
    toL: (p) => { const v = sub(p, q[0]); return [(v[0] * ey[1] - v[1] * ey[0]) / det, (ex[0] * v[1] - ex[1] * v[0]) / det]; },
    toA: (l) => add(q[0], add(mul(ex, l[0]), mul(ey, l[1])))
  };
}
/* Source rect in the view's layout space that the pose homography maps to L.q.
 * This is the painted content box (layoutContentBounds), not necessarily [0,0,layoutW,layoutH]. */
export function sourceRect(L) {
  const x = L.originX != null ? L.originX : 0;
  const y = L.originY != null ? L.originY : 0;
  return { x, y, w: L.w, h: L.h };
}
export function applySourceRect(L, lay) {
  const b = layoutContentBounds(lay || L.lay);
  if (b && !b.empty && b.w > 0 && b.h > 0) {
    L.originX = b.x; L.originY = b.y; L.w = b.w; L.h = b.h;
  } else {
    L.originX = 0; L.originY = 0;
    if (!(L.w > 0)) L.w = 1;
    if (!(L.h > 0)) L.h = 1;
  }
  return sourceRect(L);
}
export function localHandlePoints(L) {
  const r = sourceRect(L);
  return [
    [r.x, r.y], [r.x + r.w / 2, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h / 2],
    [r.x + r.w, r.y + r.h], [r.x + r.w / 2, r.y + r.h], [r.x, r.y + r.h], [r.x, r.y + r.h / 2]
  ];
}
/* Drag math is in content-relative 0..w, 0..h (the source size). */
const LOCAL = (L) => [[0, 0], [L.w / 2, 0], [L.w, 0], [L.w, L.h / 2], [L.w, L.h], [L.w / 2, L.h], [0, L.h], [0, L.h / 2]];
/* Screen-space gizmo anchors: local corners and edge midpoints pushed through
 * the full 3x3 (including perspective). mid(q0,q1) is not the same point under
 * a homography, so handles must not use screen-edge midpoints. */
export function gizmoHandlePoints(L) {
  const H = H_of(L);
  return localHandlePoints(L).map((p) => apply(H, p[0], p[1]));
}
const CORNER_OF = { 0: 0, 2: 1, 4: 2, 6: 3 };

export function layoutContentBounds(lay) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const bump = (x, y, w, h) => {
    if (!(w > 0 && h > 0) || !Number.isFinite(x + y + w + h)) return;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h);
  };
  const itemsOf = (n) => n && (n.items || n.draws || []) || [];
  (lay && lay.nodes || []).forEach((n) => {
    if (n.hit && n.hit.length >= 4) bump(n.hit[0], n.hit[1], n.hit[2], n.hit[3]);
    itemsOf(n).forEach((it) => {
      const k = it[0];
      if (k === "rect" || k === "rrect" || k === "border") bump(it[1], it[2], it[3], it[4]);
      else if (k === "text") {
        const x = it[1], base = it[2], sz = it[3], s = String(it[5] || ""), maxw = it[6] || 0;
        const w = maxw > 0 ? maxw : Math.max(8, s.length * sz * 0.55);
        bump(x, base - sz, w, sz * 1.3);
      }
    });
  });
  if (!Number.isFinite(x0)) return { x: 0, y: 0, w: 0, h: 0, empty: true };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, empty: false };
}

/* Tight AABB of a solid painted card from per-column / per-row ink counts.
 * A raw min/max of every non-desk pixel is inflated by stray clip-edge
 * specks at the layout width (Board was 364 px wide while the visible
 * card is ~314). Take the longest run of solid columns and rows
 * (density >= 8% of the raw span, at least 3 px), allow 3 px gaps
 * inside the card, then expand back over a short fringe so rounded
 * caps stay included, without jumping a long empty gap to a hairline. */
export function tightInkBounds(col, row, artW, artH, ink) {
  if (!ink) return { x: 0, y: 0, w: 0, h: 0, ink: 0, empty: true };
  let x0 = 0, x1 = artW - 1, y0 = 0, y1 = artH - 1;
  while (x0 < artW && !(col[x0] > 0)) x0++;
  while (x1 >= 0 && !(col[x1] > 0)) x1--;
  while (y0 < artH && !(row[y0] > 0)) y0++;
  while (y1 >= 0 && !(row[y1] > 0)) y1--;
  if (x1 < x0 || y1 < y0) return { x: 0, y: 0, w: 0, h: 0, ink: 0, empty: true };
  const raw = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  const minC = Math.max(3, Math.round(0.08 * raw.h));
  const minR = Math.max(3, Math.round(0.08 * raw.w));
  const run = (count, a, b, min, allowGap) => {
    let bestS = a, bestE = b, best = -1, s = -1, gap = 0;
    for (let i = a; i <= b; i++) {
      if (count[i] >= min) {
        if (s < 0) s = i;
        gap = 0;
        const len = i - s + 1;
        if (len > best) { best = len; bestS = s; bestE = i; }
      } else if (s >= 0) {
        gap++;
        if (gap > allowGap) s = -1;
      }
    }
    return [bestS, bestE];
  };
  const expand = (count, s, e, lo, hi, maxGap) => {
    let g = 0;
    for (let i = s - 1; i >= lo; i--) {
      if (count[i] > 0) { s = i; g = 0; } else { g++; if (g > maxGap) break; }
    }
    g = 0;
    for (let i = e + 1; i <= hi; i++) {
      if (count[i] > 0) { e = i; g = 0; } else { g++; if (g > maxGap) break; }
    }
    return [s, e];
  };
  let [sx, ex] = run(col, x0, x1, minC, 3);
  let [sy, ey] = run(row, y0, y1, minR, 3);
  [sx, ex] = expand(col, sx, ex, x0, x1, 4);
  [sy, ey] = expand(row, sy, ey, y0, y1, 4);
  return { x: sx, y: sy, w: ex - sx + 1, h: ey - sy + 1, ink, empty: false, raw };
}


export function H_of(L) { const r = sourceRect(L); return quadMatrix([r.x, r.y, r.w, r.h], L.q); }

export function beginDrag(L, p, g, mods) {
  let mode = g.kind === "handle" ? "scale" : g.kind;
  if (g.kind === "handle") {
    const corner = g.i % 2 === 0;
    if (mods.cmd && mods.alt && mods.shift && corner) mode = "perspective";
    else if (mods.cmd && mods.shift && !corner) mode = "skew";
    else if (mods.cmd && corner) mode = "distort";
  }
  return { mode, h: g.i, p0: p.slice(), q0: L.q.map((c) => c.slice()), pivot0: L.pivot.slice(), at: p.slice(), readout: "" };
}

export function applyDrag(L, drag, p, mods) {
  const d = drag, F0 = { w: L.w, h: L.h, q: d.q0 }, fr = frameOf(F0);
  L.q = d.q0.map((c) => c.slice());
  d.at = p.slice();
  if (d.mode === "move") {
    const v = sub(p, d.p0); L.q = d.q0.map((c) => add(c, v)); L.pivot = add(d.pivot0, v);
    d.readout = "dx " + v[0].toFixed(0) + ", dy " + v[1].toFixed(0);
  } else if (d.mode === "pivot") {
    L.pivot = p.slice(); d.readout = "pivot";
  } else if (d.mode === "rotate") {
    const c = d.pivot0, a0 = Math.atan2(d.p0[1] - c[1], d.p0[0] - c[0]), a1 = Math.atan2(p[1] - c[1], p[0] - c[0]);
    const base = Math.atan2(d.q0[1][1] - d.q0[0][1], d.q0[1][0] - d.q0[0][0]);
    let t = base + a1 - a0; if (mods.shift) t = Math.round(t / (Math.PI / 12)) * (Math.PI / 12);
    const da = t - base, cs = Math.cos(da), sn = Math.sin(da);
    L.q = d.q0.map((q) => { const v = sub(q, c); return [c[0] + cs * v[0] - sn * v[1], c[1] + sn * v[0] + cs * v[1]]; });
    L.pivot = d.pivot0.slice();
    d.readout = (t * 180 / Math.PI).toFixed(1) + " deg";
  } else if (d.mode === "scale") {
    const loc = LOCAL(F0), h = loc[d.h], opp = loc[(d.h + 4) % 8], a = mods.alt ? fr.toL(d.pivot0) : opp, l = fr.toL(p);
    const corner = d.h % 2 === 0;
    let sx = (h[0] - a[0]) ? (l[0] - a[0]) / (h[0] - a[0]) : 1, sy = (h[1] - a[1]) ? (l[1] - a[1]) / (h[1] - a[1]) : 1;
    if (!corner) { if (d.h === 1 || d.h === 5) sx = 1; else sy = 1; }
    else if (!mods.shift) { const v = sub(h, a), s = dot(sub(l, a), v) / dot(v, v); sx = sy = s; }
    L.q = d.q0.map((c) => { const lc = fr.toL(c); return fr.toA([a[0] + (lc[0] - a[0]) * sx, a[1] + (lc[1] - a[1]) * sy]); });
    d.readout = Math.hypot(...sub(L.q[1], L.q[0])).toFixed(0) + " x " + Math.hypot(...sub(L.q[3], L.q[0])).toFixed(0);
    L.pivot = mul(add(L.q[0], L.q[2]), 0.5);
  } else if (d.mode === "skew") {
    const loc = LOCAL(F0), h = loc[d.h], a = loc[(d.h + 4) % 8], l = fr.toL(p);
    if (d.h === 1 || d.h === 5) {
      const k = (l[0] - h[0]) / ((h[1] - a[1]) || 1);
      L.q = d.q0.map((c) => { const lc = fr.toL(c); return fr.toA([lc[0] + k * (lc[1] - a[1]), lc[1]]); });
      d.readout = "skew " + (Math.atan(k) * 180 / Math.PI).toFixed(1) + " deg";
    } else {
      const k = (l[1] - h[1]) / ((h[0] - a[0]) || 1);
      L.q = d.q0.map((c) => { const lc = fr.toL(c); return fr.toA([lc[0], lc[1] + k * (lc[0] - a[0])]); });
      d.readout = "skew " + (Math.atan(k) * 180 / Math.PI).toFixed(1) + " deg";
    }
    L.pivot = mul(add(L.q[0], L.q[2]), 0.5);
  } else if (d.mode === "distort") {
    const ci = CORNER_OF[d.h]; L.q[ci] = add(d.q0[ci], sub(p, d.p0)); d.readout = "distort";
    L.pivot = mul(add(L.q[0], L.q[2]), 0.5);
  } else if (d.mode === "perspective") {
    const ci = CORNER_OF[d.h], v = sub(p, d.p0), top = ci === 0 || ci === 1, mate = top ? 1 - ci : 5 - ci;
    const ex = sub(d.q0[1], d.q0[0]), ey = sub(d.q0[3], d.q0[0]);
    const lx = dot(v, ex) / dot(ex, ex), ly = dot(v, ey) / dot(ey, ey);
    const horiz = Math.abs(lx) * Math.hypot(...ex) >= Math.abs(ly) * Math.hypot(...ey);
    if (horiz) { const m = mul(ex, lx); L.q[ci] = add(d.q0[ci], m); L.q[mate] = sub(d.q0[mate], m); }
    else { const sideMate = { 0: 3, 3: 0, 1: 2, 2: 1 }[ci], m = mul(ey, ly); L.q[ci] = add(d.q0[ci], m); L.q[sideMate] = sub(d.q0[sideMate], m); }
    d.readout = "perspective";
    L.pivot = mul(add(L.q[0], L.q[2]), 0.5);
  }
  return d;
}

export function isProjective(H, eps) {
  const e = eps == null ? 1e-6 : eps;
  return Math.abs(H[6]) + Math.abs(H[7]) > e;
}
export function isProportional(L, eps) {
  const e = eps == null ? 1e-6 : eps;
  const w = Math.hypot(...sub(L.q[1], L.q[0])), h = Math.hypot(...sub(L.q[3], L.q[0]));
  return Math.abs(w / h - L.w / L.h) < e;
}

/* Hit policy: empty gizmo space is see-through. Move is only the box border, not the interior.
 * Handle / pivot / rotate silhouettes (or geometric proxies) win over the border. */
export function nearHandle(p, hs, hit) {
  for (let i = 0; i < 8; i++) {
    if (Math.abs(p[0] - hs[i][0]) <= hit / 2 + 1 && Math.abs(p[1] - hs[i][1]) <= hit / 2 + 1) return { kind: "handle", i };
  }
  return null;
}
export function nearPivot(p, pivot, hit) {
  if (Math.hypot(p[0] - pivot[0], p[1] - pivot[1]) <= hit / 2 + 1) return { kind: "pivot" };
  return null;
}
export function nearRotate(p, hs, rotIn, rotOut) {
  for (const i of [0, 2, 4, 6]) {
    const d = Math.hypot(p[0] - hs[i][0], p[1] - hs[i][1]);
    if (d >= rotIn && d <= rotOut) return { kind: "rotate", i };
  }
  return null;
}
export function nearBorder(p, L, slop) {
  const H = H_of(L), Hi = inv3(H), l = apply(Hi, p[0], p[1]);
  const w = (H[6] * p[0] + H[7] * p[1] + H[8]);
  if (!(w > 0)) return null;
  const r = sourceRect(L);
  const d = Math.min(l[0] - r.x, l[1] - r.y, r.x + r.w - l[0], r.y + r.h - l[1]);
  const s = slop == null ? 8 : slop;
  if (d >= 0 && d <= s) return { kind: "move" };
  /* also a band just outside the box */
  if (d < 0 && d >= -s) return { kind: "move" };
  return null;
}

export function hitGizmo(p, L, P) {
  if (!L || !L.visible || L.locked) return null;
  const hs = gizmoHandlePoints(L);
  return nearHandle(p, hs, P.hit) || nearPivot(p, L.pivot, P.hit) || nearRotate(p, hs, P.rotIn, P.rotOut) || nearBorder(p, L, P.border || 8) || null;
}

export function cursorForHit(g, mods) {
  if (!g) return "";
  if (g.kind === "move") return "move";
  if (g.kind === "pivot") return "pivot";
  if (g.kind === "rotate") return HANDLE_ROTATE_CURSOR[g.i] || "rotate-ne";
  if (g.kind === "handle") {
    const corner = g.i % 2 === 0;
    if (mods && mods.cmd && mods.alt && mods.shift && corner) return "perspective";
    if (mods && mods.cmd && mods.shift && !corner) return (g.i === 1 || g.i === 5) ? "skew-x" : "skew-y";
    if (mods && mods.cmd && corner) return "distort";
    return HANDLE_SCALE_CURSOR[g.i];
  }
  return "";
}

/* Place authored part art (in 320x320 object space) so its center sits on a target point, rotated. */
export function placePart(part, target, rotationRad, scale) {
  const s = scale == null ? 1 : scale;
  const c = part.center;
  return { part: part.name || part.id, at: target.slice(), rotation: rotationRad, scale: s, center: c.slice() };
}
export function handleRotation(i) { return handleArtRotation(i); }
export function handleOutbound(i) {
  return [-3 * Math.PI / 4, -Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, -Math.PI][i];
}
export function handleArtRotation(i) { return handleOutbound(i) + Math.PI; }
export function rotateArtRotation(i) { return handleOutbound(i); }

/* CSS pixels at 1×. Photoshop-like chrome on a ~200 px layer: 8–10 px
 * handle squares, a ~12 px pivot. Rotate zones are hit areas only and are
 * not drawn. The renderer applies devicePixelRatio; do not multiply by dpr. */
export const GIZMO_SCREEN_PX = { handle: 10, pivot: 12, rotate: 10 };
export const GIZMO_HANDLE_MAX_CSS = 12;
export const GIZMO_ROTATE_OFFSET_PX = 16;

export function partBBoxSize(part) {
  const bb = part && part.bbox;
  if (!bb || bb.length < 4) return { w: 0, h: 0, max: 0 };
  const w = bb[2] - bb[0], h = bb[3] - bb[1];
  return { w, h, max: Math.max(w, h) };
}

/* Map authored 320-space art onto a fixed CSS-pixel screen size. Independent of dpr. */
export function gizmoArtScale(part, screenPx) {
  const m = partBBoxSize(part).max;
  return m > 0 ? screenPx / m : 1;
}

export function gizmoScreenSize(part, scale) {
  const s = partBBoxSize(part);
  const k = scale == null ? 1 : scale;
  return { w: s.w * k, h: s.h * k, max: s.max * k };
}

export function gizmoPlacements(L, parts, opts) {
  const screen = (opts && opts.screen) || GIZMO_SCREEN_PX;
  const hs = gizmoHandlePoints(L);
  const handle = parts.Handle || parts.HandleFace || parts.HandleEdge;
  const pivot = parts.Pivot, arc = parts.RotateArc;
  const out = [];
  const hScale = handle ? gizmoArtScale(handle, screen.handle) : 1;
  if (handle) for (let i = 0; i < 8; i++) out.push({ kind: "handle", i, ...placePart(handle, hs[i], handleArtRotation(i), hScale), cursor: HANDLE_SCALE_CURSOR[i] });
  if (pivot) out.push({ kind: "pivot", i: null, ...placePart(pivot, L.pivot, 0, gizmoArtScale(pivot, screen.pivot)), cursor: "pivot" });
  if (arc) {
    const rScale = gizmoArtScale(arc, screen.rotate);
    const rad = (opts && opts.rotateOffset != null) ? opts.rotateOffset : GIZMO_ROTATE_OFFSET_PX;
    /* Outward in screen space from the transformed corner (not a pre-transform angle). */
    const mid = [
      (hs[0][0] + hs[2][0] + hs[4][0] + hs[6][0]) / 4,
      (hs[0][1] + hs[2][1] + hs[4][1] + hs[6][1]) / 4
    ];
    for (const i of [0, 2, 4, 6]) {
      const vx = hs[i][0] - mid[0], vy = hs[i][1] - mid[1];
      const n = Math.hypot(vx, vy) || 1;
      const at = [hs[i][0] + vx / n * rad, hs[i][1] + vy / n * rad];
      out.push({ kind: "rotate", i, ...placePart(arc, at, rotateArtRotation(i), rScale), cursor: HANDLE_ROTATE_CURSOR[i], draw: false });
    }
  }
  return out;
}
/* Placements that are actually painted: 8 handles + 1 pivot. Rotate zones are hit-only. */
export function gizmoDrawnPlacements(L, parts, opts) {
  return gizmoPlacements(L, parts, opts).filter((p) => p.kind !== "rotate" && p.draw !== false);
}

export function transformPoint(placement, x, y) {
  const c = placement.center, t = placement.at, s = placement.scale, a = placement.rotation;
  const cs = Math.cos(a), sn = Math.sin(a);
  const vx = (x - c[0]) * s, vy = (y - c[1]) * s;
  return [t[0] + cs * vx - sn * vy, t[1] + sn * vx + cs * vy];
}

export function pointInPolygon(x, y, ring) {
  let n = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi)) n++;
  }
  return n % 2 === 1;
}

/* Layers: later in the array paints on top. The panel lists them top-first (reversed). */
export function paintOrder(layers) { return layers.filter((L) => L.visible); }
export function reorderLayer(layers, from, to) {
  if (from === to || from < 0 || to < 0 || from >= layers.length || to >= layers.length)
    throw new Error("reorder: indices out of range");
  const next = layers.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
export function moveLayer(layers, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= layers.length) return layers.slice();
  return reorderLayer(layers, i, j);
}

export function saveComposition(layers, artboard, extra) {
  if (!artboard || !(artboard.w > 0) && artboard.w !== 0) { /* still require w,h */ }
  const rec = {
    format: FORMAT,
    artboard: { w: artboard.w, h: artboard.h },
    data: "made-up fixtures",
    layers: layers.map((L) => ({
      view: L.comp || L.view,
      name: L.name,
      visible: !!L.visible,
      locked: !!L.locked,
      rect: [0, 0, L.w, L.h],
      quad: L.q.map((c) => c.slice()),
      pivot: L.pivot.slice(),
      matrix: L.q ? H_of(L) : (L.matrix || null),
      version: L.art ? { n: L.art.n, hash: L.art.hash, kind: L.art.kind } : { n: 0, hash: null, kind: "original" },
      taps: L.taps || 0
    }))
  };
  if (extra) Object.keys(extra).forEach((k) => { rec[k] = extra[k]; });
  return rec;
}
export function checkComposition(c) {
  const e = [];
  if (!c || c.format !== FORMAT) e.push("format: must be " + FORMAT);
  if (!c || !c.artboard || !(c.artboard.w > 0) || !(c.artboard.h > 0)) e.push("artboard: w and h > 0");
  if (!c || c.data !== "made-up fixtures") e.push("data: must be made-up fixtures (never real financial data)");
  if (!c || !Array.isArray(c.layers) || !c.layers.length) e.push("layers: a non-empty array");
  else c.layers.forEach((L, i) => {
    const w = "layers[" + i + "]";
    if (!L.view) e.push(w + ".view: missing");
    if (!L.quad || L.quad.length !== 4) e.push(w + ".quad: four corners");
    if (!L.pivot || L.pivot.length !== 2) e.push(w + ".pivot: [x,y]");
    if (typeof L.visible !== "boolean") e.push(w + ".visible: boolean");
    if (typeof L.locked !== "boolean") e.push(w + ".locked: boolean");
  });
  return e;
}
export function loadComposition(c, layers) {
  const err = checkComposition(c);
  const blocking = err.filter((e) => !e.startsWith("artboard:") && !e.startsWith("data:"));
  if (blocking.length) throw new Error(blocking.join("; "));
  c.layers.forEach((x) => {
    const L = layers.find((y) => (y.comp || y.view) === x.view);
    if (!L) throw new Error("no view " + x.view);
    L.visible = x.visible; L.locked = x.locked;
    L.q = x.quad.map((c2) => c2.slice()); L.pivot = x.pivot.slice();
    if (L.committed) L.committed = { q: L.q.map((c2) => c2.slice()), pivot: L.pivot.slice() };
  });
  return layers;
}

export function recordInteraction(log, ev) {
  const row = Object.assign({ at: ev.at || new Date().toISOString() }, ev);
  log.push(row);
  return row;
}

/* Live QA counts only real user pointer gestures: source=pointer begin+end pairs.
 * Proofs are tagged source=proof and must not pass this check. Untagged records
 * also do not count (that was the official 11:50 CT false pass). */
export function livePointerPairs(log) {
  const rows = Array.isArray(log) ? log : [];
  const pairs = [];
  let open = null;
  for (const ev of rows) {
    if (!ev || ev.source !== "pointer") continue;
    if (ev.type === "begin") open = ev;
    else if (ev.type === "end" && open) {
      pairs.push({ begin: open, end: ev });
      open = null;
    }
  }
  return pairs;
}

/* QA helpers used by stage 11: a transform must change the matrix and a reference pixel mapping. */
export function matrixChanged(A, B, eps) {
  const e = eps == null ? 1e-9 : eps;
  if (!A || !B || A.length !== B.length) return true;
  for (let i = 0; i < A.length; i++) if (Math.abs(A[i] - B[i]) > e) return true;
  return false;
}
export function mapChanged(H0, H1, pt) {
  const a = apply(H0, pt[0], pt[1]), b = apply(H1, pt[0], pt[1]);
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
export function hitThroughInverse(H, x, y, w, h) {
  const Hi = inv3(H), l = apply(Hi, x, y);
  const den = H[6] * x + H[7] * y + H[8];
  const inRect = den > 0 && l[0] >= 0 && l[1] >= 0 && l[0] < w && l[1] < h;
  return { local: l, inRect };
}

export function projectiveCapability(JR) {
  const has = !!(JR && typeof JR.quadMatrix === "function");
  return {
    hasQuadMatrix: has,
    hasSetGroupMatrix: !!(JR && JR.DLScene && (JR.DLScene.prototype && typeof JR.DLScene.prototype.setGroupMatrix === "function") || (JR && JR.Scene && JR.Scene.prototype && typeof JR.Scene.prototype.setGroupMatrix === "function")),
    pageMainSha: "8be91609cee0fcb8f06cb70eb5dec3dba8f08f76",
    pr53Branch: "ash/projective-groups",
    detail: has
      ? "JRender.quadMatrix is present (PR #53 projective groups)."
      : "The page's embedded JRender is exp7-jrender main 8be9160 and has no JRender.quadMatrix / setGroupMatrix (PR #53, branch ash/projective-groups, is not merged). Affine move / proportional scale / rotate / skew still apply through the 3x3 that this library computes; perspective and four-corner distort need the projective renderer used by the composer pack, not a fake."
  };
}

/* Uniform shrink-to-fit: content may shrink to the box, never stretch (k <= 1). */
export function fitUniformScale(contentW, contentH, boxW, boxH) {
  if (!(contentW > 0 && contentH > 0 && boxW > 0 && boxH > 0)) return 1;
  return Math.min(1, boxW / contentW, boxH / contentH);
}

/* How much the linear part of H stretches one axis vs the other (1 = no stretch). */
export function linearStretchRatio(H) {
  const s0 = Math.hypot(H[0], H[3]), s1 = Math.hypot(H[1], H[4]);
  return Math.max(s0, s1) / Math.max(1e-12, Math.min(s0, s1));
}
export function isUniformScale(H, eps) {
  return linearStretchRatio(H) - 1 <= (eps == null ? 1e-3 : eps);
}

/* Dest quad for content of size contentW x contentH, shrunk uniformly into boxQ (top-left, no stretch). */
export function fittedContentQuad(boxQ, contentW, contentH) {
  const boxW = Math.hypot(boxQ[1][0] - boxQ[0][0], boxQ[1][1] - boxQ[0][1]);
  const boxH = Math.hypot(boxQ[3][0] - boxQ[0][0], boxQ[3][1] - boxQ[0][1]);
  const k = fitUniformScale(contentW, contentH, boxW, boxH);
  const fw = contentW * k, fh = contentH * k;
  const F = frameOf({ q: boxQ, w: boxW, h: boxH });
  return { k, fitW: fw, fitH: fh, boxW, boxH, quad: [F.toA([0, 0]), F.toA([fw, 0]), F.toA([fw, fh]), F.toA([0, fh])] };
}

/* Display DPR is the real devicePixelRatio (Retina included). Only an explicit ?dpr= overrides it.
 * Official proofs and resultToken must not force 1 — that was the low-dpi official canvas. */
export function resolveDisplayDpr(opts) {
  const o = opts || {};
  if (o.explicit != null && o.explicit !== "" && +o.explicit > 0) return +o.explicit;
  if (typeof o.devicePixelRatio === "number" && o.devicePixelRatio > 0) return o.devicePixelRatio;
  return 1;
}

/* Map a pointer event into canvas CSS pixels. getBoundingClientRect is viewport-relative
 * (scroll is already applied). Do not multiply by dpr: JRender layout space is CSS pixels. */
export function eventToCanvas(e, rect, cssW, cssH) {
  const w = rect && rect.width > 0 ? rect.width : cssW;
  const h = rect && rect.height > 0 ? rect.height : cssH;
  return [(e.clientX - rect.left) * cssW / w, (e.clientY - rect.top) * cssH / h];
}
export function canvasToClient(x, y, rect, cssW, cssH) {
  const w = rect && rect.width > 0 ? rect.width : cssW;
  const h = rect && rect.height > 0 ? rect.height : cssH;
  return { clientX: rect.left + x * w / cssW, clientY: rect.top + y * h / cssH };
}

/* Height hugs the laid-out view: shrink only to fit WIDTH (never stretch); height follows content.
 * Used when the view's own content changes size (a form opens). User scale still uses fittedContentQuad. */
export function hugContentQuad(boxQ, contentW, contentH) {
  const boxW = Math.hypot(boxQ[1][0] - boxQ[0][0], boxQ[1][1] - boxQ[0][1]);
  const boxH = Math.hypot(boxQ[3][0] - boxQ[0][0], boxQ[3][1] - boxQ[0][1]) || 1;
  const k = (contentW > 0 && boxW > 0) ? Math.min(1, boxW / contentW) : 1;
  const fw = k < 1 ? contentW * k : Math.max(boxW, contentW), fh = contentH * k;
  const F = frameOf({ q: boxQ, w: boxW, h: boxH });
  return { k, fitW: fw, fitH: fh, boxW, boxH, mode: "hug", quad: [F.toA([0, 0]), F.toA([fw, 0]), F.toA([fw, fh]), F.toA([0, fh])] };
}

export function nodePaintedText(n) {
  const items = (n && (n.items || n.draws)) || [];
  const parts = [];
  const take = (v) => {
    if (typeof v === "string" && v.trim() && v.length < 240 && v[0] !== "#" && !/^rgba?\(/i.test(v)) parts.push(v.trim());
  };
  for (const it of items) {
    if (!it) continue;
    if (it[0] === "text" || it.t === "text") {
      if (Array.isArray(it)) it.forEach((v, i) => { if (i > 0) take(v); });
      else { take(it.text); take(it.s); take(it.str); }
    }
  }
  if (n && typeof n.text === "string") take(n.text);
  return parts.join(" ").trim();
}

export function atlasItemName(L, id) {
  if (!L || id == null || id === "") return "";
  const A = L.A || (L.V && (L.V.atlasW || L.V.A)) || {};
  const items = A.items || {};
  let it = items[id];
  if (it && typeof it === "object" && it.name != null) return String(it.name);
  if (typeof it === "string") return it;
  return "";
}

/* Lean rule: ren:<id> is a category/item name on a Board row (value from V.ren or the atlas).
 * Other fields attach only while a form is open, with the form's value. */
export function shouldAttachField(L, n) {
  if (!n || !n.tf || !n.hit || n.hit.length < 4) return false;
  if (String(n.tf).indexOf("ren:") === 0) return true;
  return !!(L && L.V && L.V.form);
}

export function fieldValueOf(L, n) {
  if (!n || !n.tf) return "";
  const f = String(n.tf);
  if (f.indexOf("ren:") === 0) {
    const id = f.slice(4);
    if (L && L.V && L.V.ren && L.V.ren[id] != null) return String(L.V.ren[id]);
    const fromAtlas = atlasItemName(L, id);
    if (fromAtlas) return fromAtlas;
    return nodePaintedText(n);
  }
  if (L && L.V && L.V.form && L.V.form[f] != null) return String(L.V.form[f]);
  return nodePaintedText(n);
}

export function fieldRecords(L) {
  const nodes = (L && L.lay && L.lay.nodes) || [];
  return nodes.filter((n) => n && n.tf).map((n) => ({
    tf: n.tf,
    ph: n.ph,
    text: nodePaintedText(n),
    value: fieldValueOf(L, n),
    attach: shouldAttachField(L, n),
    hit: n.hit && n.hit.length >= 4 ? n.hit.slice() : null
  }));
}

/* ======================================================================================================
 * Layer prompts: the Exp7 view store (exp7-view-store/1) and the run record behind each Layers-panel row.
 *
 * Each view (a Layers row) keeps a context chain: the prompts Matthew typed for it, newest first. Every
 * entry is the prompt text plus the FULL art-workflow run it started (brief, spec, stages 0..11 with
 * their results, gate approvals with times, and the view version it produced). Plain JSON, flat ids, no
 * functions: the store round-trips through localStorage and the loopback bridge, and historyRows() turns
 * it into the text rows JRender draws. Pure: no renderer, no network, no DOM (storage and the clock are
 * passed in). Fixtures and typed prompts only, never real financial data.
 * Strict fail and carry on: a record missing a field keeps it missing and only what reads it is left out.
 * ==================================================================================================== */
export const VIEW_STORE_FORMAT = "exp7-view-store/1";
export const WORKFLOW_FIRST_STAGE = 0;
export const WORKFLOW_LAST_STAGE = 11;
export const RUN_TERMINAL = ["done", "failed", "blocked", "cancelled"];
export const BRIEF_MAX = 4000;
const STATUS_LABEL = {
  queued: "Queued", briefed: "Brief sent, waiting for the spec", spec: "Spec set", running: "Running",
  "waiting-gate": "Waiting for your gate click", done: "Done", failed: "Failed", blocked: "Changes requested", cancelled: "Cancelled"
};
export function runStatusLabel(status) { return STATUS_LABEL[status] || String(status || ""); }

export function viewStoreEmpty(nowIso) {
  return { format: VIEW_STORE_FORMAT, updatedAt: nowIso || null, views: {} };
}
export function viewStoreSerialize(store) { return JSON.stringify(store); }
/* Strict: not JSON, or not this format, gives null (the caller starts empty). A view or entry that is not an object is left out alone. */
export function viewStoreParse(text) {
  let o; try { o = typeof text === "string" ? JSON.parse(text) : text; } catch (e) { return null; }
  if (!o || typeof o !== "object" || o.format !== VIEW_STORE_FORMAT || !o.views || typeof o.views !== "object" || Array.isArray(o.views)) return null;
  const views = {};
  Object.keys(o.views).forEach((id) => {
    const v = o.views[id];
    if (!v || typeof v !== "object") return;
    const entries = Array.isArray(v.entries) ? v.entries.filter((e) => e && typeof e === "object" && typeof e.id === "string") : [];
    views[id] = Object.assign({}, v, { id, entries: entries });
  });
  const out = { format: VIEW_STORE_FORMAT, updatedAt: o.updatedAt || null, views };
  const rem = cleanRemoved(o.removed); if (rem) out.removed = rem;
  return out;
}
/* Tombstones: { entryId: iso } for entries removed on purpose. A merge honors them, so an older copy of the store (the page's memory,
   localStorage, the bridge file) cannot bring a removed entry back. */
function cleanRemoved(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  const out = {}; let n = 0; Object.keys(r).forEach((k) => { if (typeof r[k] === "string") { out[k] = r[k]; n++; } });
  return n ? out : null;
}
export const REMOVABLE_STATUSES = ["cancelled", "failed", "error", "rejected"];
/* Removes one finished entry (cancelled or failed only; never a running, briefed, waiting or done one) and tombstones it. */
export function viewStoreRemoveEntry(store, viewId, entryId, nowIso, expectPrompt) {
  const v = store && store.views && store.views[viewId]; if (!v) return { ok: false, reason: "no such view" };
  const e = (v.entries || []).find((x) => x.id === entryId); if (!e) return { ok: false, reason: "no such entry" };
  if (expectPrompt != null && e.prompt !== expectPrompt) return { ok: false, reason: "prompt text differs" };
  if (REMOVABLE_STATUSES.indexOf(e.status) < 0) return { ok: false, reason: "status " + e.status + " is not removable" };
  v.entries = v.entries.filter((x) => x.id !== entryId);
  store.removed = Object.assign({}, store.removed || {}); store.removed[entryId] = nowIso || new Date().toISOString();
  if (nowIso) store.updatedAt = nowIso;
  return { ok: true };
}
function entryStamp(e) { return String((e && (e.updatedAt || e.createdAt)) || ""); }
function sortNewest(entries) {
  return entries.slice().sort((a, b) => {
    const ca = String(a.createdAt || ""), cb = String(b.createdAt || "");
    if (ca !== cb) return ca < cb ? 1 : -1;
    return (b.seq || 0) - (a.seq || 0);
  });
}
/* Union by view id and entry id; for the same entry the one updated last wins. Newest first. */
export function viewStoreMerge(a, b) {
  const out = viewStoreEmpty(null), A = a || viewStoreEmpty(), B = b || viewStoreEmpty();
  const ids = {}; Object.keys(A.views || {}).forEach((k) => { ids[k] = 1; }); Object.keys(B.views || {}).forEach((k) => { ids[k] = 1; });
  const gone = Object.assign({}, cleanRemoved(A.removed) || {}); const gb = cleanRemoved(B.removed) || {}; Object.keys(gb).forEach((k) => { if (!gone[k] || gb[k] > gone[k]) gone[k] = gb[k]; });
  if (Object.keys(gone).length) out.removed = gone;
  Object.keys(ids).forEach((id) => {
    const va = (A.views || {})[id], vb = (B.views || {})[id];
    const byId = {};
    [va, vb].forEach((v) => { ((v && v.entries) || []).forEach((e) => { if (gone[e.id]) return; const cur = byId[e.id]; if (!cur || entryStamp(e) > entryStamp(cur)) byId[e.id] = e; }); });
    const base = Object.assign({}, va || {}, vb || {});
    base.id = id;
    base.name = (vb && vb.name) || (va && va.name) || id;
    base.version = Math.max((va && va.version) || 0, (vb && vb.version) || 0);
    base.entries = sortNewest(Object.keys(byId).map((k) => byId[k]));
    const vers = {}; [va, vb].forEach((v) => { ((v && v.versions) || []).forEach((r) => { if (!r || !Number.isInteger(r.n)) return; const cur = vers[r.n]; if (!cur || String(r.drawnAt || r.at || "") > String(cur.drawnAt || cur.at || "")) vers[r.n] = r; }); });
    base.versions = Object.keys(vers).map(Number).sort((x, y) => x - y).map((k) => vers[k]);
    const ca = String((va && va.currentAt) || ""), cb = String((vb && vb.currentAt) || ""), win = cb > ca ? vb : va;
    if (win && win.current != null) { base.current = win.current; base.currentAt = win.currentAt || null; } else { delete base.current; delete base.currentAt; }
    out.views[id] = base;
  });
  out.updatedAt = [A.updatedAt, B.updatedAt].filter(Boolean).sort().pop() || null;
  return out;
}
export function viewStoreView(store, id, name) {
  if (!store.views[id]) store.views[id] = { id, name: name || id, version: 0, entries: [] };
  else if (name && !store.views[id].name) store.views[id].name = name;
  return store.views[id];
}
function entrySeq(store) {
  let n = 0; Object.keys(store.views).forEach((k) => store.views[k].entries.forEach((e) => { n = Math.max(n, e.seq || 0); }));
  return n + 1;
}
/* Newest first: the new entry goes to the top of that view's list. */
export function viewStoreAddEntry(store, viewId, viewName, prompt, nowIso, extra) {
  const v = viewStoreView(store, viewId, viewName), seq = entrySeq(store);
  const entry = Object.assign({
    id: "p" + seq + "-" + String(nowIso || "").replace(/\D/g, "").slice(0, 14) + Math.floor(Math.random() * 1296).toString(36),
    seq, prompt: String(prompt || ""), createdAt: nowIso, updatedAt: nowIso,
    status: "queued", detail: "", target: { view: viewId, name: v.name, versionBefore: v.version || 0 },
    brief: null, spec: null, stages: [], gates: [], result: null, log: []
  }, extra || {});
  v.entries.unshift(entry); store.updatedAt = nowIso;
  return entry;
}
export function viewStoreFind(store, entryId) {
  const ids = Object.keys(store.views);
  for (let i = 0; i < ids.length; i++) { const e = store.views[ids[i]].entries.find((x) => x.id === entryId); if (e) return { viewId: ids[i], view: store.views[ids[i]], entry: e }; }
  return null;
}
export function viewStoreUpdateEntry(store, entryId, patch, nowIso) {
  const f = viewStoreFind(store, entryId); if (!f) return null;
  Object.assign(f.entry, patch || {}); f.entry.updatedAt = nowIso; store.updatedAt = nowIso;
  return f.entry;
}
export function entryLog(entry, nowIso, text) {
  if (!entry.log) entry.log = [];
  const last = entry.log[entry.log.length - 1];
  if (last && last.text === text) return;
  entry.log.push({ at: nowIso, text: String(text) });
  if (entry.log.length > 40) entry.log = entry.log.slice(-40);
}
/* The one run in flight (the page runs one pipeline at a time): the oldest non-terminal entry anywhere. */
export function viewStoreActive(store) {
  let best = null;
  Object.keys(store.views).forEach((id) => store.views[id].entries.forEach((e) => {
    if (RUN_TERMINAL.indexOf(e.status) >= 0) return;
    if (!best || String(e.createdAt) < String(best.entry.createdAt)) best = { viewId: id, entry: e };
  }));
  return best;
}
/* A finished run makes the next view version. The art itself is not moved between renderers: the entry records that. */
export function viewStoreComplete(store, entryId, info, nowIso) {
  const f = viewStoreFind(store, entryId); if (!f) return null;
  f.view.version = (f.view.version || 0) + 1;
  f.entry.result = Object.assign({ version: f.view.version, at: nowIso, view: f.viewId, name: f.view.name }, info || {});
  f.entry.status = "done"; f.entry.updatedAt = nowIso; store.updatedAt = nowIso;
  return f.entry;
}
/* The version a view is showing: 0 is the original Exp7 view, n > 0 a finished run whose art the composer drew. */
export function viewCurrentN(view) { return view && Number.isInteger(view.current) && view.current > 0 ? view.current : 0; }
/* The completed run's version record. replaced stays false until the composer has really drawn the art
   (viewStoreMarkDrawn); info.art is the art reference {id, hash, kind, card, over, bytes} or null when nothing was captured. */
export function viewStoreRecordVersion(store, entryId, info, nowIso) {
  const f = viewStoreFind(store, entryId); if (!f || !f.entry.result) return null;
  info = info || {}; const n = f.entry.result.version, v = f.view;
  if (!Array.isArray(v.versions)) v.versions = [];
  let rec = v.versions.find((x) => x.n === n);
  if (!rec) { rec = { n, entry: entryId, at: nowIso, kind: info.art ? "art" : "record", art: info.art || null, replaced: false, drawn: null, error: info.error || null, stored: info.stored || null }; v.versions.push(rec); v.versions.sort((a, b) => a.n - b.n); }
  else { if (info.art) { rec.art = info.art; rec.kind = "art"; } if (info.error !== undefined) rec.error = info.error; if (info.stored) rec.stored = info.stored; }
  f.entry.result.art = rec.art; f.entry.result.replaced = !!rec.replaced; f.entry.updatedAt = nowIso; store.updatedAt = nowIso;
  return rec;
}
/* Only called after the composer's own GPU readback found the new view's ink on the layer. */
export function viewStoreMarkDrawn(store, entryId, drawn, nowIso) {
  const f = viewStoreFind(store, entryId); if (!f || !f.entry.result) return null;
  const rec = (f.view.versions || []).find((x) => x.n === f.entry.result.version); if (!rec) return null;
  rec.replaced = true; rec.drawn = drawn || null; rec.drawnAt = nowIso; rec.error = null;
  f.view.current = rec.n; f.view.currentAt = nowIso;
  f.entry.result.replaced = true; f.entry.result.drawn = drawn || null;
  f.entry.result.note = "The " + (f.view.name || "view") + " layer now shows this run's stage 8 art, drawn by this composer with its own fonts (view v" + rec.n + ").";
  f.entry.updatedAt = nowIso; store.updatedAt = nowIso;
  return rec;
}
export function viewStoreMarkNotDrawn(store, entryId, why, nowIso) {
  const f = viewStoreFind(store, entryId); if (!f || !f.entry.result) return null;
  const rec = (f.view.versions || []).find((x) => x.n === f.entry.result.version); if (rec) { rec.replaced = false; rec.error = String(why); }
  f.entry.result.replaced = false; f.entry.result.note = "Not drawn on the layer: " + why; f.entry.updatedAt = nowIso; store.updatedAt = nowIso;
  return rec || null;
}
/* Pick which version a view shows: 0 (original) or a version that holds art. Returns the record ({n:0,kind:"original"} for 0) or null. */
export function viewStoreSelectVersion(store, viewId, n, nowIso) {
  const v = store.views[viewId]; if (!v) return null;
  if (n === 0) { v.current = 0; v.currentAt = nowIso; store.updatedAt = nowIso; return { n: 0, kind: "original", art: null, replaced: true }; }
  const rec = (v.versions || []).find((x) => x.n === n && x.art); if (!rec) return null;
  v.current = n; v.currentAt = nowIso; store.updatedAt = nowIso; return rec;
}
export function viewStoreSave(storage, key, store) {
  try { storage.setItem(key, viewStoreSerialize(store)); return { ok: true }; } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
export function viewStoreLoad(storage, key) {
  try { const t = storage.getItem(key); return t ? viewStoreParse(t) : null; } catch (e) { return null; }
}

/* The brief text the page's Make path records: the new prompt first, then the older context newest first. */
export function briefTextFor(view, entry, max) {
  const cap = max || BRIEF_MAX, name = (view && view.name) || (entry && entry.target && entry.target.name) || "view";
  const comp = (entry && entry.target && entry.target.view) || (view && view.id) || "";
  const head = "Exp7 composer, layer \"" + name + "\" (component " + comp + ", view v" + ((view && view.version) || 0) + "). Rebuild this view with the full art workflow. Prompt: " + String(entry.prompt || "").trim();
  const older = ((view && view.entries) || []).filter((e) => e.id !== entry.id && String(e.createdAt) <= String(entry.createdAt));
  let text = head;
  if (older.length) {
    text += "\nContext chain, newest first:";
    for (let i = 0; i < older.length; i++) {
      const line = "\n" + (i + 1) + ". " + String(older[i].prompt || "").trim().replace(/\s+/g, " ") + (older[i].status ? " [" + older[i].status + (older[i].result ? ", view v" + older[i].result.version : "") + "]" : "");
      if ((text + line).length > cap - 40) { text += "\n(" + (older.length - i) + " older entries left out)"; break; }
      text += line;
    }
  }
  return text.length > cap ? text.slice(0, cap) : text;
}

export function fmtCT(iso, withSeconds) {
  if (!iso) return "";
  const d = new Date(iso); if (isNaN(d.getTime())) return "";
  const o = { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true };
  if (withSeconds) o.second = "2-digit";
  return new Intl.DateTimeFormat("en-US", o).format(d) + " CT";
}

/* ---- the runner: what to do next for an entry, as a pure decision ---------------------------------
 * ctx { entry, pipeline: pipeline.status result | null, gates: { [stage]: gate } }.
 * Never approves anything: a gated stage runs only when ITS gate was opened for this run (openedAt not before
 * the entry) and Matthew's click set it to approved. An approval left over from an earlier run is ignored. */
export function gateFreshForEntry(g, entry) {
  return !!(g && g.openedAt && entry && entry.createdAt && String(g.openedAt) >= String(entry.createdAt));
}
export function runnerPlan(ctx) {
  const e = ctx.entry, ps = ctx.pipeline || null, gates = ctx.gates || {};
  const plan = { action: "none", stage: null, reason: "", stages: null, gateRecs: [], spec: null };
  if (!e || !e.brief || !e.brief.id) { plan.action = "make-brief"; return plan; }
  const spec = ps && ps.spec;
  if (!spec || spec.briefId !== e.brief.id) {
    plan.action = (e.specDraft && !e.specSetAt) ? "set-spec" : "wait-spec";
    plan.reason = plan.action === "set-spec" ? "the agent's spec draft is ready" : "waiting for the agent to write the spec for brief " + e.brief.id;
    return plan;
  }
  plan.spec = { briefId: spec.briefId, title: spec.title };
  const list = Array.isArray(ps.stages) ? ps.stages : [];
  plan.stages = list.map((s) => ({ n: s.n, id: s.id, name: s.name, gated: !!s.gated, status: s.status, detail: String(s.detail == null ? "" : s.detail).slice(0, 300), ms: s.ms == null ? null : s.ms }));
  Object.keys(gates).forEach((k) => { const g = gates[k]; if (gateFreshForEntry(g, e)) plan.gateRecs.push({ stage: g.stage, seq: g.seq, state: g.state, decision: String(g.decision || "").slice(0, 200), openedAt: g.openedAt, decidedAt: g.decidedAt || null, note: g.note || null }); });
  plan.gateRecs.sort((a, b) => a.stage - b.stage);
  for (let n = WORKFLOW_FIRST_STAGE; n <= WORKFLOW_LAST_STAGE; n++) {
    const s = plan.stages.find((x) => x.n === n);
    if (!s) { plan.action = "failed"; plan.stage = n; plan.reason = "the page reports no stage " + n; return plan; }
    if (s.status === "PASS" || s.status === "SKIPPED") continue;
    plan.stage = n;
    if (s.status === "RUNNING") { plan.action = "running"; plan.reason = "stage " + n + " (" + s.name + ") is running"; return plan; }
    if (s.status === "FAIL") { plan.action = "failed"; plan.reason = "stage " + n + " (" + s.name + ") failed: " + s.detail; return plan; }
    if (s.gated) {
      const g = gates[n];
      if (!gateFreshForEntry(g, e)) { plan.action = "wait-gate"; plan.reason = "stage " + n + " (" + s.name + "): no gate has been opened for this run yet" + (g && g.state === "approved" ? " (an older approval is ignored)" : ""); return plan; }
      if (g.state === "pending") { plan.action = "wait-gate"; plan.reason = "stage " + n + " (" + s.name + "): gate " + g.seq + " is open and waits for your click"; return plan; }
      if (g.state === "changes") { plan.action = "blocked"; plan.reason = "stage " + n + " (" + s.name + "): you asked for changes" + (g.note ? ": " + g.note : ""); return plan; }
      if (g.state !== "approved") { plan.action = "wait-gate"; plan.reason = "stage " + n + ": gate state " + g.state; return plan; }
    }
    plan.action = "run"; plan.reason = "stage " + n + " (" + s.name + ")"; return plan;
  }
  plan.action = "done"; plan.stage = WORKFLOW_LAST_STAGE; plan.reason = "all stages passed";
  return plan;
}
/* The entry fields a plan changes (status, stage results, gate records, spec). */
export function runnerPatch(entry, plan, nowIso) {
  const patch = {};
  if (plan.spec && !(entry.spec && entry.spec.briefId === plan.spec.briefId)) patch.spec = Object.assign({ at: nowIso }, plan.spec);
  if (plan.stages) patch.stages = plan.stages.map((s) => {
    const old = (entry.stages || []).find((o) => o.n === s.n);
    const ranAt = (old && old.ranAt) || ((s.status === "PASS" || s.status === "FAIL" || s.status === "SKIPPED" || s.status === "RUNNING") ? nowIso : null);
    return Object.assign({}, s, { ranAt });
  });
  if (plan.gateRecs && plan.gateRecs.length) patch.gates = plan.gateRecs;
  const map = { "make-brief": "queued", "wait-spec": "briefed", "set-spec": "briefed", run: "running", running: "running", "wait-gate": "waiting-gate", failed: "failed", blocked: "blocked", done: "done" };
  if (map[plan.action]) patch.status = map[plan.action];
  patch.detail = plan.reason || "";
  patch.stage = plan.stage;
  return patch;
}

/* ---- gate approvals inside the context chain ----------------------------------------------------
 * A gate belongs to the chain item of the run it was opened for (the entry whose brief is the page's active spec brief).
 * The item shows it as rows: header, decision, questions, scripts, stills, a note slot and the two buttons (pending only).
 * o.live = { briefId, gates: {stage: gate}, stillOk(name) } supplies the page's live gates; without it the entry's
 * recorded gates are shown as one line each, as before. Row heights: row.h overrides the text height. */
export const GATE_STILL = { w: 118, h: 88, gap: 8, pad: 6 };
export const GATE_NOTE_H = 66;
export const GATE_BTN_H = 44;
export const gateKey = (g) => g.stage + ":" + g.seq;
export function gateStillRects(count, width) {
  const per = Math.max(1, Math.floor((width - 44 + GATE_STILL.gap) / (GATE_STILL.w + GATE_STILL.gap))), out = [];
  for (let i = 0; i < count; i++) out.push({ x: (i % per) * (GATE_STILL.w + GATE_STILL.gap), y: GATE_STILL.pad + Math.floor(i / per) * (GATE_STILL.h + GATE_STILL.gap), w: GATE_STILL.w, h: GATE_STILL.h });
  return out;
}
export const gateStillsHeight = (count, width) => count ? GATE_STILL.pad * 2 + Math.ceil(count / Math.max(1, Math.floor((width - 44 + GATE_STILL.gap) / (GATE_STILL.w + GATE_STILL.gap)))) * (GATE_STILL.h + GATE_STILL.gap) - GATE_STILL.gap : 0;

/* ---- the history as text rows (what the Layers panel's prompt window draws) ------------------------
 * o.wrap(text, widthPx, sizePx) -> [lines] (JRender core.wrap in the app), o.width, o.expanded(entryId) -> bool.
 * Rows: { k, text, tone: ink|muted|warn|ok, entry, indent, size, bold, hit: {type, entry} | null }. */
export function historyRows(view, o) {
  o = o || {};
  const wrap = o.wrap || ((t, w, s) => { const cpl = Math.max(8, Math.floor(w / ((s || 13) * 0.52))); const out = []; String(t).split("\n").forEach((para) => { let line = ""; para.split(/\s+/).filter(Boolean).forEach((word) => { if ((line + " " + word).trim().length > cpl) { if (line) out.push(line); line = word; } else line = (line + " " + word).trim(); }); out.push(line); }); return out; });
  const width = o.width || 440, expanded = o.expanded || ((id) => false);
  const rows = [], entries = (view && view.entries) || [];
  const push = (r) => rows.push(Object.assign({ tone: "ink", indent: 0, size: 13, bold: false, hit: null }, r));
  const live = o.live && o.live.gates && Object.keys(o.live.gates).length ? o.live : null;
  const liveOwner = live && live.briefId ? entries.find((x) => x.brief && x.brief.id === live.briefId) : null;
  const gateOpenDef = (eid, g) => (o.gateOpen ? o.gateOpen(eid, g) : undefined);
  /* one gate inside its chain item */
  const pushGate = (e, g, stName, isLive) => {
    const eid = e.id, tone = g.state === "approved" ? "ok" : g.state === "changes" ? "warn" : "muted", gk = { stage: g.stage, seq: g.seq };
    const head = "Gate " + g.seq + " (stage " + g.stage + (stName ? " " + stName : "") + "): " + (g.state === "approved" ? "approved by you at " + fmtCT(g.decidedAt, true) : g.state === "changes" ? "changes requested at " + fmtCT(g.decidedAt, true) : "open since " + fmtCT(g.openedAt, true) + ", waiting for your click") + (g.note ? " - " + g.note : "");
    const dflt = g.state === "pending", op0 = gateOpenDef(eid, g), open = isLive && (op0 === undefined ? dflt : !!op0);
    const hl = wrap(head, width - 62, 12);
    push({ k: "gate", entry: eid, indent: 1, size: 12, tone, text: head, lines: hl, h: hl.length * 14 + 4, gate: gk, gateOpen: open, hit: isLive ? { type: "gate-toggle", entry: eid, stage: g.stage, seq: g.seq, open } : null });
    if (!open) return;
    wrap(String(g.decision || ""), width - 44, 12).forEach((t) => push({ k: "gate-decision", entry: eid, indent: 2, size: 12, text: t, gate: gk }));
    (g.questions || []).forEach((q) => wrap("- " + q, width - 58, 12).forEach((t, i) => push({ k: "gate-q", entry: eid, indent: i ? 3 : 2, size: 12, tone: "ink", text: t, gate: gk })));
    if ((g.scripts || []).length) {
      push({ k: "gate-script-head", entry: eid, indent: 2, size: 12, bold: true, text: "Approving lets these exact scripts run (sandboxed: no network, writes only in the run folder):", gate: gk });
      g.scripts.forEach((sc) => {
        const so = o.scriptOpen ? !!o.scriptOpen(eid, g, sc.path) : false;
        push({ k: "gate-script", entry: eid, indent: 2, size: 12, tone: "muted", text: (so ? "Hide " : "Show ") + sc.path + "  " + sc.bytes + " B, SHA-256 " + String(sc.sha256 || "").slice(0, 16) + "...", gate: gk, hit: { type: "gate-script", entry: eid, stage: g.stage, seq: g.seq, path: sc.path } });
        push({ k: "gate-sha", entry: eid, indent: 3, size: 11, tone: "muted", text: "SHA-256 " + String(sc.sha256 || ""), gate: gk });
        if (so) String(sc.text || "").split("\n").forEach((ln) => wrap(ln === "" ? " " : ln, width - 58, 11).forEach((t) => push({ k: "gate-script-line", entry: eid, indent: 3, size: 11, tone: "muted", text: t, gate: gk })));
      });
    }
    const refs = (g.refs || []).slice();
    if (refs.length) {
      const h = gateStillsHeight(refs.length, width);
      push({ k: "gate-stills", entry: eid, indent: 2, size: 12, h, text: "", gate: gk, stills: refs.map((n) => ({ name: n, ok: live && live.stillOk ? !!live.stillOk(n) : false })) });
    }
    if (g.state === "pending") {
      push({ k: "gate-note", entry: eid, indent: 2, size: 12, h: GATE_NOTE_H, tone: "muted", text: "Note (needed for Request changes)", gate: gk });
      push({ k: "gate-btns", entry: eid, indent: 2, size: 12, h: GATE_BTN_H, text: "", gate: gk, stageN: g.stage, buttons: [
        { label: "Approve stage " + g.stage, hit: { type: "gate", state: "approved", entry: eid, stage: g.stage, seq: g.seq } },
        { label: "Request changes", hit: { type: "gate", state: "changes", entry: eid, stage: g.stage, seq: g.seq } }] });
    }
  };
  const gatesOf = (e, isLive) => {
    const by = {}; (e.gates || []).forEach((g) => { by[g.stage] = Object.assign({}, g); });
    if (isLive) Object.keys(live.gates).forEach((k) => { const g = live.gates[k]; if (g && (e.id === "(agent)" || gateFreshForEntry(g, e))) by[g.stage] = Object.assign({}, by[g.stage] || {}, g); });
    return Object.keys(by).map(Number).sort((a, b) => a - b).map((k) => by[k]);
  };
  const stageName = (e, n) => { const s = (e.stages || []).find((x) => x.n === n); return s ? (s.name || s.id || "") : ((o.live && o.live.stageNames && o.live.stageNames[n]) || ""); };
  if (live && live.briefId && !liveOwner) {
    /* a run the agent started with no prompt: its gates still belong in the chain, as its own item at the top */
    const ag = { id: "(agent)", seq: null, createdAt: null, status: "waiting-gate", prompt: "", gates: [], stages: [], brief: { id: live.briefId } };
    const aopen = !!expanded(ag.id);
    push({ k: "head", entry: ag.id, bold: true, text: "Agent run, no prompt  brief " + live.briefId, hit: { type: "toggle", entry: ag.id } });
    push({ k: "prompt", entry: ag.id, indent: 1, text: "Started by the agent through the page tools, not from a layer prompt. Its gates wait for your click here." });
    if (aopen) gatesOf(ag, true).forEach((g) => pushGate(ag, g, stageName(ag, g.stage), true));
    else { const pend = gatesOf(ag, true).filter((g) => g.state === "pending").length; push({ k: "summary", entry: ag.id, indent: 1, size: 12, tone: pend ? "warn" : "muted", text: pend ? pend + " gate" + (pend > 1 ? "s" : "") + " waiting for you - open this item" : "no gate waiting" }); }
    push({ k: "gap", entry: ag.id, text: "", size: 6 });
  }
  entries.forEach((e) => {
    const open = !!expanded(e.id), total = entries.length;
    const stamp = fmtCT(e.createdAt);
    push({ k: "head", entry: e.id, bold: true, text: "#" + (e.seq != null ? e.seq : "?") + (stamp ? "  " + stamp : "") + "  " + runStatusLabel(e.status).toUpperCase() + ((e.status === "failed" || e.status === "blocked" || e.status === "running" || e.status === "waiting-gate") && e.stage != null ? " (stage " + e.stage + ")" : "") + (e.result ? (e.result.replaced ? "  view v" + e.result.version : "  v" + e.result.version + " not drawn") : ""), tone: e.status === "failed" || e.status === "blocked" ? "warn" : e.status === "done" ? "ok" : "ink", hit: { type: "toggle", entry: e.id } });
    const plines = wrap(String(e.prompt || ""), width - 36, 13);
    const shown = open ? plines : plines.slice(0, 3);
    shown.forEach((t, i) => push({ k: "prompt", entry: e.id, indent: 1, text: t + (!open && i === shown.length - 1 && plines.length > shown.length ? " ..." : "") }));
    if (!open) {
      const done = (e.stages || []).filter((s) => s.status === "PASS" || s.status === "SKIPPED").length;
      if (live && liveOwner && liveOwner.id === e.id) { const pend = gatesOf(e, true).filter((g) => g.state === "pending").length; if (pend) push({ k: "summary", entry: e.id, indent: 1, size: 12, tone: "warn", text: pend + " gate" + (pend > 1 ? "s" : "") + " waiting for your click - open this item" }); }
      if (e.detail || (e.stages && e.stages.length)) push({ k: "summary", entry: e.id, indent: 1, size: 12, tone: "muted", text: (e.stages && e.stages.length ? done + " of " + (WORKFLOW_LAST_STAGE + 1) + " stages " : "") + (e.detail ? "" + (e.stages && e.stages.length ? "· " : "") + e.detail : "") });
    } else {
      if (e.brief && e.brief.id) push({ k: "brief", entry: e.id, indent: 1, size: 12, tone: "muted", text: "Brief " + e.brief.id + (e.brief.time ? " at " + fmtCT(e.brief.time, true) : "") });
      if (e.spec) push({ k: "spec", entry: e.id, indent: 1, size: 12, tone: "muted", text: "Spec " + (e.spec.title ? "\"" + e.spec.title + "\" " : "") + "set" + (e.spec.at ? " at " + fmtCT(e.spec.at, true) : "") });
      (e.stages || []).forEach((s) => {
        const tone = s.status === "PASS" ? "ok" : s.status === "FAIL" ? "warn" : "muted";
        wrap("Stage " + s.n + " " + (s.name || s.id || "") + ": " + s.status + (s.ms != null ? " (" + (s.ms >= 1000 ? (s.ms / 1000).toFixed(1) + " s" : s.ms + " ms") + ")" : "") + (s.detail ? " - " + s.detail : ""), width - 40, 12).slice(0, 3).forEach((t, i) => push({ k: "stage", entry: e.id, indent: i ? 2 : 1, size: 12, tone, text: t }));
      });
      const isLive = !!(live && liveOwner && liveOwner.id === e.id);
      gatesOf(e, isLive).forEach((g) => pushGate(e, g, stageName(e, g.stage), isLive));
      if (e.result) push({ k: "result", entry: e.id, indent: 1, bold: true, tone: "ok", text: "Result: " + (e.result.name || e.target && e.target.name || "view") + " v" + e.result.version + (e.result.at ? " at " + fmtCT(e.result.at, true) : ""), hit: { type: "result", entry: e.id } });
      if (e.result && e.result.note) wrap(e.result.note, width - 40, 12).slice(0, 3).forEach((t) => push({ k: "result-note", entry: e.id, indent: 1, size: 12, tone: "muted", text: t }));
      if (e.result && e.result.art) { const cur = viewCurrentN(view) === e.result.version; push({ k: "version", entry: e.id, indent: 1, bold: true, tone: cur ? "ok" : "ink", text: cur ? "Showing now on the layer (v" + e.result.version + ")" : (e.result.replaced ? "Show v" + e.result.version + " on the layer again" : "Try drawing v" + e.result.version + " on the layer"), hit: cur ? null : { type: "use", entry: e.id, n: e.result.version } }); }
      (e.log || []).slice(-4).forEach((l) => wrap(fmtCT(l.at, true).replace(/^[A-Za-z]{3} \d+, /, "") + " " + l.text, width - 40, 12).slice(0, 2).forEach((t, i) => push({ k: "log", entry: e.id, indent: i ? 2 : 1, size: 12, tone: "muted", text: t })));
    }
    push({ k: "gap", entry: e.id, text: "", size: 6 });
  });
  if (view && (view.versions || []).some((r) => r && r.art)) { const cur0 = viewCurrentN(view) === 0; push({ k: "version", entry: null, bold: true, tone: cur0 ? "ok" : "ink", text: cur0 ? "Original view (v0): showing now" : "Revert to the original view (v0)", hit: cur0 ? null : { type: "use", entry: null, n: 0 } }); }
  return rows;
}


/* ====================================================================================================
 * Layer art: a finished run's stage 8 output (the page's views.json store: a card and a die / object art
 * as JRender draw lists) drawn as the layer's view by the composer's own renderer.
 *
 * The two renderers number their fonts differently (the page's stage 8 core loads ss3 as 0 and ss3
 * semibold as 1; the composer's JRViews core loads four fonts, so ss3 is 2 and semibold 3). The draw
 * list carries the font id inside every text op, so drawn as is, the card's text would use the wrong
 * font. Import therefore walks the draw list (the JRender word stream: a header word is code << 24 | n
 * words) and rewrites the font word of each text op by font NAME through the store's font table.
 * Strict: bad magic, a cut-off op, an op code this walker does not know, a font the table lacks all throw.
 * No bitmap anywhere: the card and the art stay vector draw lists.
 * ==================================================================================================== */
export const ART_FORMAT = "exp7-view-art/1";
export const DL_MAGIC = 0x4c44524a;
const DLOP = { NODE: 1, RECT: 2, RRECT: 3, PATH: 4, TEXT: 5, BORDER: 6, HIT: 7, TEXTBOX: 8, RICH: 9, STROKE: 10, PAINT: 11, TILE: 12, GROUP: 0x10, END: 0x11 };
const DLKNOWN = Object.keys(DLOP).map((k) => DLOP[k]);
export function b64ToBytes(t) {
  const clean = String(t || "").replace(/[^A-Za-z0-9+/=]/g, "");
  if (typeof atob === "function") { const s = atob(clean), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
  return new Uint8Array(Buffer.from(clean, "base64"));
}
export function bytesToB64(u) {
  if (typeof btoa === "function") { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  return Buffer.from(u).toString("base64");
}
function dlOwnWords(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error("draw list: bytes expected");
  if (bytes.byteLength < 8 || bytes.byteLength % 4) throw new Error("draw list: " + bytes.byteLength + " bytes is not a whole number of words");
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const u = new Uint32Array(buf);
  if (u[0] !== DL_MAGIC) throw new Error("draw list: bad magic 0x" + u[0].toString(16));
  if (u[1] !== 1) throw new Error("draw list: version " + u[1] + " is not 1");
  return u;
}
/* fn(code, start, len, u32, f32): start = index of the op's first payload word */
export function dlWalk(bytes, fn) {
  const u = dlOwnWords(bytes), f = new Float32Array(u.buffer);
  for (let i = 2; i < u.length;) {
    const code = u[i] >>> 24, len = u[i] & 0xffffff;
    if (DLKNOWN.indexOf(code) < 0) throw new Error("draw list: unknown op 0x" + code.toString(16) + " at word " + i);
    if (i + 1 + len > u.length) throw new Error("draw list: op 0x" + code.toString(16) + " at word " + i + " runs past the end");
    fn(code, i + 1, len, u, f);
    i += 1 + len;
  }
  return u;
}
/* the font words of one op: [index, ...] of the u32 words that hold a font id */
function dlFontWords(code, start, len, u) {
  if (code === DLOP.TEXT || code === DLOP.TEXTBOX) { if (len < 9) throw new Error("draw list: text op too short"); return [start + 4]; }
  if (code === DLOP.RICH) {
    if (len < 8) throw new Error("draw list: rich text op too short");
    const out = []; let p = start + 8; const nruns = u[start + 7], end = start + len;
    for (let k = 0; k < nruns; k++) { if (p + 9 > end) throw new Error("draw list: rich text run runs past its op"); out.push(p); p += 9 + u[p + 8]; }
    if (p !== end) throw new Error("draw list: rich text op length does not match its runs");
    return out;
  }
  return [];
}
export function dlFontsUsed(bytes) {
  const seen = {};
  dlWalk(bytes, (code, start, len, u) => { dlFontWords(code, start, len, u).forEach((w) => { seen[u[w]] = 1; }); });
  return Object.keys(seen).map(Number).sort((a, b) => a - b);
}
/* Text ops as data (tests and the GPU reference draw use it): [{ op, x, y, size, color, font, text, maxw }] */
export function dlTexts(bytes) {
  const out = [];
  dlWalk(bytes, (code, start, len, u, f) => {
    if (code !== DLOP.TEXT && code !== DLOP.TEXTBOX) return;
    const n = code === DLOP.TEXT ? u[start + 8] : u[start + 10], at = code === DLOP.TEXT ? start + 9 : start + 11, cps = [];
    for (let k = 0; k < n; k++) cps.push(u[at + k]);
    out.push({ op: code, x: f[start], y: f[start + 1], size: f[start + 2], color: u[start + 3], font: u[start + 4], maxw: f[start + 5], text: String.fromCodePoint.apply(null, cps) });
  });
  return out;
}
/* A copy of the draw list with every font id mapped through map ({ oldId: newId }). Throws for a font id the map lacks. */
export function remapDLFonts(bytes, map) {
  const u = dlOwnWords(bytes), out = new Uint32Array(u);
  dlWalk(bytes, (code, start, len, _u) => {
    dlFontWords(code, start, len, u).forEach((w) => {
      const id = u[w];
      if (!Object.prototype.hasOwnProperty.call(map, id) || !Number.isInteger(map[id])) throw new Error("draw list: font id " + id + " has no entry in the font map " + JSON.stringify(map));
      out[w] = map[id];
    });
  });
  return new Uint8Array(out.buffer);
}
/* { storeFontId: composerFontId } by font name. fontIdOf(name) is JRViews.fontId (throws for a font the composer has not loaded). */
export function artFontMap(art, fontIdOf) {
  const map = {};
  (art.fonts || []).forEach((f) => {
    const to = fontIdOf(f.id);
    if (!Number.isInteger(to)) throw new Error("the composer has no font " + f.id);
    if (Object.prototype.hasOwnProperty.call(map, f.fontId) && map[f.fontId] !== to) throw new Error("font table maps id " + f.fontId + " twice");
    map[f.fontId] = to;
  });
  return map;
}
export function artDLs(art, map) {
  return { card: remapDLFonts(b64ToBytes(art.card.dl), map), over: remapDLFonts(b64ToBytes(art.over.dl), map) };
}
/* where the art's pieces sit in the overlay composition (stage 9): the art group is shifted right by the card width minus its own */
export function artOverlayShift(art) { return art.card.size.w - art.over.size.w; }
function fnv(str, seed, prime) { let h = seed >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, prime) >>> 0; } return h >>> 0; }
export function artHash(art) {
  const body = JSON.stringify([art.kind, art.fonts, art.card.size, art.over.size, art.over.group]) + "|" + art.card.dl + "|" + art.over.dl;
  return (fnv(body, 0x811c9dc5, 0x01000193).toString(16).padStart(8, "0") + fnv(body, 0x9747b28c, 0x85ebca6b).toString(16).padStart(8, "0"));
}
const sizeOk = (z) => z && Number.isFinite(z.w) && Number.isFinite(z.h) && z.w > 0 && z.h > 0 && z.w <= 4096 && z.h <= 4096;
/* The page's views.json store -> the art record the composer keeps (exp7-view-art/1). Strict; throws with the reason. */
export function artFromPageStore(store, o) {
  o = o || {};
  const bad = (m) => { throw new Error("stage 8 view store: " + m); };
  if (!store || typeof store !== "object") bad("there is none");
  if (store.format !== VIEW_STORE_FORMAT) bad("format is " + JSON.stringify(store.format) + ", not " + VIEW_STORE_FORMAT);
  if (o.briefId && store.briefId !== o.briefId) bad("it was built for brief " + store.briefId + ", not " + o.briefId);
  if (!Array.isArray(store.views) || store.views.length < 2) bad("it needs two views, the card and the art");
  const fonts = store.resources && store.resources.fonts;
  if (!Array.isArray(fonts) || !fonts.length) bad("no font table");
  fonts.forEach((x) => { if (!x || typeof x.id !== "string" || !Number.isInteger(x.fontId)) bad("a font entry has no id or fontId"); });
  const piece = (v, what, group) => {
    if (!v || typeof v !== "object" || typeof v.id !== "string") bad(what + " view is missing");
    if (!sizeOk(v.size)) bad(what + " view has no usable size");
    if (typeof v.dl !== "string" || !v.dl) bad(what + " view has no draw list");
    if (group && !Number.isInteger(v.group)) bad(what + " view has no group id");
    let used; try { used = dlFontsUsed(b64ToBytes(v.dl)); } catch (e) { bad(what + " draw list: " + e.message); }
    used.forEach((id) => { if (!fonts.some((x) => x.fontId === id)) bad(what + " draw list uses font id " + id + " that the font table does not list"); });
    const p = { id: v.id, size: { w: v.size.w, h: v.size.h }, dl: v.dl };
    if (group) { p.group = v.group; if (Number.isInteger(v.hitNode)) p.hitNode = v.hitNode; if (Array.isArray(v.sweepHit) && v.sweepHit.length === 4 && v.sweepHit.every(Number.isFinite)) p.sweepHit = v.sweepHit.slice(); }
    else { if (v.button && typeof v.button === "object") p.button = JSON.parse(JSON.stringify(v.button)); if (v.nodes && typeof v.nodes === "object") p.nodes = JSON.parse(JSON.stringify(v.nodes)); }
    return p;
  };
  const card = piece(store.views[0], "the card", false), over = piece(store.views[1], "the art", true);
  const kind = typeof store.kind === "string" && store.kind ? store.kind : (/^d20\./.test(card.id) ? "d20" : "object");
  const art = { format: ART_FORMAT, briefId: store.briefId || null, kind, createdAt: o.now || null, source: { format: store.format, pack: (store.pack && store.pack.name) || null }, fonts: fonts.map((x) => ({ id: x.id, fontId: x.fontId })), card, over };
  art.hash = artHash(art); art.id = art.hash;
  return art;
}
export function artParse(o) {
  let a; try { a = typeof o === "string" ? JSON.parse(o) : o; } catch (e) { return null; }
  if (!a || a.format !== ART_FORMAT || typeof a.hash !== "string" || !a.card || !a.over || !sizeOk(a.card.size) || !sizeOk(a.over.size) || typeof a.card.dl !== "string" || typeof a.over.dl !== "string" || !Number.isInteger(a.over.group) || !Array.isArray(a.fonts)) return null;
  if (artHash(a) !== a.hash) return null;
  return a;
}
export function artRef(art, bytes) { return { id: art.id, hash: art.hash, kind: art.kind, card: { w: art.card.size.w, h: art.card.size.h }, over: { w: art.over.size.w, h: art.over.size.h }, bytes: bytes || null }; }
export const artKeyOf = (name, hash) => "exp7.view-art/1:" + name + ":" + hash;
export function artSave(storage, key, art) {
  try { storage.setItem(key, JSON.stringify(art)); return { ok: true }; } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
export function artLoad(storage, key) {
  try { const t = storage.getItem(key); return t ? artParse(t) : null; } catch (e) { return null; }
}
