"""iOS Shortcuts variant of the dist: pure printable ASCII + LF only (no NUL/CR/tab/control/non-ASCII), classic script
(no type=module, no eval/Function/document.write, no workers/blob/storage/fetch), so the file survives Base64 Encode/Decode,
any base64 wrapping, CRLF conversion, and loading as data:text/html;base64,... (opaque origin).
Binary payloads (stage0 + JRP streams) are basE91-coded with a 91-char alphabet that excludes '<', '\\' and '&';
the decoder skips every char outside the alphabet, so inserted line breaks/CRs are harmless. Lines are wrapped at 128."""
A = ''.join(chr(c) for c in range(33, 127) if chr(c) not in '<\\&')
assert len(A) == 91
def e91(b):
    out, q, n = [], 0, 0
    for x in b:
        q |= x << n; n += 8
        if n > 13:
            v = q & 8191
            if v > 88: q >>= 13; n -= 13
            else: v = q & 16383; q >>= 14; n -= 14
            out += [A[v % 91], A[v // 91]]
    if n: out.append(A[q % 91]); (n > 7 or q > 90) and out.append(A[q // 91])
    return ''.join(out)
def d91(s):  # reference decoder (mirrors the JS)
    T = {c: i for i, c in enumerate(A)}; o = bytearray(); v = -1; b = n = 0
    for ch in s:
        if ch not in T: continue
        c = T[ch]
        if v < 0: v = c
        else:
            v += c * 91; b |= v << n; n += 13 if (v & 8191) > 88 else 14
            while True:
                o.append(b & 255); b >>= 8; n -= 8
                if n <= 7: break
            v = -1
    if v >= 0: o.append((b | v << n) & 255)
    return bytes(o)
def wrap(s, w=128): return '\n'.join(s[i:i + w] for i in range(0, len(s), w))
D91 = ("const A = '%s', T = new Int8Array(128).fill(-1); for (let i = 0; i < 91; i++) T[A.charCodeAt(i)] = i;\n"
       "const d91 = (id, n) => { const s = document.getElementById(id).text, o = new Uint8Array(n); let v = -1, b = 0, k = 0, j = 0;\n"
       "  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i), t = c < 128 ? T[c] : -1; if (t < 0) continue;\n"
       "    if (v < 0) { v = t; continue; } v += t * 91; b |= v << k; k += (v & 8191) > 88 ? 13 : 14; do { o[j++] = b & 255; b >>= 8; k -= 8; } while (k > 7); v = -1; }\n"
       "  if (v >= 0 && j < n) o[j] = (b | v << k) & 255; return o; };\n") % A.replace("'", "\\'")
def build(html_src, glue, stage0, streams, wP, UW, test=None):
    """streams = JRP payloads [wasm rest, 6 code streams, scene]; glue stays plain JS (no eval of decoded code)."""
    import re, struct
    for b in [stage0] + streams: pass
    blob = struct.pack('<B', len(streams)) + b''.join(struct.pack('<I', len(x)) for x in streams) + b''.join(streams)
    S, P = e91(stage0), e91(blob)
    assert d91(S) == stage0 and d91(P) == blob
    boot = D91 + ("const z = (await WebAssembly.instantiate(d91('s', %d))).instance.exports, pk = d91('p', %d), dv = new DataView(pk.buffer), N = pk[0], O = [1 + 4 * N];\n"
        "for (let i = 0; i < N; i++) O.push(O[i] + dv.getUint32(1 + 4 * i, true));\n"
        "const un = (i) => { i--; const n = O[i + 1] - O[i]; z.reset(); const p = z.buf(n); new Uint8Array(z.memory.buffer, p, n).set(pk.subarray(O[i], O[i + 1])); const r = z.unpack(p, n); return new Uint8Array(z.memory.buffer, r, z.len()).slice(); };\n") % (len(stage0), len(blob))
    m = re.search(r'<script type="module">\n(.*?)</script>', html_src, re.S)
    body = "<script>\n(async () => {\nconst un = await (async () => {\n" + boot + "return un; })();\nif (!navigator.gpu) throw Error('WebGPU is not available here (secure context: ' + isSecureContext + '). Decoded ' + [1, 2, 3, 4, 5, 6, 7, 8].map((i) => un(i).length).join('+') + ' bytes OK.');\n" + glue + "})().catch((e) => { document.body.insertAdjacentText('beforeend', 'JRender: ' + e); });\n</script>"
    if test:  # device test page: harness first, timed stage0, feature probes, 3.5 s of the real scene, then the report
        body = body.replace("const z = (await", "const s0 = performance.now(), z = (await").replace("for (let i = 0; i < N; i++) O.push", "const s0ms = (performance.now() - s0).toFixed(1);\nfor (let i = 0; i < N; i++) O.push")
        body = body.replace("return un; })();", "return [un, s0ms]; })().then(async ([u, t]) => { if (!(await JRT.pre(u, t))) throw Error('skipped: WebGPU unavailable'); return u; });")
        body = body.replace("})().catch((e) => { document.body.insertAdjacentText('beforeend', 'JRender: ' + e); });", "setTimeout(() => JRT.done(), 3500);\n})().catch((e) => JRT.done(e));")
        body = "<script>\n" + test + "\n</script>\n" + body
    h = html_src[:m.start()] + body + html_src[m.end():]
    h = h.replace('<canvas id="c"></canvas>', '<canvas id="c"></canvas>\n<script type="text/plain" id="s">\n%s\n</script>\n<script type="text/plain" id="p">\n%s\n</script>' % (wrap(S), wrap(P)))
    bad = [c for c in h if not (32 <= ord(c) <= 126 or c == '\n')]
    assert not bad, 'non-printable/non-ASCII chars: %r' % sorted(set(bad))[:8]
    for w in ('eval(', 'Function(', 'document.write', 'Worker', 'createObjectURL', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'type="module"', '.constructor('):
        assert test or w not in h, 'restricted pattern in iOS variant: ' + w
    return h.encode('ascii')
