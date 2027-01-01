#!/usr/bin/env python3
"""rig: compile a layered SVG ("rig": every top-level <g id> is one animatable layer) into a JRB v1 rig.
Sections: 1 PATHS, 2 PAINTS (same encodings as jrbc), 8 LAYERS, 5 TIMELINE (optional), 9 DATA (optional).
Element subset: g, path (M L H V C S Q T A Z, abs+rel), circle, ellipse, rect, polygon; fill / fill-opacity / fill-rule /
stroke / stroke-width / stroke-opacity / stroke-linecap / stroke-linejoin / opacity / transform / display:none;
solid colours and linear/radial gradients (via jrbc). Python 3.9+, stdlib only."""
import sys, os, re, math, struct, json
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jrbc
from jrbc import varint, sv, f32, parse_tf, mat_mul, color, I

NUM = jrbc.NUM

def arc_to_cubics(x1, y1, rx, ry, phi, fa, fs, x2, y2):
    if (x1, y1) == (x2, y2): return []
    if rx == 0 or ry == 0: return [(2, [(x1, y1), (x2, y2), (x2, y2)])]
    rx, ry = abs(rx), abs(ry); p = math.radians(phi); cp, sp = math.cos(p), math.sin(p)
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = cp * dx + sp * dy, -sp * dx + cp * dy
    lam = x1p ** 2 / rx ** 2 + y1p ** 2 / ry ** 2
    if lam > 1: s = math.sqrt(lam); rx *= s; ry *= s
    num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    co = math.sqrt(max(0, num / den)) * (-1 if fa == fs else 1)
    cxp, cyp = co * rx * y1p / ry, -co * ry * x1p / rx
    cx, cy = cp * cxp - sp * cyp + (x1 + x2) / 2, sp * cxp + cp * cyp + (y1 + y2) / 2
    ang = lambda ux, uy, vx, vy: math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not fs and dt > 0: dt -= 2 * math.pi
    elif fs and dt < 0: dt += 2 * math.pi
    n = max(1, int(math.ceil(abs(dt) / (math.pi / 2) - 1e-9))); d = dt / n; k = 4 / 3 * math.tan(d / 4); out = []
    pt = lambda t: (cx + rx * math.cos(t) * cp - ry * math.sin(t) * sp, cy + rx * math.cos(t) * sp + ry * math.sin(t) * cp)
    dv = lambda t: (-rx * math.sin(t) * cp - ry * math.cos(t) * sp, -rx * math.sin(t) * sp + ry * math.cos(t) * cp)
    for i in range(n):
        a, b = t1 + i * d, t1 + (i + 1) * d; pa, pb, da, db = pt(a), pt(b), dv(a), dv(b)
        out.append((2, [(pa[0] + k * da[0], pa[1] + k * da[1]), (pb[0] - k * db[0], pb[1] - k * db[1]), (x2, y2) if i == n - 1 else pb]))
    return out

def parse_d(d):
    """-> [((x0,y0), [(verb,[pts])...], closed)] verbs 0 L 1 Q 2 C"""
    toks = re.findall(r'[A-Za-z]|' + NUM, d); i = 0; cmd = None; cx = cy = sx = sy = 0.0; cur = None; subs = []; lc = None
    def num():
        nonlocal i
        v = float(toks[i]); i += 1; return v
    def flag():  # arc flags may be packed ("0 01")
        nonlocal i
        t = toks[i]
        if len(t) > 1 and t[0] in '01' and not t.startswith(('0.',)):
            toks[i] = t[1:]; return int(t[0])
        i += 1; return int(float(t))
    while i < len(toks):
        t = toks[i]
        if t.isalpha(): cmd = t; i += 1
        if cmd is None: raise ValueError('d')
        rel = cmd.islower(); c = cmd.upper(); ox, oy = (cx, cy) if rel else (0., 0.)
        if c == 'Z':
            if cur: cur[2][0] = True
            cx, cy = sx, sy; cur = None; lc = None
            if i < len(toks) and not toks[i].isalpha(): cmd = 'L'
            else: cmd = None
            continue
        if c == 'M':
            cx, cy = num() + ox, num() + oy; sx, sy = cx, cy; cur = ((cx, cy), [], [False]); subs.append(cur)
            cmd = 'l' if rel else 'L'; lc = None; continue
        if cur is None: cur = ((cx, cy), [], [False]); subs.append(cur); sx, sy = cx, cy
        segs = cur[1]
        if c == 'L': cx, cy = num() + ox, num() + oy; segs.append((0, [(cx, cy)])); lc = None
        elif c == 'H': cx = num() + (cx if rel else 0); segs.append((0, [(cx, cy)])); lc = None
        elif c == 'V': cy = num() + (cy if rel else 0); segs.append((0, [(cx, cy)])); lc = None
        elif c in 'CS':
            if c == 'C': p1 = (num() + ox, num() + oy)
            else: p1 = (2 * cx - lc[0], 2 * cy - lc[1]) if lc and lc[2] == 'C' else (cx, cy)
            p2 = (num() + ox, num() + oy); p3 = (num() + ox, num() + oy)
            segs.append((2, [p1, p2, p3])); cx, cy = p3; lc = (p2[0], p2[1], 'C')
        elif c in 'QT':
            if c == 'Q': p1 = (num() + ox, num() + oy)
            else: p1 = (2 * cx - lc[0], 2 * cy - lc[1]) if lc and lc[2] == 'Q' else (cx, cy)
            p2 = (num() + ox, num() + oy); segs.append((1, [p1, p2])); cx, cy = p2; lc = (p1[0], p1[1], 'Q')
        elif c == 'A':
            rx, ry, ph = num(), num(), num(); fa = flag(); fs = flag(); x2, y2 = num() + ox, num() + oy
            segs.extend(arc_to_cubics(cx, cy, rx, ry, ph, fa, fs, x2, y2)); cx, cy = x2, y2; lc = None
        else: raise ValueError('cmd ' + c)
    return [s for s in subs if s[1]]

