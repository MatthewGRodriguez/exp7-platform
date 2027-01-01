#!/usr/bin/env python3
"""Coin: assemble the shipped loop coin (logo/pipe 01_draw coin.svg + 05_web_code parts_full/parts_loop + the ray
generator from 06_slate_pack logo_logic.js) into samples/coin_rig.svg, then compile to web/coin.jrb with its timeline.
Read-only on the pipeline folder. usage: prep_coin.py PIPE_DIR OUT_DIR"""
import sys, os, re, json, math, struct
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'compiler'))
import rig
from jrbc import varint, f32

pipe, outd = sys.argv[1], sys.argv[2]
coin = open(os.path.join(pipe, '01_draw/coin.svg')).read()
full = json.load(open(os.path.join(pipe, '05_web_code/parts_full.json')))
loop = json.load(open(os.path.join(pipe, '05_web_code/parts_loop.json')))
html = full['html']

def grp(gid):  # inner XML of a coin.svg layer group (balanced <g>)
    i = coin.index('<g id="%s"' % gid); j = coin.index('>', i) + 1; depth = 1; k = j
    while depth:
        a, b = coin.find('<g', k), coin.find('</g>', k)
        if a != -1 and a < b: depth += 1; k = a + 2
        else: depth -= 1; k = b + 4
    return coin[j:k - 4]
def web_svg(cls):  # inner of <svg class=cls> or <div class=cls><svg>
    m = re.search(r'<svg class=%s [^>]*>(.*?)</svg>' % cls, html) or re.search(r'<div class=%s><svg [^>]*>(.*?)</svg>' % cls, html)
    s = m.group(1)
    return re.sub(r'(\s[\w-]+)=([^"\s>]+)', r'\1="\2"', s).replace('/>', '/>')   # quote bare attributes

def Y(g, a, b, k, s):   # logo_logic.js Y(): rays / ray highlights (same geometry as 01_draw)
    d = ''; q = math.tan(g * math.pi / 180); A = a * q; B = b * q
    while k < 22:
        u = math.cos((k + .5) * math.pi / 11); n = math.sin((k + .5) * math.pi / 11)
        p = lambda R, O: '%.1f %.1f' % (128 + R * n + O * u, 128 - R * u + O * n)
        d += 'M' + p(a, -A) + 'L' + p(b, -B) + 'A%.1f %.1f 0 0 1 ' % (B, B) + p(b, B) + 'L' + p(a, A) + 'A%.1f %.1f 0 0 1 ' % (A, A) + p(a, -A) + 'Z'
        k += s
    return d

base = ''.join(grp(g) for g in ['rim', 'rim_words', 'rim_dots', 'ring', 'ring_text', 'field']) + '<path fill="#2f4fd0" d="%s"/>' % Y(3.7, 46, 84.5, 0, 1)
tiger = ''.join(grp(g) for g in ['tiger_base', 'tiger_grey', 'tiger_orange', 'tiger_black', 'tiger_eyes'])
star = lambda l, t: '<polygon fill="#fff" points="%s"/>' % ' '.join('%.3f,%.3f' % (l + x * 12.0 / 100, t + y * 12.0 / 100) for x, y in
                    [(50, 0), (65, 35), (100, 50), (65, 65), (50, 100), (35, 65), (0, 50), (35, 35)])
# sparkle box = 4.688% of 256 = 12.0 units, at left/top % of the coin box
sp = [(float(a), float(b)) for a, b in re.findall(r'<i class=tdl-y style="left:([\d.]+)%;top:([\d.]+)%"', html)]
L = [('b', base), ('ra', '<path fill="#fff" d="%s"/>' % Y(1.6, 50, 82, 0, 2)), ('rb', '<path fill="#fff" d="%s"/>' % Y(1.6, 50, 82, 1, 2)),
     ('t', tiger), ('k', web_svg('tdl-k')), ('sa', web_svg('tdl-sa')), ('sb', web_svg('tdl-sb')), ('sc', web_svg('tdl-sc')), ('g', web_svg('tdl-g'))]
L += [('y%d' % i, star(x * 2.56, y * 2.56)) for i, (x, y) in enumerate(sp)]
svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">' + ''.join('<g id="%s">%s</g>' % (n, c) for n, c in L) + '</svg>'
os.makedirs(os.path.join(outd, 'samples'), exist_ok=True)
open(os.path.join(outd, 'samples/coin_rig.svg'), 'w').write(svg)

