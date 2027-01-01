#!/usr/bin/env python3
"""jrbc: compile an SVG subset (+ pipeline2 states.json) into JRB v0. Python 3.9+, stdlib only.
Subset: svg viewBox, defs, g, use(href,transform), path(d: M L H V C Q Z abs/rel, fill, transform),
solid fills (#rgb/#rrggbb/none), linear/radialGradient (stops, stop-opacity, gradientUnits, gradientTransform, href),
pattern (userSpaceOnUse tiles, href + patternTransform).  See ../format/JRB.md.
usage: jrbc.py in.svg [--states states.json --button x,y,w,h,r] -o out.jrb [--names]"""
import sys, re, struct, json, math, argparse, gzip
import xml.etree.ElementTree as ET

Q = 64  # quant steps per user unit

def varint(n):
    out = bytearray()
    while True:
        b = n & 0x7F; n >>= 7
        if n: out.append(b | 0x80)
        else: out.append(b); return bytes(out)
def zz(n): return (n << 1) ^ (n >> 63)
def sv(n): return varint(zz(n))
def f32(*v): return struct.pack('<%df' % len(v), *v)

def mat_mul(a, b):  # (a,b,c,d,e,f) svg order; returns a*b
    return (a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3],
            a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5])
I = (1., 0., 0., 1., 0., 0.)
def parse_tf(s):
    m = I
    for name, args in re.findall(r'(\w+)\s*\(([^)]*)\)', s or ''):
        v = [float(x) for x in re.findall(r'[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?', args)]
        if name == 'matrix': t = tuple(v)
        elif name == 'translate': t = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == 'scale': t = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == 'rotate':
            r = math.radians(v[0]); c, s_ = math.cos(r), math.sin(r); t = (c, s_, -s_, c, 0, 0)
            if len(v) == 3: t = mat_mul(mat_mul((1, 0, 0, 1, v[1], v[2]), t), (1, 0, 0, 1, -v[1], -v[2]))
        else: raise ValueError('transform ' + name)
        m = mat_mul(m, t)
    return m

def color(s):
    s = s.strip()
    if s.startswith('#'):
        h = s[1:]
        if len(h) == 3: h = ''.join(c * 2 for c in h)
        return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
    named = {'black': (0, 0, 0), 'white': (255, 255, 255)}
    if s in named: return named[s]
    raise ValueError('color ' + s)

NUM = r'[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?'
def parse_d(d):
    """-> list of subpaths: [(start(x,y), [(verb, [pts...])...])] verbs: 0 L, 1 Q, 2 C"""
    toks = re.findall(r'[MmLlHhVvCcQqZz]|' + NUM, d)
    subs = []; i = 0; cmd = None; cx = cy = sx = sy = 0.0; cur = None
    def num():
        nonlocal i
        v = float(toks[i]); i += 1; return v
    while i < len(toks):
        t = toks[i]
        if t.isalpha(): cmd = t; i += 1
        elif cmd is None: raise ValueError('d')
        rel = cmd.islower(); c = cmd.upper()
        if c == 'Z':
            cx, cy = sx, sy; cur = None; cmd = None; continue
        ox, oy = (cx, cy) if rel else (0., 0.)
        if c == 'M':
            cx, cy = num() + ox, num() + oy; sx, sy = cx, cy
            cur = ((cx, cy), []); subs.append(cur); cmd = 'l' if rel else 'L'; continue
        if cur is None: cur = ((cx, cy), []); subs.append(cur)
        if c == 'L': cx, cy = num() + ox, num() + oy; cur[1].append((0, [(cx, cy)]))
        elif c == 'H': cx = num() + (cx if rel else 0); cur[1].append((0, [(cx, cy)]))
        elif c == 'V': cy = num() + (cy if rel else 0); cur[1].append((0, [(cx, cy)]))
        elif c == 'Q':
            p = [(num() + ox, num() + oy) for _ in range(2)]; cx, cy = p[-1]; cur[1].append((1, p))
        elif c == 'C':
            p = [(num() + ox, num() + oy) for _ in range(3)]; cx, cy = p[-1]; cur[1].append((2, p))
        else: raise ValueError('cmd ' + c)
    return [s for s in subs if s[1]]

def bbox(subs):
    xs = [s[0][0] for s in subs] + [p[0] for s in subs for _, ps in s[1] for p in ps]
    ys = [s[0][1] for s in subs] + [p[1] for s in subs for _, ps in s[1] for p in ps]
    return min(xs), min(ys), max(xs), max(ys)