def ellipse_subs(cx, cy, rx, ry):
    k = 0.5522847498307936
    return [((cx + rx, cy), [(2, [(cx + rx, cy + k * ry), (cx + k * rx, cy + ry), (cx, cy + ry)]), (2, [(cx - k * rx, cy + ry), (cx - rx, cy + k * ry), (cx - rx, cy)]),
            (2, [(cx - rx, cy - k * ry), (cx - k * rx, cy - ry), (cx, cy - ry)]), (2, [(cx + k * rx, cy - ry), (cx + rx, cy - k * ry), (cx + rx, cy)])], [True])]

def xf_subs(subs, m):
    X = lambda p: (m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5])
    return [(X(s), [(v, [X(p) for p in ps]) for v, ps in segs], cl) for s, segs, cl in subs]

CAP = {'butt': 0, 'round': 1, 'square': 2}; JOIN = {'miter': 0, 'round': 1, 'bevel': 2}

class Rig:
    def __init__(s, q):
        s.q = q; s.paths = []; s.path_ix = {}; s.paints = []; s.paint_ix = {}; s.layers = []
    def path(s, subs):
        b = bytearray(varint(len(subs))); px = py = 0
        for (x0, y0), segs, cl in subs:
            verbs = [v for v, _ in segs]
            b += varint(len(verbs) * 2 + (1 if cl[0] else 0))  # low bit: closed (strokes need it)
            for k in range(0, len(verbs), 4):
                byte = 0
                for j, v in enumerate(verbs[k:k + 4]): byte |= v << (2 * j)
                b.append(byte)
            for x, y in [(x0, y0)] + [p for _, ps in segs for p in ps]:
                qx, qy = int(round(x * s.q)), int(round(y * s.q)); b += sv(qx - px) + sv(qy - py); px, py = qx, qy
        b = bytes(b)
        if b not in s.path_ix: s.path_ix[b] = len(s.paths); s.paths.append(b)
        return s.path_ix[b]
    def paint(s, b):
        if b not in s.paint_ix: s.paint_ix[b] = len(s.paints); s.paints.append(b)
        return s.paint_ix[b]

def style_of(e):
    d = dict(e.attrib)
    for kv in (e.get('style') or '').split(';'):
        if ':' in kv: k, v = kv.split(':', 1); d[k.strip()] = v.strip()
    return d

INHERIT = ('fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin')

