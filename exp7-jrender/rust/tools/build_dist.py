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
PROF = os.environ.get('JRP_PROFILE', 'fast')  # fast: stage0 at opt-level 3 (default); small: opt-level s, ~3.7 KB smaller, ~30 ms slower unpack
assert PROF in ('fast', 'small')
sh('cargo', 'build', '--release', '-q', '--lib', '--target', 'wasm32-unknown-unknown', '--target-dir', os.path.join(PK, 'target', PROF), cwd=PK, env={**os.environ, 'CARGO_PROFILE_RELEASE_OPT_LEVEL': '3' if PROF == 'fast' else 's'})
wopt = os.environ.get('WASM_OPT', 'wasm-opt')
s0p = os.path.join(PK, 'target', 'stage0_%s.wasm' % os.environ.get('JRP_PROFILE', 'fast'))
sh(wopt, '-Oz', '--converge', *FL, os.path.join(PK, 'target', PROF, 'wasm32-unknown-unknown', 'release', 'jrpack.wasm'), '-o', s0p)
stage0 = open(s0p, 'rb').read()
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import ios_variant
stage0 = ios_variant.mem_max(stage0, 256)  # memory budget: decoder high-water is ~149 pages (9.3 MB) at the current chunk sizes; chunks are capped at 2 MB raw so it stays under the 16 MB cap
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
wasm = open(os.path.join(os.path.dirname(R), 'src', 'jrender.wasm'), 'rb').read()
wasm = ios_variant.mem_max(wasm, 512)  # memory budget: renderer high-water 94 pages (5.9 MB) in the 5 min soak incl. DPR 3; hard cap 32 MB
jrb = open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'web', 'scene.jrbx'), 'rb').read()
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wasm_split as W
wR, wP, wS = W.split_module(wasm)  # lossless: wasm = rest[:P] + code section rebuilt from 6 streams + rest[P:]
UW = open(os.path.join(R, 'tools', 'wasm_unsplit.js')).read().strip()
html = open(os.path.join(R, 'web', 'index.html')).read()
m = re.search(r'(<script type="module">\n)(.*?)(</script>)', html, re.S)
glue = m.group(2)
load = UW + "\nconst wm = WebAssembly.compile(uw(un(1), %d, [2, 3, 4, 5, 6, 7].map(un))), jrb = un(8).buffer, instance = await WebAssembly.instantiate(await wm.then((m) => (window.__jrs && (__jrs.compile ??= performance.now()), m))); // wasm compiles off-thread while the scene unpacks" % wP
glue, n = re.subn(r"const \[\{ instance \}, jrb\] = await Promise\.all\(\[.*?\]\);", lambda _: load, glue, flags=re.S)
assert n == 1, 'loader line not found'
HOOKS = os.environ.get('KEEP_HOOKS') == '1'  # test-only twin (dist/jrender_dbg.html) so capture scripts can drive the packed build
if not HOOKS:
    glue = re.sub(r"\nif \(q\.has\('dbg'\)\)[^\n]*", '', glue).replace(" && !q.has('manual')", '')  # test hooks stay out of dist
    assert 'dbg' not in glue and 'manual' not in glue
glue = re.sub(r'^\s*//[^\n]*\n', '', glue, flags=re.M)  # whole-line comments only; code untouched
# bit-exact check of the wasm unsplitter in node before shipping
with tempfile.TemporaryDirectory() as d:
    for k, v in [('r', wR)] + [(str(i), x) for i, x in enumerate(wS)]: open(os.path.join(d, k), 'wb').write(v)
    js = UW + "\nconst f=require('fs'),d=%r,o=uw(f.readFileSync(d+'/r'),%d,[0,1,2,3,4,5].map(i=>f.readFileSync(d+'/'+i)));f.writeFileSync(d+'/w',o);" % (d, wP)
    open(os.path.join(d, 't.js'), 'w').write(js); sh('node', os.path.join(d, 't.js'))
    assert open(os.path.join(d, 'w'), 'rb').read() == wasm, 'wasm unsplit mismatch'
PAY = [glue.encode()] + [wR] + wS + [jrb]  # 0 glue JS, 1 wasm rest, 2-7 code streams (ops, locals, memargs, calls, consts, misc), 8 scene
PJ = [jrp(x) for x in PAY]
blob = struct.pack('<B', len(PJ)) + b''.join(struct.pack('<I', len(x)) for x in PJ) + b''.join(PJ)
if os.environ.get('DUMP'):
    os.makedirs(os.environ['DUMP'], exist_ok=True); [open(os.path.join(os.environ['DUMP'], 'p%d' % i), 'wb').write(x) for i, x in enumerate(PJ)]; [open(os.path.join(os.environ['DUMP'], 'r%d' % i), 'wb').write(x) for i, x in enumerate(PAY)]; open(os.path.join(os.environ['DUMP'], 's0'), 'wb').write(stage0)
