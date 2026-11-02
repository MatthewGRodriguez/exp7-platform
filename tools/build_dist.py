#!/usr/bin/env python3
"""Build dist/jrender.html: ONE self-contained file. The wasm and the .jrb are gzip-compressed, base64'd and inlined;
the setup JS inflates them with the browser's native DecompressionStream (no external files at runtime).
usage: python3 tools/build_dist.py [scene.jrbx|scene.jrb]   (Python 3.9+, stdlib only)"""
import base64, gzip, json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
wasm = open(os.path.join(R, 'web', 'jrender.wasm'), 'rb').read()
jrb = open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'web', 'scene.jrbx'), 'rb').read()
gz = lambda b: gzip.compress(b, 9, mtime=0)
W, J = base64.b64encode(gz(wasm)).decode(), base64.b64encode(gz(jrb)).decode()
html = open(os.path.join(R, 'web', 'index.html')).read()
load = ("const un = (s) => new Response(new Blob([Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();\n"
        "const [{ instance }, jrb] = await Promise.all([un(document.getElementById('w').text).then((b) => WebAssembly.instantiate(b)), un(document.getElementById('j').text)]);")
html, n = re.subn(r"const \[\{ instance \}, jrb\] = await Promise\.all\(\[.*?\]\);", lambda m: load, html, flags=re.S)
assert n == 1, 'loader line not found'
html = re.sub(r"\nif \(q\.has\('dbg'\)\)[^\n]*", '', html).replace(" && !q.has('manual')", '')  # test hooks stay out of dist
assert 'dbg' not in html and 'manual' not in html
html = html.replace('<canvas id="c"></canvas>', '<canvas id="c"></canvas>\n<script type="text/plain" id="w">%s</script>\n<script type="text/plain" id="j">%s</script>' % (W, J))
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
out = os.path.join(R, 'dist', 'jrender.html'); open(out, 'w').write(html)
shell = len(html) - len(W) - len(J)
js = [l for l in re.search(r'<script type="module">(.*?)</script>', html, re.S).group(1).splitlines() if l.strip()]
print(json.dumps({'dist': 'dist/jrender.html', 'total_bytes': len(html.encode()), 'total_gzip9': len(gz(html.encode())),
  'wasm_raw': len(wasm), 'wasm_gz': len(gz(wasm)), 'wasm_b64': len(W), 'jrb_raw': len(jrb), 'jrb_gz': len(gz(jrb)), 'jrb_b64': len(J),
  'html_js_shell': shell, 'js_lines': len(js)}))
