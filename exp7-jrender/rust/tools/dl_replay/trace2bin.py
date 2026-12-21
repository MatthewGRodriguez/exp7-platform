"""Convert a browser JRender trace (JSON list of [op, core, handle, ...]) to the replay harness's binary format.

Record: u8 op, u32 handle, u32 nnum, nnum x f64, u32 nbytes, bytes.
op: 1 create, 2 load, 3 patch, 4 resize, 5 pointer, 6 wheel, 7 scroll, 8 hit, 9 compact, 10 free, 11 thr, 12 key, 13 mark
"""
import base64, json, struct, sys

OPS = {'create': 1, 'load': 2, 'patch': 3, 'resize': 4, 'pointer': 5, 'wheel': 6, 'scroll': 7, 'hit': 8, 'compact': 9,
       'free': 10, 'dragThreshold': 11, 'key': 12, 'mark': 13}


def main(src, dst):
    ops = json.load(open(src))
    out = bytearray()
    for o in ops:
        k = o[0]
        if k == 'fontcall':
            continue
        code = OPS[k]
        if k == 'create':  # [create, core, h, w, hh, dpr]
            h, nums, by = o[2], o[3:6], b''
        elif k in ('load', 'patch'):
            h, nums, by = o[2], [], base64.b64decode(o[3])
        elif k == 'mark':
            h, nums, by = 0, [], o[3].encode()
        else:
            h, nums, by = o[2], [float(v) for v in o[3:]], b''
        out += struct.pack('<BII', code, h, len(nums)) + b''.join(struct.pack('<d', float(v)) for v in nums)
        out += struct.pack('<I', len(by)) + by
    open(dst, 'wb').write(out)
    print(dst, len(ops), 'ops', len(out), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
