#!/usr/bin/env python3
"""Lossless JRB v1 -> v2: all strings go into one STRTAB (tag 10, first section), referenced by varint index;
DATA strings with ',' become type 2 (index list, joined back by ','). usage: jrb_v2.py IN OUT"""
import sys, struct
from collections import Counter
def uv(b, i):
    v = s = 0
    while True:
        c = b[i]; i += 1; v |= (c & 127) << s; s += 7
        if c < 128: return v, i
def wv(v):
    o = bytearray()
    while True:
        c = v & 127; v >>= 7
        if v: o.append(c | 128)
        else: o.append(c); return bytes(o)
def rs(b, i):
    n, i = uv(b, i); return b[i:i+n], i + n
def conv(src):
    assert src[:4] == b'JRB\0' and src[4] == 1
    secs = []; k = 16
    while k < len(src):
        t = src[k]; L, k = uv(src, k + 1); secs.append((t, src[k:k+L])); k += L
    # pass 1: tokenise each section into ('s', bytes) / ('l', [bytes]) / raw bytes
    toks = []
    for t, s in secs:
        o = []; i = 0
        def raw(j):
            nonlocal i; o.append(s[i:j]); i = j
        if t == 8:
            n, j = uv(s, 0); raw(j)
            for _ in range(n):
                nm, j = rs(s, i); o.append(('s', nm)); i = j
                j = i + 1; ni, j = uv(s, j)
                for _ in range(ni):
                    kind = s[j]; j += 1; _, j = uv(s, j); _, j = uv(s, j)
                    if kind == 2: j += 6
                raw(j)
        elif t == 5:
            j = 4; ne, j = uv(s, j); j += 16 * ne; nt, j = uv(s, j); raw(j)
            for _ in range(nt):
                nm, j = rs(s, i); o.append(('s', nm)); i = j
                j = i + 1; nk, j = uv(s, j); j += 9 * nk; raw(j)
        elif t == 9:
            n, j = uv(s, 0); raw(j)
            for _ in range(n):
                nm, j = rs(s, i); o.append(('s', nm)); i = j
                ty = s[i]
                if ty == 1:
                    v, j = rs(s, i + 1)
                    if b',' in v: o.append(b'\x02'); o.append(('l', v.split(b',')))
                    else: o.append(b'\x01'); o.append(('s', v))
                    i = j
                else:
                    c, j = uv(s, i + 1); raw(j + 4 * c)
        else:
            o.append(s); i = len(s)
        assert i == len(s), t
        toks.append((t, o))
    cnt = Counter()
    for _, o in toks:
        for x in o:
            if isinstance(x, tuple): cnt.update([x[1]] if x[0] == 's' else x[1])
    tab = sorted(cnt, key=lambda w: (-cnt[w], w)); ix = {w: n for n, w in enumerate(tab)}
    out = bytearray(src[:16]); out[4] = 2
    st = wv(len(tab)) + b''.join(wv(len(w)) + w for w in tab)
    out += bytes([10]) + wv(len(st)) + st
    for t, o in toks:
        body = bytearray()
        for x in o:
            if isinstance(x, tuple):
                body += wv(ix[x[1]]) if x[0] == 's' else wv(len(x[1])) + b''.join(wv(ix[w]) for w in x[1])
            else: body += x
        out += bytes([t]) + wv(len(body)) + body
    return bytes(out)
if __name__ == '__main__':
    a = open(sys.argv[1], 'rb').read(); b = conv(a); open(sys.argv[2], 'wb').write(b)
    print(sys.argv[1], len(a), '->', len(b))
