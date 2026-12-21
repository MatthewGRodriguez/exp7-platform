#!/usr/bin/env python3
"""Build or extend a JRF v1 font (the format JRender's Core loads with jrd_font, see rust/runtime/src/dl.rs Font::parse).

  python3 tools/jrf_font.py extend BASE.jrf OUT.jrf SOURCE.ttf|.woff2 [SOURCE ...] [--ranges A0-17F] [--if-present 180-24F,...]

`extend` keeps every glyph of BASE.jrf byte for byte (same header, same outlines, same advances) and adds each codepoint in
--ranges (default A0-17F, Latin-1 and Latin Extended-A) that BASE lacks, read from the first SOURCE that has it, plus each
codepoint in --if-present that some SOURCE has. Sources must be TrueType outlines (quadratic) with the
same units per em; their implied on-curve points are written out, rounded half to even, so JRF stays integer (Q = 1).
A codepoint in the ranges that no source has is listed and fails the build: there is no substitute glyph.

  python3 tools/jrf_font.py place BASE.jrf OUT.jrf --advance 0.9

`place` keeps every glyph of BASE.jrf byte for byte and adds U+FFFC OBJECT REPLACEMENT CHARACTER as a blank glyph (no outline)
--advance em wide: the place a mark holds in a line of text, where the art that draws the mark goes (1.8.87, docs/fonts.md).
BASE must not have U+FFFC already.

  python3 tools/jrf_font.py list FONT.jrf        # header and codepoints

Needs fontTools (and brotli for .woff2).
"""
import struct, sys

# ---------- JRF read / write ----------
def _uv(b, i):
    v = sh = 0
    while True:
        x = b[i]; i += 1; v |= (x & 0x7f) << sh
        if not x & 0x80: return v, i
        sh += 7
def _sv(b, i):
    u, i = _uv(b, i); return (u >> 1) ^ -(u & 1), i
def _euv(v):
    o = bytearray()
    while True:
        b = v & 0x7f; v >>= 7
        if v: o.append(b | 0x80)
        else: o.append(b); return bytes(o)
def _esv(v): return _euv(v << 1 if v >= 0 else ((-v) << 1) - 1)

def parse(b):
    """JRF bytes -> {upm, asc, desc, q, glyphs: [(cp, adv_q, [(verbs, points)])]}, points in Q units"""
    if b[:4] != b'JRF\0' or b[4] != 1: raise ValueError('not JRF v1')
    upm, asc, desc, q = struct.unpack('<HhhH', b[6:14]); i = 14
    n, i = _uv(b, i); cp = 0; gl = []
    for _ in range(n):
        d, i = _uv(b, i); cp += d; adv, i = _uv(b, i); ns, i = _uv(b, i); subs = []; px = py = 0
        for _ in range(ns):
            nv, i = _uv(b, i); verbs = []
            for k in range(nv):
                if k % 4 == 0: pk = b[i]; i += 1
                verbs.append((pk >> (2 * (k % 4))) & 3)
            pts = []
            for _ in range(1 + sum(v + 1 for v in verbs)):
                dx, i = _sv(b, i); dy, i = _sv(b, i); px += dx; py += dy; pts.append((px, py))
            subs.append((verbs, pts))
        gl.append((cp, adv, subs))
    if i != len(b): raise ValueError('trailing bytes')
    return dict(upm=upm, asc=asc, desc=desc, q=q, glyphs=gl)

def write(f):
    out = bytearray(b'JRF\0\x01\x00' + struct.pack('<HhhH', f['upm'], f['asc'], f['desc'], f['q']) + _euv(len(f['glyphs'])))
    prev = 0
    for cp, adv, subs in f['glyphs']:
        if cp < prev or (prev and cp == prev): raise ValueError('codepoints out of order at U+%04X' % cp)
        out += _euv(cp - prev) + _euv(adv) + _euv(len(subs)); prev = cp; px = py = 0  # point chain restarts per glyph
        for verbs, pts in subs:
            out += _euv(len(verbs))
            for k in range(0, len(verbs), 4):
                byte = 0
                for j, v in enumerate(verbs[k:k + 4]): byte |= v << (2 * j)
                out.append(byte)
            for x, y in pts: out += _esv(x - px) + _esv(y - py); px, py = x, y
    return bytes(out)

