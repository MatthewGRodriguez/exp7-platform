/* Exp7 art compiler (docs/design-system.md section 7.3): an art pack's SVG sources and manifest -> exp7-art-pack/1.
 *   node tools/art/compile.mjs <pack dir> [--out pack.json] [--lean <exp7-platform-lean.html>]
 * <pack dir> holds manifest.json (exp7-art-manifest/1) and the SVG files it names, e.g. exp7-budget-studies/art/budget-journal.
 * --lean writes the compiled pack into the lean's <script type="text/plain" id="art-<pack>"> block.
 * Each piece's SVG has its viewBox and one <g id="..."> per drawing; the manifest maps each variant's states to a drawing
 * ("#id") or to another state of the same variant ("=hover"). Drawings compile to JRViews items in the piece's coordinates:
 *   rect fill -> rect (rrect with rx); rect stroke -> border (the stroke's outer edge, drawn inside); circle fill -> rrect;
 *   circle stroke -> border; path fill -> path; path stroke -> stroke (width, join, cap, miterlimit, dasharray).
 * Colours are #rrggbb, #rrggbbaa (see-through, phase 4) or var(--token). Every shape names its fill (none or a colour), since SVG's default fill is black.
 * 1.8.119: a fill or stroke may also be url(#id), a <linearGradient> or <radialGradient> in the svg's one top-level <defs>.
 * A gradient is drawn in the coordinates of the shape that uses it (gradientUnits="userSpaceOnUse", written out), with
 * spreadMethod pad, repeat or reflect, and two or more <stop>s (offset 0..1 or a percentage, in order; stop-color a colour as
 * above but #rrggbb only; stop-opacity 0..1). It compiles to { gradient: linear | radial, spread, p, stops: [[offset, colour,
 * opacity]] }: linear p is x1 y1 x2 y2, radial p is fx fy fr cx cy r (the canvas's two circles, focus first). The shape's
 * transform must be a translate and an even scale, so the gradient moves and scales with it exactly.
 * 1.8.121: a piece may loop. Its manifest's motion.loop is null or { ms, still, parts: [{ part, pivot, keys }] }; each part names
 * a data-part="<name>" set on shapes or a <g> in every drawing, and compiles to the indices of the items drawn from them, which
 * must be the same in every drawing: { ms, still, parts: [{ items, pivot, keys }] } (docs/design-system.md 7.5). A data-part
 * no loop part moves, a data-part inside another and a part no drawing has fail here; the loop's numbers are checked by
 * design-art when the pack loads.
 * 1.8.120: a piece's fit is stretch, nine, fit or tile (tile repeats the viewBox, one tile, across the slot); any other fails
 * here, and a nine piece names its insets.
 * 1.8.122: shared shapes. The <defs> may also hold shapes (g, rect, circle, path) with an id, drawn where a drawing says
 * <use href="#id"> (with x, y and transform, as SVG places it: the transform, then the x, y move). Each use compiles to the
 * shape's items placed there, so the pack holds plain items and nothing at runtime changes. A use names no fill or stroke
 * (the shape names its own), and a data-part on a use makes its items that part. A use of something not in <defs>, of a
 * gradient, a shape using itself (directly or through others), uses nested more than USE_DEPTH deep, a shared shape no
 * drawing uses and two ids alike in <defs> fail here.
 * Anything outside the subset fails here, naming the file, the element and its line. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export class ArtError extends Error {}
const fail = (file, line, msg) => { throw new ArtError(file + (line ? ':' + line : '') + ': ' + msg); };
const r12 = (v) => +(+v).toPrecision(12); /* values the compiler computes (edges from a centred stroke) round to 12 digits */

