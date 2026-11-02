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
BOOT = r"""const s0 = performance.now(); navigator.gpu && navigator.gpu.requestAdapter().catch(() => 0); // warm the GPU process while we decode
let sb = d91('s', %(ns)d), pk = d91('p', %(np)d), C = []; const dv = new DataView(pk.buffer), N = pk[0], O = [1 + 4 * N], G = %(G)s;
const TS = window.__jrs || (/[?&]t(=|&|$)/.test(location.search) ? (window.__jrs = {}) : null); TS && (TS.text = performance.now());
document.getElementById('s').remove(); document.getElementById('p').remove(); // drop the ~250 KB of source text
for (let i = 0; i < N; i++) O.push(O[i] + dv.getUint32(1 + 4 * i, true));
for (let i = 0; i < N; i++) C.push(pk.slice(O[i], O[i + 1]));
pk = null;
const UP = (z, c) => { z.reset(); const p = z.buf(c.length); new Uint8Array(z.memory.buffer, p, c.length).set(c); const r = z.unpack(p, c.length); return new Uint8Array(z.memory.buffer, r, z.len()).slice(); };
const WS = 'const UP = ' + UP + '; let z; onmessage = async (e) => { const d = e.data; if (d.s) { z = WebAssembly.instantiate(d.s).then((r) => r.instance.exports); return; } const x = await z, t = performance.now(), o = UP(x, d.c); postMessage({ i: d.i, o, ms: performance.now() - t }, [o.buffer]); };';
let R = new Array(N); const MS = new Array(N), ord = [...Array(N).keys()].sort((a, b) => C[b].length - C[a].length);
const st = async () => { const z = (await WebAssembly.instantiate(sb)).instance.exports; for (const i of ord) if (!R[i]) { const t = performance.now(); R[i] = UP(z, C[i]); MS[i] = performance.now() - t; } };
const mt = () => new Promise((res, rej) => {
  const n = Math.min(N, 6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)); // 6 workers max: each decoder holds ~9.3 MB (7 MB of model tables) until it is terminated if (n < 2) return rej(Error('1 core'));
  const u = URL.createObjectURL(new Blob([WS], { type: 'text/javascript' })), ws = []; let q = 0, left = N, dn = 0;
  const end = () => { dn = 1; ws.forEach((w) => w.terminate()); URL.revokeObjectURL(u); };
  const fail = (e) => { if (!dn) { end(); rej(e); } };
  const next = (w) => { if (q < N) { const i = ord[q++], c = C[i].slice(); w.postMessage({ i, c }, [c.buffer]); } };
  for (let k = 0; k < n; k++) { const w = new Worker(u); ws.push(w); w.onerror = (e) => fail(Error('worker ' + (e.message || 'error')));
    w.onmessage = (e) => { if (dn) return; const d = e.data; R[d.i] = d.o; MS[d.i] = d.ms; if (!--left) { end(); res('workers x' + n); } else next(w); };
    w.postMessage({ s: sb }); next(w); }
  TS && (TS.spawn = performance.now());
  setTimeout(() => { if (left === N) fail(Error('no worker reply in 8 s')); }, 8000); });
const est = sb.length + O[N] * 2 + C.reduce((a, c) => a + c.length, 0); // text-decoded inputs + chunk copies; outputs and per-worker tables added below
const t1 = performance.now(); let mode; try { mode = await mt(); } catch (e) { mode = 'single thread (' + (e.message || e) + ')'; await st(); }
TS && (TS.decode = performance.now());
const D = []; let k = 0; for (const g of G) { const ps = R.slice(k, k += g), o = new Uint8Array(ps.reduce((a, b) => a + b.length, 0)); let j = 0; for (const p of ps) { o.set(p, j); j += p.length; } D.push(o); }
const out = D.map((o) => o.length), nw = /x(\d)/.test(mode) ? +mode.match(/x(\d)/)[1] : 1, peak = est + 2 * out.reduce((a, b) => a + b, 0) + nw * 149 * 65536, sz = C.map((c) => c.length); if (typeof JRT === 'undefined') { R = C = sb = null; } // keep the packed copy only for the test page's single-thread comparison
window.__jrd = { mode, out, peak, d91: t1 - s0, wall: performance.now() - t1, ms: MS, sz, G, single: async () => { const z = (await WebAssembly.instantiate(sb)).instance.exports, t = performance.now(); let ok = true; for (let i = 0; i < N; i++) { const o = UP(z, C[i]); ok = ok && o.length === R[i].length && o.every((v, j) => v === R[i][j]); } return [performance.now() - t, ok]; } };
const un = (i) => { const o = D[i - 1]; D[i - 1] = null; return o; }; // hand over, keep no reference
"""
def build(html_src, glue, stage0, groups, wP, UW, test=None):
    """groups = per payload (wasm rest, 6 code streams, scene) a list of independently JRP-packed chunks; the page decodes
    every chunk in parallel blob Workers (single-thread fallback) and concatenates. Glue stays plain JS (no eval)."""
    import re, struct
    streams = [c for g in groups for c in g]
    assert len(streams) < 256
    blob = struct.pack('<B', len(streams)) + b''.join(struct.pack('<I', len(x)) for x in streams) + b''.join(streams)
    S, P = e91(stage0), e91(blob)
    assert d91(S) == stage0 and d91(P) == blob
    boot = D91 + BOOT % {'ns': len(stage0), 'np': len(blob), 'G': '[' + ', '.join(str(len(g)) for g in groups) + ']'}
    m = re.search(r'<script type="module">\n(.*?)</script>', html_src, re.S)
    body = "<script>\n(async () => {\nconst un = await (async () => {\n" + boot + "return un; })();\nif (!navigator.gpu) throw Error('WebGPU is not available here (secure context: ' + isSecureContext + '). Decoded ' + [1, 2, 3, 4, 5, 6, 7, 8].map((i) => un(i).length).join('+') + ' bytes OK.');\n" + glue + "})().catch((e) => { document.body.insertAdjacentText('beforeend', 'JRender: ' + e); });\n</script>"
    if test:  # device test page: harness first, decode stats, feature probes, 3.5 s of the real scene, then the report
        body = body.replace("return un; })();", "return un; })().then(async (u) => { if (!(await JRT.pre(u, window.__jrd))) throw Error('skipped: WebGPU unavailable'); return u; });")
        body = body.replace("})().catch((e) => { document.body.insertAdjacentText('beforeend', 'JRender: ' + e); });", "setTimeout(() => JRT.done(), 3500);\n})().catch((e) => JRT.done(e));")
        body = "<script>\n" + test + "\n</script>\n" + body
    h = html_src[:m.start()] + body + html_src[m.end():]
    h = h.replace('<canvas id="c"></canvas>', '<canvas id="c"></canvas>\n<script type="text/plain" id="s">\n%s\n</script>\n<script type="text/plain" id="p">\n%s\n</script>' % (wrap(S), wrap(P)))
    bad = [c for c in h if not (32 <= ord(c) <= 126 or c == '\n')]
    assert not bad, 'non-printable/non-ASCII chars: %r' % sorted(set(bad))[:8]
    for w in ('eval(', 'Function(', 'document.write', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'type="module"', '.constructor('):
        assert test or w not in h, 'restricted pattern in iOS variant: ' + w
    return h.encode('ascii')
def mem_max(wasm, pages):
    """set an explicit maximum on the (single, defined) memory: lossless, behavior identical below the cap"""
    def leb(b, i):
        r = s = 0
        while True:
            x = b[i]; i += 1; r |= (x & 127) << s; s += 7
            if x < 128: return r, i
    def enc(v):
        o = bytearray()
        while True:
            x = v & 127; v >>= 7
            if v: o.append(x | 128)
            else: o.append(x); return bytes(o)
    i = 8
    while i < len(wasm):
        sid = wasm[i]; n, j = leb(wasm, i + 1)
        if sid == 5:
            cnt, k = leb(wasm, j); assert cnt == 1 and wasm[k] == 0, 'memory already has a max or is shared'
            mn, e = leb(wasm, k + 1); assert mn <= pages
            body = enc(1) + b'\x01' + enc(mn) + enc(pages)
            return wasm[:i] + bytes([5]) + enc(len(body)) + body + wasm[j + n:]
        i = j + n
    raise ValueError('no memory section')
