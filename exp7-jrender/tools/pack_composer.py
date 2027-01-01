#!/usr/bin/env python3
"""Put the composer into exp7-platform/exp7-platform-lean.html: what answers its screen (exp7-composer-mcp/dist/composer-kept.js, the block composer-kept) and the screen itself
(dist/composer-app.html, the block composer-page, as JSON), and the finished file of its own screens (screen/composer.exp7-app.json, the block composer-screens). The first two come from `npm run build` in exp7-composer-mcp. Run it after the composer changes, then make a release
(README.md, Release).   pack_composer.py [--check]   --check writes nothing and fails when they differ."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LEAN, DIST = ROOT / 'exp7-platform/exp7-platform-lean.html', ROOT / 'exp7-composer-mcp/dist'

for f in ('composer-kept.js', 'composer-app.html'):
    if not (DIST / f).exists():
        sys.exit(f'{DIST / f} is missing: npm ci && npm run build in exp7-composer-mcp')
kept = re.sub(r'</script', r'<\\/script', (DIST / 'composer-kept.js').read_text('utf-8'), flags=re.I)
screens = json.dumps(json.loads((ROOT / 'exp7-composer-mcp/screen/composer.exp7-app.json').read_text('utf-8')), ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
page = json.dumps((DIST / 'composer-app.html').read_text('utf-8'), ensure_ascii=False).replace('<', '\\u003c')
old = new = LEAN.read_text('utf-8')
for pattern, body in ((r'(<script data-exp7-shared="composer-kept">).*?(</script>)', '\n' + kept), (r'(<script type="application/json" id="composer-page" data-exp7-shared="composer-page">).*?(</script>)', page),
                      (r'(<script type="application/json" id="composer-screens" data-exp7-shared="composer-screens">).*?(</script>)', screens)):
    new, n = re.subn(pattern, lambda m: m.group(1) + body + m.group(2), new, flags=re.S)
    if n != 1:
        sys.exit(f'{n} places for {pattern}, wanted 1')
if '--check' in sys.argv:
    print('exp7-platform-lean.html: ' + ('has the composer as it is built' if new == old else 'not packed from these: run tools/pack_composer.py'))
    sys.exit(new != old)
LEAN.write_text(new, 'utf-8')
print(f'exp7-platform-lean.html: {len(new.encode())} B, the composer in it {len(kept.encode()) + len(page.encode()) + len(screens.encode())} B')
