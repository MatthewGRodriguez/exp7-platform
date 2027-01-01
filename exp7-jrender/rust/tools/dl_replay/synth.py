"""Synthetic Board-like JRender trace with N category rows in one vertical scroll group, written in the replay format.

Each row is a card node (rounded rect, border, name text, amount text, a small bar, hit rect), 66 px apart.
Gesture: hover moves + 30 wheel steps of 45 px down and 30 back up, at several depths of the list; every 3rd step a
category-name field (group + node) is appended near the viewport and an old one removed (what lazy fields do); every
step a few visible cards get a parallax transform (what slabs did before 1.8.36). usage: synth.py N out.bin [--noslab]
"""
import struct, sys, random

F = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]
def op(code, payload): return [code << 24 | len(payload)] + payload
def text(x, y, size, col, font, maxw, s): cps = [ord(c) for c in s]; return op(5, [F(x), F(y), F(size), col, font, F(maxw), 0, 1, len(cps)] + cps)
GID = 7
ROW = 66.0
NAMES = ['Groceries', 'Rent', 'Utilities', 'Transport', 'Dining out', 'Insurance', 'Phone', 'Internet', 'Gym', 'Streaming',
         'Clothing', 'Gifts', 'Travel', 'Pets', 'Childcare', 'Medical', 'Savings', 'Coffee', 'Books', 'Hobbies']

def row(i):
    y = 12 + i * ROW; nid = 1000 + i; name = '%s %d' % (NAMES[i % len(NAMES)], i)
    w = op(1, [nid, 1])
    w += op(3, [F(16), F(y), F(860), F(56), F(10), 0xF8F6F2FF])
    w += op(6, [F(16), F(y), F(860), F(56), F(10), F(1), 0xD9D4CCFF])
    w += text(32, y + 24, 15, 0x1F2430FF, 1, 420, name)
    w += text(32, y + 44, 12, 0x6B6F7AFF, 0, 420, 'best: alt %d  -  %d alternatives' % (i % 7, 2 + i % 5))
    w += text(700, y + 34, 15, 0x1F2430FF, 0, 160, '$%d.%02d' % (100 + (i * 37) % 900, i % 100))
    w += op(2, [F(470), F(y + 26), F(max(8.0, (i * 13) % 200)), F(6), 0x5B8DEFFF])
    w += op(7, [F(16), F(y), F(860), F(56)])
    return w

def dl(n):
    w = [0x4C44524A, 1]  # 'JRDL', v1
    w += op(1, [10, 0]) + op(2, [F(0), F(0), F(900), F(620), 0xFFFFFFFF])
    w += op(0x10, [GID, 2, F(0), F(0), F(900), F(620), F(900), F(24 + n * ROW)])
    for i in range(n): w += row(i)
    w += op(0x11, [])
    return struct.pack('<%dI' % len(w), *w)

def patch(ops_): w = [0x5044524A, 1]; [w.extend(o) for o in ops_]; return struct.pack('<%dI' % len(w), *w)

def rec(code, h, nums=(), by=b''):
    return struct.pack('<BII', code, h, len(nums)) + b''.join(struct.pack('<d', float(v)) for v in nums) + struct.pack('<I', len(by)) + by

def main():
    n = int(sys.argv[1]); out = sys.argv[2]; slab = '--noslab' not in sys.argv; rnd = random.Random(7)
    t = bytearray(); t += rec(1, 1, (900, 620, 2)); t += rec(2, 1, (), dl(n)); t += rec(13, 0, (), b'gesture')
    fields = []; fid = 5_000_000
    for depth in (0.0, 0.5, 0.97):
        y0 = depth * n * ROW; t += rec(7, 1, (GID, 0, y0)); t += rec(13, 0, (), ('depth %.2f' % depth).encode())
        for s in range(60):
            dy = 45 if s < 30 else -45
            t += rec(5, 1, (0, 100 + rnd.random() * 700, 100 + rnd.random() * 400, 0, 1, 0))
            t += rec(8, 1, (300, 200))
            t += rec(6, 1, (450, 300, 0, dy))
            cur = y0 + (s + 1 if s < 30 else 60 - s - 1) * 45; first = int(cur // ROW)
            ops_ = []
            if slab:
                for k in range(first, min(n, first + 12)): ops_.append(op(0x24, [1000 + k, F(1), 0, 0, F(1), F(0.5 * (s % 3)), F(0.25 * (s % 2))]))
            if s % 3 == 0 and first < n:
                k = min(n - 1, first + 8); g = fid; fid += 2; y = 12 + k * ROW + 12
                ops_.append(op(0x22, [GID]) + op(0x10, [g, 0, F(30), F(y), F(448), F(16), F(448), F(16)]) + op(1, [g + 1, 1]) + op(2, [F(0), F(0), F(448), F(16), 0xFFFFFFFF]) + text(2, 12, 15, 0x1F2430FF, 1, 440, 'Category %d' % k) + op(0x11, []) + op(0x2F, []))
                fields.append(g)
                if len(fields) > 6: ops_.append(op(0x20, [fields.pop(0)]))
            if ops_: t += rec(3, 1, (), patch(ops_))
    open(out, 'wb').write(t); print(out, n, 'rows', len(t), 'bytes')

main()
