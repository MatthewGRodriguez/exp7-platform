"""Compare two replay digests on what is drawn and seen: draw stream (canon), group table, uniforms, events, return values
and hit results. Slot layout, raw buffers, dirty lists, flags and upload sizes may differ. usage: cmpdraw.py a.txt b.txt [fields]"""
import sys

def parse(path):
    out = []
    for line in open(path):
        p = line.split()
        if p[0] == 'mark': out.append(('mark', line.strip())); continue
        d = {kv.split('=', 1)[0]: kv.split('=', 1)[1] for kv in p[2:] if '=' in kv}
        if p[1] == 'hit': d = {'hit': p[2]}
        out.append((p[0] + ' ' + p[1], d))
    return out

a, b = parse(sys.argv[1]), parse(sys.argv[2])
fields = sys.argv[3].split(',') if len(sys.argv) > 3 else ['canon', 'g', 'u', 'ev', 'ret', 'hit']
assert len(a) == len(b), (len(a), len(b))
bad = 0
for (ka, da), (kb, db) in zip(a, b):
    assert ka == kb, (ka, kb)
    if ka == 'mark': continue
    diff = [f for f in fields if da.get(f) != db.get(f)]
    if diff:
        bad += 1
        if bad <= 5: print('DIFF', ka, {f: (da.get(f), db.get(f)) for f in diff})
print('ops', len(a), 'differing', bad)
