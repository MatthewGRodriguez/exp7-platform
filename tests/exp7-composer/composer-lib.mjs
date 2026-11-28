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
