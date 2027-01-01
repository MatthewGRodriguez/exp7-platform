/* Exp7ComposerGeometry: the composer's own box and artboard functions: what a box, an artboard and a depth may be, and how a drag
 * moves, scales and turns a box. The server checks every layout with them; the screen moves boxes with them. The build copies
 * this file to dist/composer-geometry.js.
 * They came word for word from the composer the platform had until 1.8.222 (composer 13). Matthew, 2026-12-29: "let's remove the
 * composer app from the platform, since the composer is now a mcp app"; since then this is where they live. The platform keeps
 * its own copy of the few it draws with (boardRect, boardWhy, boxWhy, apart, depthWhy, extent, frameOf, reach), and tests/layer-composer-mcp.mjs
 * checks that both give the same.
 * No throw, no try/catch, no || defaults. */
(function (root) {
  "use strict";
  var ID = 'composer';
  var VERSION = 13;
  var MAX = 64;
  var NAME = 60;
  var BOARD = Object.freeze({ across: 1200, columns: 12, part: 100, tall: 10, first: Object.freeze({ w: 9, h: 19.5 }), presets: Object.freeze([
    Object.freeze({ id: 'phone', name: 'Phone portrait', w: 9, h: 19.5 }), Object.freeze({ id: 'phonewide', name: 'Phone landscape', w: 19.5, h: 9 }),
    Object.freeze({ id: 'tablet', name: 'Tablet', w: 3, h: 4 }), Object.freeze({ id: 'desktop', name: 'Desktop', w: 16, h: 9 }), Object.freeze({ id: 'square', name: 'Square', w: 1, h: 1 })]) });
  var BOX = Object.freeze({ max: 100000 });
  var PAD = 24;
  var HANDLE = 8;
  var TURN_ZONE = 26;
  var SNAP = 15;
  var IDS = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function keys(o, want) { var k = Object.keys(o).sort(); return k.length === want.length && want.slice().sort().every(function (w, i) { return k[i] === w; }); }
  function boxWhy(b) {
    if (b === null || typeof b !== 'object' || Array.isArray(b) || !keys(b, ['x', 'y', 'w', 'h', 'turn'])) return 'a layer\'s box is exactly { x, y, w, h, turn }';
    if (!['x', 'y', 'w', 'h', 'turn'].every(function (k) { return typeof b[k] === 'number' && isFinite(b[k]); })) return 'a box holds numbers';
    if (Math.abs(b.x) > BOX.max || Math.abs(b.y) > BOX.max) return 'a box\'s x and y are within ' + BOX.max + ' either way';
    if (!(b.w > 0 && b.w <= BOX.max && b.h > 0 && b.h <= BOX.max)) return 'a box\'s w and h are above 0 and at most ' + BOX.max;
    if (!(b.turn > -180 && b.turn <= 180)) return 'a box\'s turn is above -180 and at most 180 degrees';
    return null;
  }
  function depthWhy(layers) {
    for (var i = 0; i < layers.length; i++) {
      var d = layers[i].depth, below = i + 1 < layers.length ? layers[i + 1].depth : 1;
      if (!Number.isInteger(d) || d < 1) return 'layer ' + layers[i].id + '\'s depth is a whole number from 1';
      if (!(d === below || d === below + 1) || (i + 1 === layers.length && d !== 1)) return 'the depths go 1 to ' + layers[0].depth + ' from the bottom with none missing, the highest first';
    }
    for (var a = 0; a < layers.length; a++) for (var b = a + 1; b < layers.length; b++)
      if (layers[a].depth === layers[b].depth && !apart(layers[a].box, layers[b].box)) return layers[a].id + ' and ' + layers[b].id + ' share depth ' + layers[a].depth + ' and overlap';
    return null;
  }
  function clash(v, lid, box, depth) {
    var o = v.layers.filter(function (l) { return l.id !== lid && l.depth === depth && !apart(l.box, box); })[0];
    return o ? 'it would overlap ' + o.name + ', which is on that depth' : null;
  }
  function rad(t) { return t * Math.PI / 180; }
  function round2(v) { return Math.round(v * 100) / 100; }
  var SIGNS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  function corners(b) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2, c = Math.cos(rad(b.turn)), s = Math.sin(rad(b.turn));
    return SIGNS.map(function (k) { var dx = k[0] * b.w / 2, dy = k[1] * b.h / 2; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; });
  }
  function apart(a, b) {
    var P = corners(a), Q = corners(b);
    function side(S) {
      for (var i = 0; i < 2; i++) {
        var ex = S[i + 1][0] - S[i][0], ey = S[i + 1][1] - S[i][1], n = Math.sqrt(ex * ex + ey * ey), ax = -ey / n, ay = ex / n;
        var p = P.map(function (c) { return c[0] * ax + c[1] * ay; }), q = Q.map(function (c) { return c[0] * ax + c[1] * ay; });
        if (Math.max.apply(null, p) <= Math.min.apply(null, q) + 1e-6 || Math.max.apply(null, q) <= Math.min.apply(null, p) + 1e-6) return true;
      }
      return false;
    }
    return side(P) || side(Q);
  }
  function snap(v, step) { return round2(Math.round(v / step) * step); }
  function reach(boxes) {
    if (!boxes.length) return null;
    var pts = []; boxes.forEach(function (b) { pts = pts.concat(corners(b)); });
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  }
  function boardWhy(b) {
    if (!isMap(b) || !keys(b, ['w', 'h'])) return 'an artboard is exactly { w, h }, its ratio';
    if (!(typeof b.w === 'number' && typeof b.h === 'number' && isFinite(b.w) && isFinite(b.h) && b.w > 0 && b.h > 0 && b.w <= BOARD.part && b.h <= BOARD.part)) return 'an artboard\'s w and h are numbers above 0 and at most ' + BOARD.part;
    if (b.h / b.w > BOARD.tall || b.w / b.h > BOARD.tall) return 'an artboard is at most ' + BOARD.tall + ' times as tall as it is wide, or as wide as it is tall';
    return null;
  }
  function boardRect(b) { return [0, 0, BOARD.across, round2(BOARD.across * b.h / b.w)]; }
  function column() { return BOARD.across / BOARD.columns; }
  function boardSays(b) {
    var p = BOARD.presets.filter(function (x) { return x.w === b.w && x.h === b.h; })[0], rows = round2(BOARD.columns * b.h / b.w);
    return 'Artboard ' + b.w + ':' + b.h + (p ? ' (' + p.name.toLowerCase() + ')' : '') + ', ' + BOARD.columns + ' columns and ' + rows + (rows === 1 ? ' row' : ' rows') + ' of ' + column() + ' units. Sizes are kept relative to it.';
  }
  function extent(v) {
    var r = reach(v.layers.map(function (l) { return l.box; })); if (!own(v, 'board')) return r;
    var a = boardRect(v.board); return r === null ? a : [Math.min(a[0], r[0]), Math.min(a[1], r[1]), Math.max(a[2], r[2]), Math.max(a[3], r[3])];
  }
  function newBox(v) { var a = boardRect(v.board); return { x: a[0], y: a[1], w: a[2] - a[0], h: a[3] - a[1], turn: 0 }; }
  function frameOf(v, rect, fit, m0) {
    var r = extent(v); if (r === null) return null;
    /* 1.8.209: m0, when given (0 for a person's app shown full width), is the margin; the stage's gizmo needs PAD, an app does not */
    var m = typeof m0 === 'number' ? m0 : Math.min(PAD, rect[2] / 4, rect[3] / 4), bw = r[2] - r[0], bh = r[3] - r[1], s = Math.min(1, (rect[2] - 2 * m) / bw, (rect[3] - 2 * m) / bh);
    /* 1.8.188: fit { rect, z } (the public viewer's zoom): the scale the view had in fit.rect (the stage at zoom 1), times z, however big that is; nothing else passes fit */
    if (fit && fit.rect && fit.z > 1 && isFinite(fit.z)) { var m0 = Math.min(PAD, fit.rect[2] / 4, fit.rect[3] / 4); s = Math.min(1, (fit.rect[2] - 2 * m0) / bw, (fit.rect[3] - 2 * m0) / bh) * fit.z; }
    return { s: s, ox: rect[0] + (rect[2] - bw * s) / 2 - r[0] * s, oy: rect[1] + (rect[3] - bh * s) / 2 - r[1] * s };
  }
  function toView(f, px, py) { return [(px - f.ox) / f.s, (py - f.oy) / f.s]; }
  function local(b, p) {
    var c = Math.cos(rad(b.turn)), s = Math.sin(rad(b.turn)), dx = p[0] - (b.x + b.w / 2), dy = p[1] - (b.y + b.h / 2);
    return [dx * c + dy * s, -dx * s + dy * c];
  }
  function hitBox(b, f, px, py) {
    var q = local(b, toView(f, px, py)), hw = b.w / 2, hh = b.h / 2, inside = Math.abs(q[0]) <= hw && Math.abs(q[1]) <= hh;
    for (var k = 0; k < 4; k++) {
      var dx = (q[0] - SIGNS[k][0] * hw) * f.s, dy = (q[1] - SIGNS[k][1] * hh) * f.s;
      if (Math.abs(dx) <= HANDLE && Math.abs(dy) <= HANDLE) return { part: 'corner', corner: k };
    }
    for (var j = 0; j < 4; j++) {
      var ex = (q[0] - SIGNS[j][0] * hw) * f.s, ey = (q[1] - SIGNS[j][1] * hh) * f.s;
      if (!inside && Math.sqrt(ex * ex + ey * ey) <= TURN_ZONE) return { part: 'turn', corner: j };
    }
    return inside ? { part: 'move' } : null;
  }
  function moveBox(b0, f, from, to, step) {
    var x = b0.x + (to[0] - from[0]) / f.s, y = b0.y + (to[1] - from[1]) / f.s;
    return { x: step > 0 ? snap(x, step) : round2(x), y: step > 0 ? snap(y, step) : round2(y), w: b0.w, h: b0.h, turn: b0.turn };
  }
  function scaleBox(b0, f, k, to, free, step) {
    var o = corners(b0)[(k + 2) % 4], p = toView(f, to[0], to[1]), c = Math.cos(rad(b0.turn)), s = Math.sin(rad(b0.turn));
    var dx = p[0] - o[0], dy = p[1] - o[1], u = dx * c + dy * s, v = -dx * s + dy * c, sx = SIGNS[k][0], sy = SIGNS[k][1];
    var w = u * sx, h = v * sy;
    if (!free) { var g = Math.max(w / b0.w, h / b0.h); w = b0.w * g; h = b0.h * g; }
    if (step > 0) { w = Math.max(step, snap(w, step)); h = Math.max(step, snap(h, step)); }
    w = Math.min(BOX.max, Math.max(1, w)); h = Math.min(BOX.max, Math.max(1, h));
    var mx = sx * w / 2, my = sy * h / 2, cx = o[0] + mx * c - my * s, cy = o[1] + mx * s + my * c;
    return { x: round2(cx - w / 2), y: round2(cy - h / 2), w: round2(w), h: round2(h), turn: b0.turn };
  }
  function turned(t) { var u = ((t + 180) % 360 + 360) % 360 - 180; return u === -180 ? 180 : u; }
  function turnBox(b0, f, from, to, snap) {
    var cx = f.ox + (b0.x + b0.w / 2) * f.s, cy = f.oy + (b0.y + b0.h / 2) * f.s;
    var a = Math.atan2(to[1] - cy, to[0] - cx) - Math.atan2(from[1] - cy, from[0] - cx), t = b0.turn + a * 180 / Math.PI;
    if (snap) t = Math.round(t / SNAP) * SNAP;
    return { x: b0.x, y: b0.y, w: b0.w, h: b0.h, turn: round2(turned(t)) };
  }
  function isMap(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  root.Exp7ComposerGeometry = Object.freeze({ ID: ID, VERSION: VERSION, MAX: MAX, NAME: NAME, IDS: IDS, BOARD: BOARD, BOX: BOX, HANDLE: HANDLE, TURN_ZONE: TURN_ZONE, SNAP: SNAP, boardWhy: boardWhy, boardRect: boardRect, boardSays: boardSays, boxWhy: boxWhy, depthWhy: depthWhy, apart: apart, clash: clash, extent: extent, reach: reach, newBox: newBox, snap: snap, frameOf: frameOf, toView: toView, hitBox: hitBox, moveBox: moveBox, scaleBox: scaleBox, turnBox: turnBox, corners: corners });
})(globalThis);
