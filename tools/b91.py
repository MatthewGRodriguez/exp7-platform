"""basE91 encode/decode matching JRender.embedded / tools/exp7/embed.py."""

# Alphabet is exactly the one in the live jrender.js host and embed.py.
ALPHABET = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    "!#$%&()*+,./:;<=>?@[]^_`{|}~\""
)
_DECODE = [-1] * 256
for _i, _ch in enumerate(ALPHABET):
    _DECODE[ord(_ch)] = _i


def encode(data: bytes) -> str:
    out = []
    b = 0
    n = 0
    for byte in data:
        b |= byte << n
        n += 8
        if n > 13:
            v = b & 8191
            if v > 88:
                b >>= 13
                n -= 13
            else:
                v = b & 16383
                b >>= 14
                n -= 14
            out.append(ALPHABET[v % 91])
            out.append(ALPHABET[v // 91])
    if n:
        out.append(ALPHABET[b % 91])
    if n > 7 or b > 90:
        out.append(ALPHABET[b // 91])
    return "".join(out)


def decode(text: str) -> bytes:
    o = bytearray()
    v = -1
    b = 0
    k = 0
    for ch in text:
        oc = ord(ch)
        c = _DECODE[oc] if oc < 256 else -1
        if c < 0:
            continue
        if v < 0:
            v = c
            continue
        v = v + c * 91
        b |= v << k
        k += 13 if (v & 8191) > 88 else 14
        while k > 7:
            o.append(b & 255)
            b >>= 8
            k -= 8
        v = -1
    if v >= 0:
        o.append((b | v << k) & 255)
    return bytes(o)


def wrap120(compact: str) -> str:
    """Font payload format in the live lean HTML: newline, 120-col wrap, newline."""
    lines = [compact[i : i + 120] for i in range(0, len(compact), 120)]
    return "\n" + "\n".join(lines) + "\n"
