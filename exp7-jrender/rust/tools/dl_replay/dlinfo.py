"""Summarize JRDL draw lists in a trace: groups, nodes, items, ids, and the patch op mix per scene."""
import base64, json, struct, sys
from collections import Counter

def words(b):
    return list(struct.unpack('<%dI' % (len(b) // 4), b))

def walk(w, i, end, depth, st):
    while i < end:
        h = w[i]; op, n = h >> 24, h & 0xFFFFFF; p = w[i + 1:i + 1 + n]; i += 1 + n
        if op == 1: st['nodes'] += 1; st['depth'][depth] += 1
        elif op == 0x10: st['groups'] += 1; st['gflags'][p[1]] += 1; depth += 1; st['grects'].append([round(struct.unpack('<f', struct.pack('<I', x))[0]) for x in p[2:8]])
        elif op == 0x11: depth -= 1
        elif 2 <= op <= 9: st['items'][op] += 1
        elif op == 0x2F: pass
        else: st['patchops'][hex(op)] += 1
    return i

def main(path):
    ops = json.load(open(path)); handles = {}
    for o in ops:
        if o[0] in ('load', 'patch'):
            b = base64.b64decode(o[3]); w = words(b)
            st = handles.setdefault((o[0], o[2]), {'n': 0, 'nodes': 0, 'groups': 0, 'items': Counter(), 'gflags': Counter(), 'depth': Counter(), 'patchops': Counter(), 'grects': [], 'bytes': 0})
            st['n'] += 1; st['bytes'] += len(b); walk(w, 2, len(w), 0, st)
    for k, st in sorted(handles.items(), key=lambda x: (x[0][1], x[0][0])):
        print(k, 'n', st['n'], 'bytes', st['bytes'], 'nodes', st['nodes'], 'groups', st['groups'], 'items', dict(st['items']), 'gflags', dict(st['gflags']), 'patchops', dict(st['patchops']), 'grects', st['grects'][:3])

main(sys.argv[1])
