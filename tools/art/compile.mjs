/* Exp7 art compiler (docs/design-system.md section 7.3): an art pack's SVG sources and manifest -> exp7-art-pack/1.
 *   node tools/art/compile.mjs <pack dir> [--out pack.json] [--lean <exp7-platform-lean.html>]
 * <pack dir> holds manifest.json (exp7-art-manifest/1) and the SVG files it names, e.g. exp7-budget-studies/art/budget-journal.
 * --lean writes the compiled pack into the lean's <script type="text/plain" id="art-<pack>"> block.
 * Each piece's SVG has its viewBox and one <g id="..."> per drawing; the manifest maps each variant's states to a drawing
 * ("#id") or to another state of the same variant ("=hover"). Drawings compile to JRViews items in the piece's coordinates:
 *   rect fill -> rect (rrect with rx); rect stroke -> border (the stroke's outer edge, drawn inside); circle fill -> rrect;
 *   circle stroke -> border; path fill -> path; path stroke -> stroke (width, join, cap, miterlimit, dasharray).
 * Colours are #rrggbb, #rrggbbaa (see-through, phase 4) or var(--token). Every shape names its fill (none or a colour), since SVG's default fill is black.
 * Anything outside the subset fails here, naming the file, the element and its line. Gradients, use and tile are not built yet. */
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
function colour(file, el, name) {
  const v = el.attrs[name]; if (v == null) return undefined; if (v === 'none') return null;
  if (/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(v)) return v.toUpperCase();
  const m = /^var\(--([A-Za-z][A-Za-z0-9]*)\)$/.exec(v); if (m) return { token: m[1] };
  fail(file, el.line, '<' + el.tag + '> ' + name + '="' + v + '": use #rrggbb, #rrggbbaa, var(--token) or none (gradients are not built yet)');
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
const ALLOWED = { g: 1, rect: 1, circle: 1, path: 1 };
const COMMON = new Set(['id', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-miterlimit', 'stroke-dasharray', 'transform', 'display', 'data-note']);
const OWN = { g: [], rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], circle: ['cx', 'cy', 'r'], path: ['d'] };

/* compile one drawing (a <g>) into items, in document order */
function drawing(g, file, m0) {
  const items = [];
  (function walk(el, m) {
    for (const k of el.kids) {
      if (!ALLOWED[k.tag]) fail(file, k.line, '<' + k.tag + '> is outside the art subset (svg, g, rect, circle, path; use, defs and gradients are not built yet)');
      for (const a of Object.keys(k.attrs)) if (!COMMON.has(a) && !OWN[k.tag].includes(a)) fail(file, k.line, '<' + k.tag + '> attribute ' + a + ' is outside the subset');
      const mm = mul(m, transform(file, k));
      if (k.tag === 'g') { if (k.attrs.fill || k.attrs.stroke) fail(file, k.line, 'put fill and stroke on the shapes, not on <g>'); walk(k, mm); continue; }
      if (k.kids.length) fail(file, k.line, '<' + k.tag + '> cannot hold elements');
      const fill = colour(file, k, 'fill'), stroke = colour(file, k, 'stroke');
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
        continue;
      }
      const cmds = parsePath(k.attrs.d || '', file, k).map((c) => { const o = [c[0]]; for (let i = 1; i < c.length; i += 2) o.push(...at(mm, c[i], c[i + 1])); return o; });
      if (fill) items.push(['path', cmds, fill]);
      if (stroke) items.push(['stroke', cmds, stroke, strokeOpts(file, k, Math.sqrt(Math.abs(mm[0] * mm[3] - mm[1] * mm[2])))]);
      if (!fill && !stroke) fail(file, k.line, '<path> draws nothing');
    }
  })(g, m0);
  return items;
}

/* compile a whole pack */
export function compilePack(dir) {
  const mfile = join(dir, 'manifest.json'), man = JSON.parse(readFileSync(mfile, 'utf8')), hash = createHash('sha256');
  if (man.format !== 'exp7-art-manifest/1') fail(mfile, 0, 'format must be exp7-art-manifest/1');
  if (typeof man.pack !== 'string' || !Array.isArray(man.pieces)) fail(mfile, 0, 'a manifest needs pack and pieces');
  hash.update(readFileSync(mfile));
  const pieces = man.pieces.map((p, pi) => {
    const where = mfile + ' pieces[' + pi + '] ' + p.component + '/' + p.slot;
    for (const k of ['component', 'slot', 'file', 'fit', 'supports', 'variants', 'motion', 'references']) if (p[k] == null) fail(where, 0, 'missing ' + k);
    const file = join(dir, p.file), src = readFileSync(file, 'utf8'); hash.update(p.file + '\0'); hash.update(src);
    const doc = parseXml(src, file), svgs = doc.kids.filter((k) => k.tag === 'svg'); if (svgs.length !== 1) fail(file, 0, 'one <svg> per piece');
    const svg = svgs[0], vb = (svg.attrs.viewBox || '').split(/[\s,]+/).filter(Boolean).map(Number);
    if (vb.length !== 4 || vb.some((v) => !isFinite(v))) fail(file, svg.line, 'the svg needs a viewBox');
    for (const a of Object.keys(svg.attrs)) if (!['viewBox', 'xmlns', 'width', 'height', 'data-piece'].includes(a)) fail(file, svg.line, '<svg> attribute ' + a + ' is outside the subset');
    const groups = new Map(); for (const k of svg.kids) { if (k.tag !== 'g' || !k.attrs.id) fail(file, k.line, 'the svg holds one <g id="..."> per drawing'); groups.set(k.attrs.id, k); }
    const used = new Set(), variants = {};
    for (const [vn, states] of Object.entries(p.variants)) { variants[vn] = {};
      for (const [st, ref] of Object.entries(states)) {
        if (typeof ref === 'string' && ref.startsWith('=')) { if (!states[ref.slice(1)] || String(states[ref.slice(1)]).startsWith('=')) fail(where, 0, vn + '/' + st + ' is an alias of ' + ref.slice(1) + ', which is not a drawing'); variants[vn][st] = ref; continue; }
        if (typeof ref !== 'string' || !ref.startsWith('#') || !groups.has(ref.slice(1))) fail(where, 0, vn + '/' + st + ' names ' + JSON.stringify(ref) + ', which is no <g id> in ' + p.file);
        used.add(ref.slice(1)); variants[vn][st] = drawing(groups.get(ref.slice(1)), file, ID); } }
    for (const id of groups.keys()) if (!used.has(id)) fail(file, groups.get(id).line, 'drawing #' + id + ' is not used by the manifest');
    const out = { component: p.component, slot: p.slot, pack: man.pack, version: man.version, viewBox: vb, fit: p.fit };
    if (p.fit === 'nine') out.insets = p.insets;
    return Object.assign(out, { supports: p.supports, variants, motion: p.motion, references: p.references, source: p.file });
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