def compile_rig(svg_text, q=10, layer_filter=None):
    root = ET.fromstring(svg_text); ns = '{http://www.w3.org/2000/svg}'
    tag = lambda e: e.tag.replace(ns, '')
    vb = [float(v) for v in root.get('viewBox').replace(',', ' ').split()]
    ids = {e.get('id'): e for e in root.iter() if e.get('id')}
    R = Rig(q); stats = {'items': 0}
    # gradients through jrbc's encoder (shares paint table semantics)
    shim = jrbc.C(); shim.paint = R.paint
    def gradient(ref, bb, op):
        ch = [ref]
        while (ch[-1].get('href') or ch[-1].get('{http://www.w3.org/1999/xlink}href')):
            h = ch[-1].get('href') or ch[-1].get('{http://www.w3.org/1999/xlink}href'); ch.append(ids[h[1:]])
        g = lambda k, d=None: next((x.get(k) for x in ch if x.get(k) is not None), d)
        pct = lambda v, d: d if v is None else (float(v[:-1]) / 100 if v.endswith('%') else float(v))
        stops = next([x for x in c if tag(x) == 'stop'] for c in ch if [x for x in c if tag(x) == 'stop'])
        m = parse_tf(g('gradientTransform'))
        if g('gradientUnits', 'objectBoundingBox') == 'objectBoundingBox': m = mat_mul((bb[2] - bb[0], 0, 0, bb[3] - bb[1], bb[0], bb[1]), m)
        lin = tag(ref) == 'linearGradient'
        prm = [pct(g('x1'), 0), pct(g('y1'), 0), pct(g('x2'), 1), pct(g('y2'), 0)] if lin else [pct(g('cx'), .5), pct(g('cy'), .5), pct(g('r'), .5), 0]
        b = bytearray([1 if lin else 2]) + f32(*prm) + f32(*m) + bytes([len(stops)])
        for st in stops:
            sty = style_of(st); col = color(sty.get('stop-color', '#000')); o = float(sty.get('stop-opacity', 1)) * op
            b += struct.pack('<H', int(round(min(1, max(0, pct(st.get('offset'), 0))) * 65535))) + bytes(col + (int(round(o * 255)),))
        return R.paint(bytes(b))
    def paint_of(v, op, bb):
        if v is None or v == 'none': return None
        if v.startswith('url('): return gradient(ids[v[5:-1]], bb, op)
        r, g_, b = color(v); return R.paint(bytes([0, r, g_, b, int(round(max(0, min(1, op)) * 255))]))

    def shape(e, t):
        n = lambda k, d=0.0: float(e.get(k, d))
        if t == 'path': return parse_d(e.get('d', ''))
        if t == 'circle': return ellipse_subs(n('cx'), n('cy'), n('r'), n('r'))
        if t == 'ellipse': return ellipse_subs(n('cx'), n('cy'), n('rx'), n('ry'))
        if t == 'rect':
            x, y, w, h = n('x'), n('y'), n('width'), n('height')
            return [((x, y), [(0, [(x + w, y)]), (0, [(x + w, y + h)]), (0, [(x, y + h)])], [True])]
        if t in ('polygon', 'polyline'):
            v = [float(a) for a in re.findall(NUM, e.get('points', ''))]; pts = list(zip(v[0::2], v[1::2]))
            return [(pts[0], [(0, [p]) for p in pts[1:]], [t == 'polygon'])]
        raise ValueError('element ' + t)

    def items_of(e, m, inh, op, out):
        t = tag(e); st = style_of(e)
        if st.get('display') == 'none': return
        if t in ('defs', 'linearGradient', 'radialGradient', 'title', 'desc', 'metadata', 'style'): return
        m = mat_mul(m, parse_tf(e.get('transform'))); inh = dict(inh)
        for k in INHERIT:
            if k in st: inh[k] = st[k]
        op = op * float(st.get('opacity', 1))
        if op <= 0: return
        if t == 'g':
            for c in e: items_of(c, m, inh, op, out)
            return
        subs = shape(e, t)
        if not subs: return
        subs = xf_subs(subs, m)          # bake the static transform inside the layer (layers animate as a whole)
        bb = jrbc.bbox([(s, segs) for s, segs, _ in subs])
        sc = math.sqrt(abs(m[0] * m[3] - m[1] * m[2]))
        fp = paint_of(inh.get('fill', '#000'), op * float(inh.get('fill-opacity', 1)), bb)
        if fp is not None:
            out.append(bytes([1 if inh.get('fill-rule') == 'evenodd' else 0]) + varint(R.path(subs)) + varint(fp)); stats['items'] += 1
        spt = paint_of(inh.get('stroke'), op * float(inh.get('stroke-opacity', 1)), bb)
        if spt is not None:
            w = float(inh.get('stroke-width', 1)) * sc
            out.append(bytes([2]) + varint(R.path(subs)) + varint(spt) + f32(w) + bytes([CAP[inh.get('stroke-linecap', 'butt')], JOIN[inh.get('stroke-linejoin', 'miter')]]))
            stats['items'] += 1

    lay = bytearray(); nl = 0
    for g in root:
        if tag(g) != 'g' or not g.get('id'): continue
        if layer_filter and not layer_filter(g.get('id')): continue
        out = []; items_of(g, I, {}, 1.0, out)
        flags = int(g.get('data-flags', 0))
        nm = g.get('id').encode()
        lay += varint(len(nm)) + nm + bytes([flags]) + varint(len(out)) + b''.join(out); nl += 1
    secs = [(1, varint(len(R.paths)) + b''.join(R.paths)), (2, varint(len(R.paints)) + b''.join(R.paints)), (8, varint(nl) + bytes(lay))]
    return vb, R, secs, stats

def data_section(entries):
    """entries: list of (name, list[float] | str). f32 arrays or utf8 strings."""
    b = bytearray(varint(len(entries)))
    for name, v in entries:
        nm = name.encode(); b += varint(len(nm)) + nm
        if isinstance(v, str): s = v.encode(); b += bytes([1]) + varint(len(s)) + s
        else: b += bytes([0]) + varint(len(v)) + f32(*v)
    return bytes(b)

def write(vb, q, secs):
    out = bytearray(b'JRB\0') + bytes([1, 2]) + struct.pack('<H', q) + f32(vb[2], vb[3])  # version 1, flags bit1 = rig
    for t, p in secs: out += bytes([t]) + varint(len(p)) + p
    return bytes(out)