# ---------- TrueType glyph -> JRF subpaths ----------
def _sub(contour):
    """one TrueType contour [(x, y, on)] -> (verbs, points): lines and quads from the first on-curve point, implied
    on-curve points written out (rounded half to even); the closing segment is written only when it is a curve"""
    k = next((i for i, p in enumerate(contour) if p[2]), None)
    if k is None:  # all off-curve: start between the last and first point
        a, b = contour[-1], contour[0]; st = (round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2)); seq = contour
    else:
        seq = contour[k:] + contour[:k]; st = seq[0][:2]; seq = seq[1:]
    verbs, pts, off = [], [st], None
    for x, y, on in seq:
        if on:
            if off is None: verbs.append(0); pts.append((x, y))
            else: verbs.append(1); pts += [off, (x, y)]; off = None
        else:
            if off is not None: verbs.append(1); pts += [off, (round((off[0] + x) / 2), round((off[1] + y) / 2))]
            off = (x, y)
    if off is not None: verbs.append(1); pts += [off, st]
    return verbs, pts

def glyph(font, gname):
    glyf = font['glyf']; coords, ends, flags = glyf[gname].getCoordinates(glyf); subs = []; s = 0
    for e in ends:
        subs.append(_sub([(int(coords[i][0]), int(coords[i][1]), flags[i] & 1) for i in range(s, e + 1)])); s = e + 1
    return font['hmtx'][gname][0], subs

def ranges(spec):
    out = set()
    for part in spec.split(','):
        a, _, b = part.partition('-'); out |= set(range(int(a, 16), int(b or a, 16) + 1))
    return out

def extend(base_path, out_path, sources, want, extra=frozenset()):
    from fontTools.ttLib import TTFont
    base = parse(open(base_path, 'rb').read())
    if base['q'] != 1: raise SystemExit('base Q must be 1')
    fonts = [TTFont(p) for p in sources]
    for p, f in zip(sources, fonts):
        if 'glyf' not in f: raise SystemExit(p + ': not TrueType outlines')
        if f['head'].unitsPerEm != base['upm']: raise SystemExit(p + ': units per em differ from the base')
    have = {g[0] for g in base['glyphs']}; added = []; missing = []
    want = set(want) | {cp for cp in extra if any(cp in f.getBestCmap() for f in fonts)}
    for cp in sorted(want - have):
        src = next((f for f in fonts if cp in f.getBestCmap()), None)
        if src is None: missing.append(cp); continue
        adv, subs = glyph(src, src.getBestCmap()[cp]); added.append((cp, adv, subs))
    if missing: raise SystemExit('no source has: ' + ' '.join('U+%04X' % c for c in missing))
    out = dict(base, glyphs=sorted(base['glyphs'] + added, key=lambda g: g[0]))
    b = write(out); back = parse(b)
    kept = {g[0]: g for g in back['glyphs']}
    if any(kept[g[0]] != g for g in base['glyphs']): raise SystemExit('a base glyph changed')
    open(out_path, 'wb').write(b)
    return base, added, len(b)

PLACE = 0xFFFC
def place(base_path, out_path, advance):
    base = parse(open(base_path, 'rb').read())
    if base['q'] != 1: raise SystemExit('base Q must be 1')
    if any(g[0] == PLACE for g in base['glyphs']): raise SystemExit(base_path + ' already has U+FFFC')
    if not 0 < advance <= 2: raise SystemExit('--advance is in em, above 0 and at most 2')
    out = dict(base, glyphs=sorted(base['glyphs'] + [(PLACE, round(advance * base['upm']), [])], key=lambda g: g[0]))
    b = write(out); back = parse(b)
    kept = {g[0]: g for g in back['glyphs']}
    if any(kept[g[0]] != g for g in base['glyphs']): raise SystemExit('a base glyph changed')
    open(out_path, 'wb').write(b)
    return base, len(b)

if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == 'list':
        f = parse(open(a[1], 'rb').read())
        print('upm %d asc %d desc %d q %d glyphs %d' % (f['upm'], f['asc'], f['desc'], f['q'], len(f['glyphs'])))
        print(''.join(chr(g[0]) for g in f['glyphs']))
    elif a and a[0] == 'extend':
        opt = {}
        for flag in ('--ranges', '--if-present'):
            if flag in a: k = a.index(flag); opt[flag] = a[k + 1]; a = a[:k] + a[k + 2:]
        base, added, size = extend(a[1], a[2], a[3:], ranges(opt.get('--ranges', 'A0-17F')),
                                   ranges(opt['--if-present']) if '--if-present' in opt else frozenset())
        print('%s: %d base glyphs kept, %d added, %d bytes' % (a[2], len(base['glyphs']), len(added), size))
    elif a and a[0] == 'place' and '--advance' in a:
        k = a.index('--advance'); adv = float(a[k + 1]); a = a[:k] + a[k + 2:]
        base, size = place(a[1], a[2], adv)
        print('%s: %d base glyphs kept, U+FFFC added %.3f em wide, %d bytes' % (a[2], len(base['glyphs']), adv, size))
    else:
        print(__doc__); sys.exit(2)
