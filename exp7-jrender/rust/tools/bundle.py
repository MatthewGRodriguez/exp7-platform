#!/usr/bin/env python3
"""Pack JRB files into one JRBX bundle: "JRBX" + (role u8, len u32 LE, bytes)*; roles 0 room, 1 coin, 2 fish.
usage: bundle.py OUT room.jrb [coin.jrb] [fish.jrb]   (- leaves a role out; web/scene.jrbx is room.jrb - fish.jrb)"""
import sys, struct
out = bytearray(b'JRBX')
for role, f in enumerate(sys.argv[2:]):
    if f == '-': continue
    b = open(f, 'rb').read(); out += struct.pack('<BI', role, len(b)) + b
open(sys.argv[1], 'wb').write(out); print(sys.argv[1], len(out))