/* a small XML reader for the SVG subset: elements, attributes, comments; no text content is allowed */
export function parseXml(src, file) {
  const root = { tag: '#root', attrs: {}, kids: [], line: 1 }, stack = [root]; let i = 0;
  const lineAt = (k) => src.slice(0, k).split('\n').length;
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    const text = (lt < 0 ? src.slice(i) : src.slice(i, lt)).trim();
    if (text) fail(file, lineAt(i), 'text is not allowed in art (UI text stays live): ' + JSON.stringify(text.slice(0, 40)));
    if (lt < 0) break;
    if (src.startsWith('<!--', lt)) { const e = src.indexOf('-->', lt); if (e < 0) fail(file, lineAt(lt), 'unclosed comment'); i = e + 3; continue; }
    if (src.startsWith('<?', lt)) { const e = src.indexOf('?>', lt); i = e + 2; continue; }
    if (src.startsWith('<!', lt)) fail(file, lineAt(lt), 'doctype and CDATA are not part of the subset');
    const gt = src.indexOf('>', lt); if (gt < 0) fail(file, lineAt(lt), 'unclosed tag');
    const body = src.slice(lt + 1, gt);
    if (body.startsWith('/')) { const name = body.slice(1).trim(), top = stack.pop(); if (!top || top.tag !== name) fail(file, lineAt(lt), 'closing </' + name + '> does not match <' + (top && top.tag) + '>'); i = gt + 1; continue; }
    const self = body.endsWith('/'), m = /^([A-Za-z][\w:-]*)([\s\S]*?)\/?$/.exec(body); if (!m) fail(file, lineAt(lt), 'bad tag');
    const attrs = {}, re = /([A-Za-z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g; let a;
    while ((a = re.exec(m[2]))) attrs[a[1]] = a[3] != null ? a[3] : a[4];
    const el = { tag: m[1], attrs, kids: [], line: lineAt(lt) };
    stack[stack.length - 1].kids.push(el); if (!self) stack.push(el); i = gt + 1;
  }
  if (stack.length !== 1) fail(file, 0, 'unclosed <' + stack[stack.length - 1].tag + '>');
  return root;
}

const num = (file, el, name, v) => { const n = Number(v); if (v == null || v === '' || !isFinite(n)) fail(file, el.line, '<' + el.tag + '> ' + name + ' must be a number, got ' + JSON.stringify(v)); return n; };
function colour(file, el, name, grads) {
  const v = el.attrs[name]; if (v == null) return undefined; if (v === 'none') return null;
  if (/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(v)) return v.toUpperCase();
  const m = /^var\(--([A-Za-z][A-Za-z0-9]*)\)$/.exec(v); if (m) return { token: m[1] };
  const u = /^url\(#([A-Za-z_][\w.-]*)\)$/.exec(v);
  if (u) { if (!grads || !grads.has(u[1])) fail(file, el.line, '<' + el.tag + '> ' + name + '="' + v + '": no gradient #' + u[1] + ' in the svg\'s <defs>'); grads.get(u[1]).used = true; return { ref: u[1] }; }
  fail(file, el.line, '<' + el.tag + '> ' + name + '="' + v + '": use #rrggbb, #rrggbbaa, var(--token), url(#gradient) or none');
}
/* gradients (1.8.119): the svg's <defs>, read once per piece */
const GRAD = { linearGradient: ['x1', 'y1', 'x2', 'y2'], radialGradient: ['cx', 'cy', 'r', 'fx', 'fy', 'fr'] };
const GRAD_COMMON = ['id', 'gradientUnits', 'spreadMethod'];
function gradients(defs, file) {
  const out = new Map(); if (!defs) return out;
  for (const a of Object.keys(defs.attrs)) fail(file, defs.line, '<defs> attribute ' + a + ' is outside the subset');
  for (const g of defs.kids) {
    if (SHAPES[g.tag]) continue; /* a shared shape (1.8.122): shapesOf */
    if (!GRAD[g.tag]) fail(file, g.line, '<' + g.tag + '> in <defs>: only linearGradient, radialGradient and shared shapes (g, rect, circle, path) are in the subset');
    for (const a of Object.keys(g.attrs)) if (!GRAD_COMMON.includes(a) && !GRAD[g.tag].includes(a)) fail(file, g.line, '<' + g.tag + '> attribute ' + a + ' is outside the subset' + (a === 'gradientTransform' ? ' (transform the shape instead)' : a === 'href' || a === 'xlink:href' ? ' (write each gradient out)' : ''));
    const id = g.attrs.id; if (!id || !/^[A-Za-z_][\w.-]*$/.test(id)) fail(file, g.line, '<' + g.tag + '> needs an id');
    if (out.has(id)) fail(file, g.line, 'two gradients with the id ' + id);
    if (g.attrs.gradientUnits !== 'userSpaceOnUse') fail(file, g.line, '<' + g.tag + '> must say gradientUnits="userSpaceOnUse": it is drawn in the coordinates of the shape that uses it');
    const spread = g.attrs.spreadMethod == null ? 'pad' : g.attrs.spreadMethod; if (!['pad', 'repeat', 'reflect'].includes(spread)) fail(file, g.line, 'spreadMethod ' + spread);
    let p;
    if (g.tag === 'linearGradient') p = ['x1', 'y1', 'x2', 'y2'].map((k) => num(file, g, k, g.attrs[k]));
    else { const cx = num(file, g, 'cx', g.attrs.cx), cy = num(file, g, 'cy', g.attrs.cy), r = num(file, g, 'r', g.attrs.r);
      const fx = g.attrs.fx == null ? cx : num(file, g, 'fx', g.attrs.fx), fy = g.attrs.fy == null ? cy : num(file, g, 'fy', g.attrs.fy), fr = g.attrs.fr == null ? 0 : num(file, g, 'fr', g.attrs.fr);
      if (!(r > 0) || fr < 0) fail(file, g.line, 'a radial gradient needs r above 0 and fr not below 0');
      p = [fx, fy, fr, cx, cy, r]; }
    const stops = g.kids.map((st) => {
      if (st.tag !== 'stop') fail(file, st.line, '<' + st.tag + '> in a gradient: only <stop>');
      for (const a of Object.keys(st.attrs)) if (!['offset', 'stop-color', 'stop-opacity'].includes(a)) fail(file, st.line, '<stop> attribute ' + a + ' is outside the subset');
      const o = st.attrs.offset, pc = typeof o === 'string' && o.endsWith('%'), off = pc ? num(file, st, 'offset', o.slice(0, -1)) / 100 : num(file, st, 'offset', o);
      if (off < 0 || off > 1) fail(file, st.line, 'stop offset ' + o + ' is outside 0..1');
      const c = st.attrs['stop-color'];
      let col; if (c != null && /^#[0-9A-Fa-f]{6}$/.test(c)) col = c.toUpperCase(); else { const m = c == null ? null : /^var\(--([A-Za-z][A-Za-z0-9]*)\)$/.exec(c); if (!m) fail(file, st.line, 'stop-color ' + JSON.stringify(c) + ': use #rrggbb or var(--token), and stop-opacity for see-through'); col = { token: m[1] }; }
      const op = st.attrs['stop-opacity'] == null ? 1 : num(file, st, 'stop-opacity', st.attrs['stop-opacity']); if (op < 0 || op > 1) fail(file, st.line, 'stop-opacity ' + op + ' is outside 0..1');
      return [r12(off), col, op]; });
    if (stops.length < 2) fail(file, g.line, 'a gradient needs two or more stops (one stop is a solid colour: use it as the fill)');
    for (let i = 1; i < stops.length; i++) if (stops[i][0] < stops[i - 1][0]) fail(file, g.kids[i].line, 'stop offsets must not go down');
    out.set(id, { kind: g.tag === 'linearGradient' ? 'linear' : 'radial', spread, p, stops, line: g.line, used: false });
  }
  return out;
}
/* a gradient in the coordinates of a shape whose transform is m (a translate and an even scale) */
function paintAt(c, grads, m, file, el) {
  if (!c || !c.ref) return c; const g = grads.get(c.ref);
  if (!axisAligned(m) || Math.abs(m[0] - m[3]) > 1e-12) fail(file, el.line, 'a shape filled or stroked with a gradient must be moved by a translate and an even scale only');
  const pt = (x, y) => at(m, x, y), s = m[0];
  const p = g.kind === 'linear' ? [...pt(g.p[0], g.p[1]), ...pt(g.p[2], g.p[3])] : [...pt(g.p[0], g.p[1]), r12(g.p[2] * s), ...pt(g.p[3], g.p[4]), r12(g.p[5] * s)];
  return { gradient: g.kind, spread: g.spread, p, stops: g.stops.map((k) => k.slice()) };
}
/* transforms: translate, scale, matrix; composed as [a b c d e f] */
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const ID = [1, 0, 0, 1, 0, 0];
function transform(file, el) {
  const t = el.attrs.transform; if (!t) return ID; let m = ID; const re = /(translate|scale|matrix)\s*\(([^)]*)\)/g; let x, seen = '';
  while ((x = re.exec(t))) { seen += x[0]; const a = x[2].split(/[\s,]+/).filter(Boolean).map(Number); if (a.some((v) => !isFinite(v))) fail(file, el.line, 'bad transform ' + t);
    m = mul(m, x[1] === 'translate' ? [1, 0, 0, 1, a[0], a[1] || 0] : x[1] === 'scale' ? [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0] : a.length === 6 ? a : fail(file, el.line, 'matrix needs 6 numbers')); }
  if (seen.replace(/\s/g, '') !== t.replace(/\s/g, '')) fail(file, el.line, 'transform ' + t + ': only translate, scale and matrix are in the subset');
  return m;
}
const at = (m, x, y) => m === ID ? [x, y] : [r12(m[0] * x + m[2] * y + m[4]), r12(m[1] * x + m[3] * y + m[5])];
const axisAligned = (m) => m[1] === 0 && m[2] === 0 && m[0] > 0 && m[3] > 0;

/* path data: M L H V C Q Z, absolute and relative -> absolute M L Q C Z */
export function parsePath(d, file, el) {
  const toks = d.match(/[MLHVCQZmlhvcqz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  if (toks.join('').length !== d.replace(/[\s,]/g, '').length) fail(file, el.line, 'path data outside M L H V C Q Z: ' + d);
  const out = []; let i = 0, cmd = null, cx = 0, cy = 0, sx = 0, sy = 0;
  const n = () => { if (i >= toks.length || /^[A-Za-z]$/.test(toks[i])) fail(file, el.line, 'path ' + cmd + ' is missing a number'); return Number(toks[i++]); };
  while (i < toks.length) {
    if (/^[A-Za-z]$/.test(toks[i])) cmd = toks[i++]; else if (!cmd) fail(file, el.line, 'path data must start with M');
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? cx : 0, oy = rel ? cy : 0;
    if (C === 'Z') { out.push(['Z']); cx = sx; cy = sy; cmd = null; continue; }
    if (C === 'M') { cx = ox + n(); cy = oy + n(); sx = cx; sy = cy; out.push(['M', cx, cy]); cmd = rel ? 'l' : 'L'; continue; }
    if (C === 'L') { cx = ox + n(); cy = oy + n(); out.push(['L', cx, cy]); continue; }
    if (C === 'H') { cx = ox + n(); out.push(['L', cx, cy]); continue; }
    if (C === 'V') { cy = oy + n(); out.push(['L', cx, cy]); continue; }
    if (C === 'Q') { const x1 = ox + n(), y1 = oy + n(); cx = ox + n(); cy = oy + n(); out.push(['Q', x1, y1, cx, cy]); continue; }
    if (C === 'C') { const x1 = ox + n(), y1 = oy + n(), x2 = ox + n(), y2 = oy + n(); cx = ox + n(); cy = oy + n(); out.push(['C', x1, y1, x2, y2, cx, cy]); continue; }
  }
  if (!out.length || out[0][0] !== 'M') fail(file, el.line, 'path data must start with M');
  return out;
}

function strokeOpts(file, el, scale) {
  const w = el.attrs['stroke-width'] == null ? 1 : num(file, el, 'stroke-width', el.attrs['stroke-width']);
  const join = el.attrs['stroke-linejoin'] || 'miter', cap = el.attrs['stroke-linecap'] || 'butt';
  if (!['miter', 'round', 'bevel'].includes(join)) fail(file, el.line, 'stroke-linejoin ' + join);
  if (!['butt', 'round', 'square'].includes(cap)) fail(file, el.line, 'stroke-linecap ' + cap);
  const o = { width: r12(w * scale), join, cap, miterLimit: el.attrs['stroke-miterlimit'] == null ? 4 : num(file, el, 'stroke-miterlimit', el.attrs['stroke-miterlimit']) };
  const dash = el.attrs['stroke-dasharray']; if (dash && dash !== 'none') o.dash = dash.split(/[\s,]+/).filter(Boolean).map((v) => r12(Number(v) * scale));
  return o;
}
const ALLOWED = { g: 1, rect: 1, circle: 1, path: 1, use: 1 }, SHAPES = { g: 1, rect: 1, circle: 1, path: 1 }, USE_DEPTH = 8;
/* the shared shapes in <defs> (1.8.122), by id; an id a gradient has too fails */
function shapesOf(defs, file, grads) {
  const out = new Map(); if (!defs) return out;
  for (const k of defs.kids) { if (!SHAPES[k.tag]) continue; const id = k.attrs.id;
    if (!id || !/^[A-Za-z_][\w.-]*$/.test(id)) fail(file, k.line, 'a shared <' + k.tag + '> in <defs> needs an id to be used by');
    if (out.has(id) || grads.has(id)) fail(file, k.line, 'two things in <defs> with the id ' + id);
    out.set(id, { el: k, used: false }); }
  return out;
}
const COMMON = new Set(['id', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-miterlimit', 'stroke-dasharray', 'transform', 'display', 'data-note', 'data-part']);
const OWN = { g: [], rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], circle: ['cx', 'cy', 'r'], path: ['d'], use: ['href', 'x', 'y'] };

/* compile one drawing (a <g>) into items, in document order; parts (1.8.121), when given, gets each item's data-part or null */
function drawing(g, file, m0, grads, parts, shapes) {
  const items = [], mark = part => { if (parts) while (parts.length < items.length) parts.push(part); }, using = [];
  (function walk(el, m, part0) {
    for (const k of el.kids) {
      let part = part0;
      if (k.attrs['data-part'] != null) { if (part0) fail(file, k.line, 'data-part="' + k.attrs['data-part'] + '" is inside data-part="' + part0 + '": one part an item');
        if (!/^[A-Za-z_][\w.-]*$/.test(k.attrs['data-part'])) fail(file, k.line, 'data-part ' + JSON.stringify(k.attrs['data-part']) + ' is not a name'); part = k.attrs['data-part']; }
      if (!ALLOWED[k.tag]) fail(file, k.line, '<' + k.tag + '> is outside the art subset (svg, g, rect, circle, path, use, and gradients and shared shapes in the svg\'s one <defs>)');
      for (const a of Object.keys(k.attrs)) if (!COMMON.has(a) && !OWN[k.tag].includes(a)) fail(file, k.line, '<' + k.tag + '> attribute ' + a + ' is outside the subset' + (a === 'xlink:href' ? ' (write href)' : ''));
      const mm = mul(m, transform(file, k));
      if (k.tag === 'use') { /* a shared shape placed here (1.8.122): the transform, then the x, y move */
        if (k.attrs.fill != null || k.attrs.stroke != null || k.attrs['stroke-width'] != null) fail(file, k.line, 'put fill and stroke on the shared shape, not on <use>');
        if (k.kids.length) fail(file, k.line, '<use> cannot hold elements');
        const ref = k.attrs.href, id = typeof ref === 'string' && ref.startsWith('#') ? ref.slice(1) : null, sh = id === null ? null : shapes.get(id);
        if (!sh) fail(file, k.line, '<use href=' + JSON.stringify(ref) + '> names no shared shape in <defs>' + (id !== null && grads.has(id) ? ' (#' + id + ' is a gradient)' : ''));
        if (using.includes(id)) fail(file, k.line, '#' + id + ' uses itself (' + using.concat(id).join(' > ') + ')');
        if (using.length >= USE_DEPTH) fail(file, k.line, 'uses nested more than ' + USE_DEPTH + ' deep (' + using.concat(id).join(' > ') + ')');
        const ux = k.attrs.x == null ? 0 : num(file, k, 'x', k.attrs.x), uy = k.attrs.y == null ? 0 : num(file, k, 'y', k.attrs.y);
        sh.used = true; using.push(id); walk({ kids: [sh.el] }, mul(mm, [1, 0, 0, 1, ux, uy]), part); using.pop(); continue; }
      if (k.tag === 'g') { if (k.attrs.fill || k.attrs.stroke) fail(file, k.line, 'put fill and stroke on the shapes, not on <g>'); walk(k, mm, part); continue; }
      if (k.kids.length) fail(file, k.line, '<' + k.tag + '> cannot hold elements');
      const fill = paintAt(colour(file, k, 'fill', grads), grads, mm, file, k), stroke = paintAt(colour(file, k, 'stroke', grads), grads, mm, file, k);
      if (fill === undefined) fail(file, k.line, '<' + k.tag + '> must name its fill (a colour or none)');
      if (stroke === undefined && k.attrs['stroke-width'] != null) fail(file, k.line, 'stroke-width without a stroke');
      if (k.tag === 'rect' || k.tag === 'circle') {
        if (!axisAligned(mm) || Math.abs(mm[0] - mm[3]) > 1e-12) fail(file, k.line, '<' + k.tag + '> transforms must be a translate and an even scale');
        const s = mm[0], so = stroke ? strokeOpts(file, k, s) : null, sw = so ? so.width : 0;
        let x, y, w, h, r;
        if (k.tag === 'rect') { x = num(file, k, 'x', k.attrs.x == null ? '0' : k.attrs.x); y = num(file, k, 'y', k.attrs.y == null ? '0' : k.attrs.y);
          w = num(file, k, 'width', k.attrs.width); h = num(file, k, 'height', k.attrs.height);
          r = k.attrs.rx == null ? (k.attrs.ry == null ? 0 : num(file, k, 'ry', k.attrs.ry)) : num(file, k, 'rx', k.attrs.rx);
          if (k.attrs.rx != null && k.attrs.ry != null && Number(k.attrs.rx) !== Number(k.attrs.ry)) fail(file, k.line, 'rx and ry must match'); }
        else { const c = [num(file, k, 'cx', k.attrs.cx), num(file, k, 'cy', k.attrs.cy)], rr = num(file, k, 'r', k.attrs.r); x = c[0] - rr; y = c[1] - rr; w = h = rr * 2; r = rr; }
        const p = at(mm, x, y); x = p[0]; y = p[1]; w = r12(w * s); h = r12(h * s); r = r12(r * s);
        if (fill) items.push(r > 0 ? ['rrect', x, y, w, h, r, fill] : ['rect', x, y, w, h, fill]);
        if (stroke) { const hw = sw / 2; items.push(['border', r12(x - hw), r12(y - hw), r12(w + sw), r12(h + sw), r > 0 ? r12(r + hw) : 0, sw, stroke]);
          if (so.dash || so.join !== 'miter' || so.cap !== 'butt') fail(file, k.line, 'a ' + k.tag + ' stroke draws as a border: plain stroke only (use a path for joins, caps and dashes)'); }
        if (!fill && !stroke) fail(file, k.line, '<' + k.tag + '> draws nothing');
        mark(part);
        continue;
      }
      const cmds = parsePath(k.attrs.d || '', file, k).map((c) => { const o = [c[0]]; for (let i = 1; i < c.length; i += 2) o.push(...at(mm, c[i], c[i + 1])); return o; });
      if (fill) items.push(['path', cmds, fill]);
      if (stroke) items.push(['stroke', cmds, stroke, strokeOpts(file, k, Math.sqrt(Math.abs(mm[0] * mm[3] - mm[1] * mm[2])))]);
      if (!fill && !stroke) fail(file, k.line, '<path> draws nothing');
      mark(part);
    }
  })(g, m0, null);
  return items;
}
/* a manifest's loop (1.8.121): each part's data-part as the indices of its items, the same in every drawing */
function loopOf(loop, where, file, drawn) {
  if (loop === null) return null;
  if (typeof loop !== 'object' || Array.isArray(loop) || !Array.isArray(loop.parts)) fail(where, 0, 'motion.loop is null or { ms, still, parts }');
  const named = new Set(), parts = loop.parts.map((q, i) => {
    if (!q || typeof q.part !== 'string') fail(where, 0, 'motion.loop.parts[' + i + '] names no part');
    let items = null;
    for (const [at, ps] of drawn) { const ix = []; ps.forEach((p, j) => { if (p === q.part) ix.push(j); });
      if (!ix.length) fail(file, 0, at + ' has no data-part="' + q.part + '"');
      if (items && items.join() !== ix.join()) fail(file, 0, 'data-part="' + q.part + '" is items ' + ix.join(',') + ' in ' + at + ' but ' + items.join(',') + ' in ' + drawn[0][0] + ': a part is the same items in every drawing');
      items = ix; }
    named.add(q.part);
    const out = {}; for (const [k, v] of Object.entries(q)) { if (k === 'part') out.items = items; else out[k] = v; } return out; });
  for (const [at, ps] of drawn) for (const p of ps) if (p !== null && !named.has(p)) fail(file, 0, at + ': data-part="' + p + '" is moved by no loop part');
  const out = {}; for (const [k, v] of Object.entries(loop)) out[k] = k === 'parts' ? parts : v; return out;
}

const FITS = ['stretch', 'nine', 'fit', 'tile'];

/* compile a whole pack */
export function compilePack(dir) {
  const mfile = join(dir, 'manifest.json'), man = JSON.parse(readFileSync(mfile, 'utf8')), hash = createHash('sha256');
  if (man.format !== 'exp7-art-manifest/1') fail(mfile, 0, 'format must be exp7-art-manifest/1');
  if (typeof man.pack !== 'string' || !Array.isArray(man.pieces)) fail(mfile, 0, 'a manifest needs pack and pieces');
  hash.update(readFileSync(mfile));
  const pieces = man.pieces.map((p, pi) => {
    const where = mfile + ' pieces[' + pi + '] ' + p.component + '/' + p.slot;
    for (const k of ['component', 'slot', 'file', 'fit', 'supports', 'variants', 'motion', 'references']) if (p[k] == null) fail(where, 0, 'missing ' + k);
    if (!FITS.includes(p.fit)) fail(where, 0, 'fit ' + JSON.stringify(p.fit) + ' is not one of ' + FITS.join(', '));
    if (p.fit === 'nine' && !Array.isArray(p.insets)) fail(where, 0, 'a nine piece names its insets');
    const file = join(dir, p.file), src = readFileSync(file, 'utf8'); hash.update(p.file + '\0'); hash.update(src);
    const doc = parseXml(src, file), svgs = doc.kids.filter((k) => k.tag === 'svg'); if (svgs.length !== 1) fail(file, 0, 'one <svg> per piece');
    const svg = svgs[0], vb = (svg.attrs.viewBox || '').split(/[\s,]+/).filter(Boolean).map(Number);
    if (vb.length !== 4 || vb.some((v) => !isFinite(v))) fail(file, svg.line, 'the svg needs a viewBox');
    for (const a of Object.keys(svg.attrs)) if (!['viewBox', 'xmlns', 'width', 'height', 'data-piece'].includes(a)) fail(file, svg.line, '<svg> attribute ' + a + ' is outside the subset');
    const defs = svg.kids.filter((k) => k.tag === 'defs'); if (defs.length > 1) fail(file, defs[1].line, 'one <defs> per svg');
    const grads = gradients(defs[0], file), shapes = shapesOf(defs[0], file, grads);
    const groups = new Map(); for (const k of svg.kids) { if (k.tag === 'defs') continue; if (k.tag !== 'g' || !k.attrs.id) fail(file, k.line, 'the svg holds one <g id="..."> per drawing, and its gradients in one <defs>'); groups.set(k.attrs.id, k); }
    const used = new Set(), variants = {}, drawn = [];
    for (const [vn, states] of Object.entries(p.variants)) { variants[vn] = {};
      for (const [st, ref] of Object.entries(states)) {
        if (typeof ref === 'string' && ref.startsWith('=')) { if (!states[ref.slice(1)] || String(states[ref.slice(1)]).startsWith('=')) fail(where, 0, vn + '/' + st + ' is an alias of ' + ref.slice(1) + ', which is not a drawing'); variants[vn][st] = ref; continue; }
        if (typeof ref !== 'string' || !ref.startsWith('#') || !groups.has(ref.slice(1))) fail(where, 0, vn + '/' + st + ' names ' + JSON.stringify(ref) + ', which is no <g id> in ' + p.file);
        const ps = []; used.add(ref.slice(1)); variants[vn][st] = drawing(groups.get(ref.slice(1)), file, ID, grads, ps, shapes); drawn.push([vn + '/' + st, ps]); } }
    for (const id of groups.keys()) if (!used.has(id)) fail(file, groups.get(id).line, 'drawing #' + id + ' is not used by the manifest');
    for (const [id, g] of grads) if (!g.used) fail(file, g.line, 'gradient #' + id + ' is used by no drawing');
    for (const [id, q] of shapes) if (!q.used) fail(file, q.el.line, 'shared shape #' + id + ' is used by no drawing');
    const out = { component: p.component, slot: p.slot, pack: man.pack, version: man.version, viewBox: vb, fit: p.fit };
    if (p.fit === 'nine') out.insets = p.insets;
    const loop = loopOf(p.motion.loop === undefined ? fail(where, 0, 'motion.loop is null or a loop') : p.motion.loop, where, file, drawn);
    if (loop === null) for (const [at, ps] of drawn) for (const q of ps) if (q !== null) fail(file, 0, at + ': data-part="' + q + '" with no loop to move it');
    const motion = {}; for (const [k, v] of Object.entries(p.motion)) motion[k] = k === 'loop' ? loop : v;
    return Object.assign(out, { supports: p.supports, variants, motion, references: p.references, source: p.file });
  });
  return { format: 'exp7-art-pack/1', pack: man.pack, version: man.version, sources: hash.digest('hex'), pieces };
}

/* the lean's block for a pack, and writing it in */
export const blockId = (pack) => 'art-' + pack;
export function packText(pack) { return JSON.stringify(pack); }
export function writeLean(lean, pack) {
  const html = readFileSync(lean, 'utf8'), id = blockId(pack.pack);
  const re = new RegExp('(<script type="text/plain" id="' + id + '" data-exp7-shared="' + id + '">)([\\s\\S]*?)(</script>)');
  if (!re.test(html)) fail(lean, 0, 'no <script type="text/plain" id="' + id + '" data-exp7-shared="' + id + '"> block to write into');
  writeFileSync(lean, html.replace(re, (m, a, b, c) => a + packText(pack) + c));
}
export function leanPack(html, pack) {
  const id = blockId(pack), re = new RegExp('<script type="text/plain" id="' + id + '" data-exp7-shared="' + id + '">([\\s\\S]*?)</script>'), m = re.exec(html);
  return m ? m[1] : null;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const args = process.argv.slice(2), dir = args[0], opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
  if (!dir) { console.log('usage: node tools/art/compile.mjs <pack dir> [--out pack.json] [--lean lean.html]'); process.exit(1); }
  try {
    const pack = compilePack(dir);
    if (opt('--out')) writeFileSync(opt('--out'), JSON.stringify(pack, null, 1));
    if (opt('--lean')) writeLean(opt('--lean'), pack);
    console.log('compiled ' + pack.pack + ' v' + pack.version + ': ' + pack.pieces.length + ' pieces, sources ' + pack.sources.slice(0, 12));
  } catch (e) { if (e instanceof ArtError) { console.log('art: ' + e.message); process.exit(1); } throw e; }
}