S, P = b7(stage0), b7(blob)
assert '<' not in S + P and '\r' not in S + P and '\0' not in S + P
boot = ("const b7 = (id, n) => { const s = document.getElementById(id).text, o = new Uint8Array(n); let a = 0, k = 0, j = 0;\n"
        "  const put = (v) => { a = (a << 7 | v) & 32767; if ((k += 7) >= 8 && j < n) o[j++] = a >> (k -= 8); };\n"
        "  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) { put([0, 13, 60][c - 256 >> 7]); put(c & 127); } else put(c); } return o; };\n"
        "const z = (await WebAssembly.instantiate(b7('s', %d))).instance.exports, pk = b7('p', %d), v = new DataView(pk.buffer), N = pk[0], O = [1 + 4 * N];\n"
        "for (let i = 0; i < N; i++) O.push(O[i] + v.getUint32(1 + 4 * i, true));\n"
        "const un = (i) => { const n = O[i + 1] - O[i]; z.reset(); const p = z.buf(n); new Uint8Array(z.memory.buffer, p, n).set(pk.subarray(O[i], O[i + 1])); const r = z.unpack(p, n); return new Uint8Array(z.memory.buffer, r, z.len()).slice(); };\n"
        "await new (async () => {}).constructor('un', new TextDecoder().decode(un(0)))(un); // the page glue is payload 0\n") % (len(stage0), len(blob))
html = html[:m.start(2)] + boot + html[m.end(2):]
html = html.replace('<canvas id="c"></canvas>', '<canvas id="c"></canvas>\n<script type="text/plain" id="s">%s</script>\n<script type="text/plain" id="p">%s</script>' % (S, P))
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
import ios_variant  # iOS Shortcuts twin: printable ASCII only, classic script, glue as plain JS (payload 0 not used)
# iOS: split big streams into independently packed chunks so workers decode them in parallel (lossless). Policy by size:
#  - memory cap: a chunk is at most CAP raw bytes, so a decoder worker stays under its 16 MB wasm maximum at any asset size
#  - parallelism: up to 4 chunks of at least ~24 KB each
#  - ratio guard: the most chunks whose packed total stays within max(1%, 1 KB) of the unchunked stream (chunks restart the
#    model, which can cost a lot on large repetitive assets); the memory cap always wins
CAP, MINC = 2 << 20, 24576
def split(b, k): c = -(-len(b) // k); return [jrp(b[j:j + c]) for j in range(0, len(b), c)]
def chunks(i):
    b = PAY[i]; kmin = max(1, -(-len(b) // CAP)); kmax = max(kmin, min(4, -(-len(b) // MINC)))
    whole = PJ[i] if kmin == 1 else None; lim = len(PJ[i]) + max(len(PJ[i]) // 100, 1024)
    for k in range(kmax, kmin - 1, -1):
        if k == 1: return [PJ[i]]
        c = split(b, k)
        if k == kmin or sum(map(len, c)) <= lim: return c
GI = [chunks(i) for i in range(1, 9)]
print('chunks', [len(g) for g in GI], file=sys.stderr)
hi = ios_variant.build(open(os.path.join(R, 'web', 'index.html')).read(), glue, stage0, GI, wP, UW)
oi = os.path.join(R, 'dist', 'jrender_ios_dbg.html' if HOOKS else 'jrender_ios.html'); open(oi, 'wb').write(hi)
ht = ios_variant.build(open(os.path.join(R, 'web', 'index.html')).read(), glue, stage0, GI, wP, UW, test=open(os.path.join(R, 'tools', 'jrtest_harness.js')).read())
if not HOOKS: open(os.path.join(R, 'dist', 'jrtest_ios.html'), 'wb').write(ht)
import base64 as _b; ios_b64 = len(_b.b64encode(hi))
out = os.path.join(R, 'dist', 'jrender_dbg.html' if HOOKS else 'jrender.html'); hb = html.encode(); open(out, 'wb').write(hb)
def br(b):
    try: return len(subprocess.run(['node', '-e', "const z=require('zlib');process.stdout.write(z.brotliCompressSync(require('fs').readFileSync(0),{params:{[z.constants.BROTLI_PARAM_QUALITY]:11}}))"], input=b, capture_output=True, check=True).stdout)
    except Exception: return None
gz = lambda b: gzip.compress(b, 9, mtime=0)
print(json.dumps({'dist': out[len(R) + 1:], 'total_bytes': len(hb), 'total_gzip9': len(gz(hb)),
  'brotli11': br(hb),
  'payload_raw': [len(x) for x in PAY], 'payload_jrp': [len(x) for x in PJ], 'wasm_raw': len(wasm), 'wasm_jrp': sum(PJ[i].__len__() for i in range(1, 8)), 'glue_jrp': len(PJ[0]), 'jrb_jrp': len(PJ[8]), 'stage0': len(stage0),
  'b7_stage0': len(S.encode()), 'b7_blob': len(P.encode()), 'ios_bytes': len(hi), 'ios_b64_chars': ios_b64, 'test_bytes': len(ht), 'test_b64_chars': len(_b.b64encode(ht)), 'html_boot': len(hb) - len(S.encode()) - len(P.encode())}))
