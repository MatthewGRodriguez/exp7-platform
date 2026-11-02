#!/usr/bin/env python3
"""Build dist/jrender.html: ONE self-contained file, no external files at runtime.
The wasm and the scene are packed with JRP (pack/: lossless bitwise context mixing, integer-only, roundtrip-checked at build),
decoded in the page by a 3.7 KB stage0 wasm; both are inlined as 7-bit text (b7: 7 bits per ASCII char; the three chars
an HTML script element can't carry raw - NUL, CR, '<' - ride in one 2-byte char with the next 7 bits).
usage: python3 tools/build_dist.py [scene.jrbx|scene.jrb]   (Python 3.9+, plus cargo to build pack/ once)"""
import gzip, json, os, re, struct, subprocess, sys, tempfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PK = os.path.join(R, 'pack')
FL = ['--enable-bulk-memory', '--enable-nontrapping-float-to-int', '--enable-sign-ext', '--enable-mutable-globals', '--strip-debug', '--strip-producers']
def sh(*a, **k): return subprocess.run(a, check=True, capture_output=True, **k)
sh('cargo', 'build', '--release', '-q', cwd=PK)
sh('cargo', 'build', '--release', '-q', '--lib', '--target', 'wasm32-unknown-unknown', cwd=PK)
wopt = os.environ.get('WASM_OPT', 'wasm-opt')
s0p = os.path.join(PK, 'target', 'stage0.wasm')
sh(wopt, '-Oz', '--converge', *FL, os.path.join(PK, 'target', 'wasm32-unknown-unknown', 'release', 'jrpack.wasm'), '-o', s0p)
stage0 = open(s0p, 'rb').read()
def jrp(b):
    with tempfile.TemporaryDirectory() as d:
        i, o = os.path.join(d, 'i'), os.path.join(d, 'o'); open(i, 'wb').write(b)
        sh(os.path.join(PK, 'target', 'release', 'jrpack'), 'c', i, o)  # asserts decode(encode(x)) == x
        return open(o, 'rb').read()
ILL = [0, 13, 60]
def b7(b):
    bits = ''.join(f'{x:08b}' for x in b); bits += '0' * (-len(bits) % 7)
    v = [int(bits[i:i + 7], 2) for i in range(0, len(bits), 7)] + [0]
    out, i = [], 0
    while i < len(v) - 1:
        if v[i] in ILL: out.append(chr(0x100 + (ILL.index(v[i]) << 7) + v[i + 1])); i += 2
        else: out.append(chr(v[i])); i += 1
    return ''.join(out)
wasm = open(os.path.join(R, 'web', 'jrender.wasm'), 'rb').read()
jrb = open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'web', 'scene.jrbx'), 'rb').read()
pw, pj = jrp(wasm), jrp(jrb)
blob = struct.pack('<I', len(pw)) + pw + pj
S, P = b7(stage0), b7(blob)
assert '<' not in S + P and '\r' not in S + P and '\0' not in S + P
html = open(os.path.join(R, 'web', 'index.html')).read()
load = ("const b7 = (id, n) => { const s = document.getElementById(id).text, o = new Uint8Array(n); let a = 0, k = 0, j = 0;\n"
        "  const put = (v) => { a = (a << 7 | v) & 32767; if ((k += 7) >= 8 && j < n) o[j++] = a >> (k -= 8); };\n"
        "  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) { put([0, 13, 60][c - 256 >> 7]); put(c & 127); } else put(c); } return o; };\n"
        "const z = (await WebAssembly.instantiate(b7('s', %d))).instance.exports, pk = b7('p', %d), n1 = new DataView(pk.buffer).getUint32(0, true);\n"
        "const un = (o, n) => { z.reset(); const p = z.buf(n); new Uint8Array(z.memory.buffer, p, n).set(pk.subarray(o, o + n)); const r = z.unpack(p, n); return new Uint8Array(z.memory.buffer, r, z.len()).slice(); };\n"
        "const wm = WebAssembly.compile(un(4, n1)), jrb = un(4 + n1, pk.length - 4 - n1).buffer, instance = await WebAssembly.instantiate(await wm); // wasm compiles off-thread while the scene unpacks") % (len(stage0), len(blob))
html, n = re.subn(r"const \[\{ instance \}, jrb\] = await Promise\.all\(\[.*?\]\);", lambda m: load, html, flags=re.S)
assert n == 1, 'loader line not found'
HOOKS = os.environ.get('KEEP_HOOKS') == '1'  # test-only twin (dist/jrender_dbg.html) so capture scripts can drive the packed build
if not HOOKS:
    html = re.sub(r"\nif \(q\.has\('dbg'\)\)[^\n]*", '', html).replace(" && !q.has('manual')", '')  # test hooks stay out of dist
    assert 'dbg' not in html and 'manual' not in html
html = html.replace('<canvas id="c"></canvas>', '<canvas id="c"></canvas>\n<script type="text/plain" id="s">%s</script>\n<script type="text/plain" id="p">%s</script>' % (S, P))
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
out = os.path.join(R, 'dist', 'jrender_dbg.html' if HOOKS else 'jrender.html'); hb = html.encode(); open(out, 'wb').write(hb)
gz = lambda b: gzip.compress(b, 9, mtime=0)
print(json.dumps({'dist': out[len(R) + 1:], 'total_bytes': len(hb), 'total_gzip9': len(gz(hb)),
  'wasm_raw': len(wasm), 'wasm_jrp': len(pw), 'jrb_raw': len(jrb), 'jrb_jrp': len(pj), 'stage0': len(stage0),
  'b7_stage0': len(S.encode()), 'b7_blob': len(P.encode()), 'html_js_shell': len(hb) - len(S.encode()) - len(P.encode())}))
