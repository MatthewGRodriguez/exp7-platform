#!/usr/bin/env python3
"""Fish: turn the stage-7 <swim-fish> assets (fish SVG with band sets + turn keys, anim.json, clips.json) into
samples/fish_rig.svg (one top-level layer per animatable group, in default paint order) and web/fish.jrb with a DATA
section carrying every clip table the Wasm state machine needs. Read-only on the source. usage: prep_fish.py ASSETS.json OUT_DIR"""
import sys, os, re, json, copy, gzip
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'compiler'))
import rig

A = json.load(open(sys.argv[1])); outd = sys.argv[2]
NS = '{http://www.w3.org/2000/svg}'; ET.register_namespace('', NS[1:-1])
root = ET.fromstring(A['svg']); anim = A['anim']; clips = A['clips']
ids = {e.get('id'): e for e in root.iter() if e.get('id')}
fish = ids['fish']; parts = [g for g in fish if g.get('id')]
BEND = set(clips['bend']['parts'])
layers = []   # (name, flags, [elements])
def L(name, els, flags=0): layers.append((name, flags, els))

layers_shadow = [copy.deepcopy(e) for e in ids['drop_shadow']]
L('shadow', layers_shadow)
for p in parts:
    pn = p.get('id'); fl = 1 if pn in BEND else 0
    for c in p:
        cid = c.get('id')
        if cid == 'body_art':
            ch = list(c); f0 = copy.deepcopy(ch[0]); s0 = copy.deepcopy(ch[0]); f0.set('stroke', 'none'); s0.set('fill', 'none')
            L(pn + '/body_art', [f0], fl); L(pn + '/body_art_s1', [s0], fl); L(pn + '/body_art_b', ch[1:3], fl); L(pn + '/body_art_c4', ch[3:], fl)
        elif cid == 'eye_art':
            ch = list(c); L(pn + '/eye_art', ch[:1], fl); L(pn + '/look', ch[1:], fl)
        else:
            g = copy.deepcopy(c)
            if cid == 'brow_art': g.attrib.pop('opacity', None)   # brow opacity is animated as the layer alpha
            L(pn + '/' + cid, [g], fl)
for n in clips['turn']['paired']:
    art = ids[n + '_art']
    if n == 'eye':
        ch = list(art); L(n + '_far/eye_art', [copy.deepcopy(ch[0])]); L(n + '_far/look', [copy.deepcopy(x) for x in ch[1:]])
    else: L(n + '_far/' + n + '_art', [copy.deepcopy(art)])
for e in ids['turn_keys']:
    i = e.get('id')
    if i.startswith('turn_hull_k'):   # the runtime element <swim-fish> builds for the hull: body gradient, 5 px round-joined outline
        h = copy.deepcopy(e); h.attrib.update({'fill': 'url(#gBody)', 'stroke': '#22304A', 'stroke-width': '5', 'stroke-linejoin': 'round'}); L('hull_k' + i[-2:], [h])
    elif i.startswith('turn_bands_k'): L('bands_k' + i[-2:], [copy.deepcopy(e)])

defs = ids.get(None) or root.find(NS + 'defs')
svg = ET.Element(NS + 'svg', {'viewBox': root.get('viewBox')}); svg.append(root.find(NS + 'defs'))
for name, flags, els in layers:
    g = ET.SubElement(svg, NS + 'g', {'id': name, 'data-flags': str(flags)})
    for e in els: g.append(copy.deepcopy(e))
txt = ET.tostring(svg, encoding='unicode')
os.makedirs(os.path.join(outd, 'samples'), exist_ok=True); open(os.path.join(outd, 'samples/fish_rig.svg'), 'w').write(txt)

# ---- DATA: clip tables (values only; the Wasm side owns the behaviour)
D = []
num = lambda e, a: float(e.get(a, 0))
for p in parts:
    pv = (clips['chase']['layers'].get(p.get('id')) or anim['layers'].get(p.get('id')) or {}).get('pivot')
    if pv: D.append(('pivot.' + p.get('id'), [float(v) for v in pv]))
D.append(('pivot.fish', [float(v) for v in anim['layers']['fish']['pivot']]))
D.append(('pivot.shadow', [float(v) for v in anim['layers']['drop_shadow']['pivot']]))
ROT = ['tail', 'dorsal_fin', 'anal_fin', 'pelvic_fin', 'pectoral_fin']
D.append(('swim.n', [float(anim['frames'])]))
for n in ROT: D.append(('swim.' + n, [k[1] for k in anim['layers'][n]['rotate']['keys']]))
D.append(('swim.fish', [v for k in anim['layers']['fish']['keys'] for v in k[1:4]]))
mk = anim['layers']['eye']['scaleY']['moho_keys']; D.append(('blink', [float(v) for k in mk for v in k] + [float(anim.get('fps', 24))]))
for cn in ('chase', 'arrive'):
    c = clips[cn]; D.append((cn + '.n', [float(c['frames'])]))
    for n in ROT: D.append((cn + '.' + n, [k[1] for k in c['layers'][n]['rotate']['keys']]))
    D.append((cn + '.fish', [v for k in c['layers']['fish']['keys'] for v in k[1:4]]))
    D.append((cn + '.eye_sy', [k[1] for k in c['layers']['eye']['scaleY']['keys']]))
    D.append((cn + '.brow', [k[1] for k in c['layers']['brow']['opacity']['keys']]))
    D.append((cn + '.bend', [v for k in c['bend']['keys'] for v in k[1:3]]))
B = clips['bend']; D.append(('bend', [B['head'], B['tail'], B['lambda'], B['pow']])); D.append(('bend.attached', ','.join(B['attached'])))
D.append(('fps', [float(clips.get('fps', 24))]))
T = clips['turn']; D.append(('turn.n', [float(T['frames'])]))
for k in T['keys']:
    kk = '%02d' % k['k']
    D.append(('turn.k%s.order' % kk, ','.join(k['order'])))
    names = list(k['m'].keys()); D.append(('turn.k%s.mn' % kk, ','.join(names)))
    D.append(('turn.k%s.m' % kk, [float(v) for n in names for v in k['m'][n]]))
D.append(('paired', ','.join(T['paired'])))
w, pu = ids['eye_white'], ids['eye_pupil']
inner = num(w, 'r') - num(w, 'stroke-width') / 2 - 1.5; mo = inner - num(pu, 'r')
for gid in ('eye_glint', 'eye_glint_small'):
    e = ids[gid]; mo = min(mo, inner - (((num(e, 'cx') - num(pu, 'cx')) ** 2 + (num(e, 'cy') - num(pu, 'cy')) ** 2) ** .5 + num(e, 'r')))
D.append(('eye', [num(w, 'cx'), num(w, 'cy'), num(pu, 'cx'), num(pu, 'cy'), max(0, mo)]))

vb, R, secs, st = rig.compile_rig(txt, q=10)
secs.append((9, rig.data_section(D)))
out = rig.write(vb, 10, secs); open(os.path.join(outd, 'web/fish.jrb'), 'wb').write(out)
src = json.dumps(A).encode()
print(json.dumps({'fish.jrb': len(out), 'gz': len(gzip.compress(out, 9)), 'layers': len(layers), 'paths': len(R.paths), 'paints': len(R.paints), 'items': st['items'],
                  'sections': {t: len(p) for t, p in secs}, 'src_assets_json': len(src), 'src_gz': len(gzip.compress(src, 9))}))