# ---- timeline from parts_loop css (CSS keyframe semantics: per-keyframe timing function, missing ends = base value)
css = loop['css']
EASE = {'linear': (0, 0, 1, 1), 'ease': (.25, .1, .25, 1), 'ease-in': (.42, 0, 1, 1), 'ease-out': (0, 0, .58, 1), 'ease-in-out': (.42, 0, .58, 1)}
def ez(s):
    s = s.strip()
    if s in EASE: return EASE[s]
    return tuple(float(v) for v in re.findall(rig.NUM, s))
kfs = {}
for name, body in re.findall(r'@keyframes (\w+)\{((?:[^{}]*\{[^{}]*\})*)\}', css):
    fr = []
    for sel, decl in re.findall(r'([^{}]+)\{([^{}]*)\}', body):
        d = dict(kv.split(':', 1) for kv in decl.split(';') if ':' in kv)
        for s in sel.split(','):
            s = s.strip(); off = 0.0 if s == 'from' else 1.0 if s == 'to' else float(s[:-1]) / 100
            fr.append((off, d))
    kfs[name] = fr
PROP = {'rotate': None, 'scale': 1, 'opacity': 2}
BASE_OP = {'sa': 0, 'sb': 0, 'sc': 0, 'g': 0, 'j': 0, 'ra': 0, 'rb': 0, 'y': 0}
eases = []; tracks = []
def ei(e):
    if e not in eases: eases.append(e)
    return eases.index(e)
for cls, anims in re.findall(r'#td-logo \.tdl-(\w+)\{animation:([^}]+)\}', css):
    if anims.strip() == 'none': continue
    for a in anims.split(','):
        parts = a.split(); name = parts[0]; dur = parts[1]; dflt = ' '.join(p for p in parts[2:] if p != 'infinite')
        assert dur == '8s'
        props = {}
        for off, d in kfs[name]:
            tf = d.get('animation-timing-function')
            for k, v in d.items():
                if k == 'animation-timing-function': continue
                if k == 'rotate':
                    m = re.match(r'y\s+(' + rig.NUM + ')deg', v)
                    pid, val = (0, float(m.group(1))) if m else (3, float(v.replace('deg', '')))
                elif k == 'scale': pid, val = 1, float(v)
                elif k == 'opacity': pid, val = 2, float(v)
                else: raise ValueError(k)
                props.setdefault(pid, {})[off] = (val, tf)
        for pid, keys in props.items():
            basev = {0: 0.0, 1: 1.0, 2: float(BASE_OP.get(cls, 1)), 3: 0.0}[pid]
            if 0.0 not in keys: keys[0.0] = (basev, None)
            if 1.0 not in keys: keys[1.0] = (basev, None)
            ks = [(o, v, ei(ez(tf or dflt))) for o, (v, tf) in sorted(keys.items())]
            layers = ['*'] if cls == 'e' else (['y0', 'y1'] if cls == 'y' else [cls])
            for ly in layers: tracks.append((ly, pid, ks))
tl = bytearray(f32(8000.0)) + varint(len(eases))
for e in eases: tl += f32(*e)
tl += varint(len(tracks))
for ly, pid, ks in tracks:
    nm = ly.encode(); tl += varint(len(nm)) + nm + bytes([pid]) + varint(len(ks))
    for o, v, e in ks: tl += f32(o, v) + bytes([e])
# pivots (coin units): tiger breath origin 50% 68.75%; sparkle centres; perspective 150px on a 38px box
data = rig.data_section([('persp', [150.0 / 38.0 * 256.0]), ('pivot.t', [128.0, 176.0]), ('pivot.g', [128.0, 128.0])] +
                        [('pivot.y%d' % i, [x * 2.56 + 6.0, y * 2.56 + 6.0]) for i, (x, y) in enumerate(sp)] +
                        [('tilt', [8.0, 500.0, .2, .7, .3, 1.0])])
vb, R, secs, st = rig.compile_rig(svg, q=10)
secs.append((5, bytes(tl))); secs.append((9, data))
out = rig.write(vb, 10, secs)
open(os.path.join(outd, 'web/coin.jrb'), 'wb').write(out)
import gzip
print(json.dumps({'coin.jrb': len(out), 'gz': len(gzip.compress(out, 9)), 'svg': len(svg), 'svg_gz': len(gzip.compress(svg.encode(), 9)),
                  'paths': len(R.paths), 'paints': len(R.paints), 'items': st['items'], 'tracks': len(tracks), 'eases': len(eases),
                  'sections': {t: len(p) for t, p in secs}}))