class C:
    def __init__(s):
        s.paths = []; s.path_ix = {}; s.paints = []; s.paint_ix = {}; s.nodes = []; s.names = []
    def path(s, subs):
        b = bytearray(varint(len(subs))); px = py = 0
        for (x0, y0), segs in subs:
            verbs = [v for v, _ in segs]
            b += varint(len(verbs))
            for k in range(0, len(verbs), 4):
                byte = 0
                for j, v in enumerate(verbs[k:k+4]): byte |= v << (2 * j)
                b.append(byte)
            for x, y in [(x0, y0)] + [p for _, ps in segs for p in ps]:
                qx, qy = int(round(x * Q)), int(round(y * Q))
                b += sv(qx - px) + sv(qy - py); px, py = qx, qy
        b = bytes(b)
        if b not in s.path_ix: s.path_ix[b] = len(s.paths); s.paths.append(b)
        return s.path_ix[b]
    def paint(s, b):
        if b not in s.paint_ix: s.paint_ix[b] = len(s.paints); s.paints.append(b)
        return s.paint_ix[b]
    def node(s, kind, parent, tf=None, payload=b'', name=''):
        flags = 1 if tf and tf != I else 0
        b = bytes([kind, flags]) + varint(parent + 1) + (f32(*tf) if flags else b'') + payload
        s.nodes.append(b); s.names.append(name); return len(s.nodes) - 1

def compile_svg(svg_text, states=None, button=None):
    root = ET.fromstring(svg_text); ns = '{http://www.w3.org/2000/svg}'
    tag = lambda e: e.tag.replace(ns, '')
    vb = [float(v) for v in root.get('viewBox').replace(',', ' ').split()]
    ids = {e.get('id'): e for e in root.iter() if e.get('id')}
    href = lambda e: e.get('href') or e.get('{http://www.w3.org/1999/xlink}href')
    c = C(); tile_nodes = {}

    def grad_chain(e):
        chain = [e]
        while href(chain[-1]): chain.append(ids[href(chain[-1])[1:]])
        return chain
    def gattr(chain, k, d=None):
        for e in chain:
            if e.get(k) is not None: return e.get(k)
        return d
    def pct(v, d):
        if v is None: return d
        return float(v[:-1]) / 100 if v.endswith('%') else float(v)
    def make_gradient(e, bb):
        ch = grad_chain(e); stops = None
        for g in ch:
            st = [x for x in g if tag(x) == 'stop']
            if st: stops = st; break
        units = gattr(ch, 'gradientUnits', 'objectBoundingBox')
        m = parse_tf(gattr(ch, 'gradientTransform'))
        if units == 'objectBoundingBox':
            m = mat_mul((bb[2] - bb[0], 0, 0, bb[3] - bb[1], bb[0], bb[1]), m)
        lin = tag(e) == 'linearGradient'
        if lin:
            prm = [pct(gattr(ch, 'x1'), 0), pct(gattr(ch, 'y1'), 0), pct(gattr(ch, 'x2'), 1), pct(gattr(ch, 'y2'), 0)]
        else:
            prm = [pct(gattr(ch, 'cx'), .5), pct(gattr(ch, 'cy'), .5), pct(gattr(ch, 'r'), .5), 0]
        b = bytearray([1 if lin else 2]) + f32(*prm) + f32(*m) + bytes([len(stops)])
        for st in stops:
            sty = dict(kv.split(':') for kv in (st.get('style') or '').split(';') if ':' in kv)
            col = color(st.get('stop-color') or sty.get('stop-color', '#000'))
            op = float(st.get('stop-opacity') or sty.get('stop-opacity', 1))
            off = min(1, max(0, pct(st.get('offset'), 0)))
            b += struct.pack('<H', int(round(off * 65535))) + bytes(col + (int(round(op * 255)),))
        return c.paint(bytes(b))

    def tile_node(pat):  # pattern tile content as a def group
        key = pat.get('id')
        if key in tile_nodes: return tile_nodes[key]
        g = c.node(0, -1, payload=b'\x01', name='tile:' + key)  # group, def flag
        tile_nodes[key] = g
        for ch in pat: walk(ch, g)
        return g

    def fill_of(e, subs):
        f = e.get('fill')
        if f is None:
            sty = dict(kv.split(':') for kv in (e.get('style') or '').split(';') if ':' in kv); f = sty.get('fill', '#000')
        if f == 'none': return None
        if f.startswith('url('):
            ref = ids[f[5:-1]]
            if tag(ref) == 'pattern':
                ch = [ref]
                while not [x for x in ch[-1]] and href(ch[-1]): ch.append(ids[href(ch[-1])[1:]])
                content = ch[-1]
                tf = parse_tf(gattr(ch, 'patternTransform'))
                w, h = float(gattr(ch, 'width')), float(gattr(ch, 'height'))
                return ('pat', tile_node(content), tf, w, h)
            return ('paint', make_gradient(ref, bbox(subs)))
        r, g, b = color(f); a = int(round(float(e.get('fill-opacity', 1)) * 255))
        return ('paint', c.paint(bytes([0, r, g, b, a])))

    def walk(e, parent):
        t = tag(e); tf = parse_tf(e.get('transform'))
        if t in ('defs', 'pattern', 'linearGradient', 'radialGradient', 'stop', 'title', 'desc', 'metadata'): return
        if t in ('g', 'svg'):
            if t == 'g' and e.get('id') in uses_targets: return  # emitted as def below
            n = c.node(0, parent, tf, b'\x00', e.get('id') or '')
            for ch in e: walk(ch, n)
        elif t == 'use':
            n = c.node(3, parent, tf, varint(def_group(ids[href(e)[1:]])), 'use')
        elif t == 'path':
            subs = parse_d(e.get('d')); fl = fill_of(e, subs)
            if fl is None: return
            pid = c.path(subs)
            if fl[0] == 'paint': c.node(1, parent, tf, varint(pid) + varint(fl[1]), e.get('id') or '')
            else: c.node(2, parent, tf, varint(pid) + varint(fl[1]) + f32(*fl[2]) + f32(fl[3], fl[4]), 'pat')
        else: raise ValueError('element ' + t)

    defs_done = {}
    def def_group(g):
        k = g.get('id')
        if k not in defs_done:
            n = c.node(0, -1, parse_tf(g.get('transform')), b'\x01', 'def:' + k); defs_done[k] = n
            for ch in g: walk(ch, n)
            # the original <g> is also drawn in place (handled by order in walk_root)
        return defs_done[k]
    uses_targets = set(href(u)[1:] for u in root.iter() if tag(u) == 'use')
    top = c.node(0, -1, None, b'\x00', 'root')
    for ch in root:
        if tag(ch) == 'g' and ch.get('id') in uses_targets:
            c.node(3, top, parse_tf(ch.get('transform')), varint(def_group(ch)), 'use:' + ch.get('id'))
        else: walk(ch, top)

    sections = []
    sections.append((1, varint(len(c.paths)) + b''.join(c.paths)))
    sections.append((2, varint(len(c.paints)) + b''.join(c.paints)))
    sections.append((3, varint(len(c.nodes)) + b''.join(c.nodes)))
    if states:
        sections.append((4, encode_states(states, c, button)))
    return vb, c, sections

