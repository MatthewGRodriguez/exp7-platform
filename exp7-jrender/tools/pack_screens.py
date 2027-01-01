#!/usr/bin/env python3
"""Put the platform's own screens, the composer's finished file exp7-platform/screens/platform.exp7-app.json, into exp7-platform/exp7-platform-lean.html (the block
platform-screens). Run it after that file changes, then make a release (README.md, Release).   pack_screens.py [--check]   --check writes nothing and fails when they differ."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LEAN, FILE = ROOT / 'exp7-platform/exp7-platform-lean.html', ROOT / 'exp7-platform/screens/platform.exp7-app.json'
app = json.loads(FILE.read_text('utf-8'))
if app.get('format') != 'exp7-layout-app/1' or app.get('id') != 'platform':
    sys.exit(f'{FILE} is not the finished file of the layout platform')
body = json.dumps(app, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
old = LEAN.read_text('utf-8')
new, n = re.subn(r'(<script type="application/json" id="platform-screens" data-exp7-shared="platform-screens">).*?(</script>)', lambda m: m.group(1) + body + m.group(2), old, flags=re.S)
if n != 1:
    sys.exit(f'{n} places for the platform\'s screens, wanted 1')
if '--check' in sys.argv:
    print('exp7-platform-lean.html: ' + ('has the screens of the file' if new == old else 'not packed from the file: run tools/pack_screens.py'))
    sys.exit(new != old)
LEAN.write_text(new, 'utf-8')
print(f'exp7-platform-lean.html: {len(new.encode())} B, its screens {len(body.encode())} B')