EVENTS = ['pointerenter', 'pointerleave', 'pointerdown', 'pointerup', 'focusin', 'focusout', 'keydown', 'keyup', 'cancel', 'select', 'dragstart', 'drop', 'disable', 'enable']
def ev_id(s):
    s = s.lower()
    for k, name in enumerate(EVENTS):
        if name in s: return k
    if 'click' in s: return 3
    if 'enter' in s or 'space' in s: return 6
    if 'escape' in s: return 8
    if 'drag' in s: return 10
    return 255
def bez(s):
    if s == 'linear': return (0, 0, 1, 1)
    return tuple(float(x) for x in re.findall(NUM, s))
def encode_states(st, c, button):
    names = list(st['element'].keys()); ix = {n: i for i, n in enumerate(names)}
    rings = {None: 0, 'focus': 1, 'gold': 2, 'caution': 3}
    eases = list(st['easing'].keys()); eix = {n: i for i, n in enumerate(eases)}
    b = bytearray(varint(len(eases)))
    for e in eases: b += f32(*bez(st['easing'][e]))
    b += varint(len(names))
    for n in names:
        s = st['element'][n]; b += f32(s['lift'], s['tilt'], s['scale'], s['op']) + bytes([rings.get(s['ring'], 0)])
    tr = [t for t in st['transitions'] if ev_id(t['event']) != 255 and (t['from'] in ix or t['from'] == '*') and t['to'] in ix]
    b += varint(len(tr))
    for t in tr:
        b += bytes([255 if t['from'] == '*' else ix[t['from']], ix[t['to']], ev_id(t['event'])]) + struct.pack('<H', int(t['ms'])) + bytes([eix[t['ease']], t.get('click_path', 0)])
    # subjects: one button (rounded rect in user units) bound to the element machine
    x, y, w, h, r = button
    b += varint(1) + f32(x, y, w, h, r) + bytes([ix['idle']])
    return bytes(b)

def write(vb, sections, names=None):
    out = bytearray(b'JRB\0') + bytes([0, 1 if any(t == 4 for t, _ in sections) else 0]) + struct.pack('<H', Q) + f32(vb[2], vb[3])
    for t, p in sections: out += bytes([t]) + varint(len(p)) + p
    if names: p = '\n'.join(names).encode(); out += bytes([7]) + varint(len(p)) + p
    return bytes(out)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('svg'); ap.add_argument('-o', required=True)
    ap.add_argument('--states'); ap.add_argument('--button', default='143,88,64,19,4.5'); ap.add_argument('--names', action='store_true')
    a = ap.parse_args()
    st = json.load(open(a.states)) if a.states else None
    vb, c, secs = compile_svg(open(a.svg).read(), st, [float(v) for v in a.button.split(',')])
    data = write(vb, secs, c.names if a.names else None); open(a.o, 'wb').write(data)
    rep = {'out': a.o, 'raw': len(data), 'gzip9': len(gzip.compress(data, 9)), 'paths': len(c.paths), 'paints': len(c.paints), 'nodes': len(c.nodes),
           'sections': {t: len(p) for t, p in secs}}
    print(json.dumps(rep))
