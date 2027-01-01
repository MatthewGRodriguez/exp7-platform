#!/usr/bin/env python3
"""Put into launcher/exp7-launcher.html and launcher/exp7-viewer.html what each runs its screens with: its layout from the
composer (launcher/screens/launcher.exp7-app.json, viewer.exp7-app.json, whole) and the platform's code that runs a layout (the lean's layout-apps block, word
for word). Run it after either changes.   pack_launcher.py [--check]   --check writes nothing and fails when they differ."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LEAN, FILES = ROOT / 'exp7-platform/exp7-platform-lean.html', {'exp7-launcher.html': 'launcher', 'exp7-viewer.html': 'viewer'}


def one(pattern, text, new):
    out, n = re.subn(pattern, lambda m: m.group(1) + new + m.group(2), text, flags=re.S)
    if n != 1:
        sys.exit(f'{n} places for {pattern}, wanted 1')
    return out


block = re.search(r'<script data-exp7-shared="layout-apps">(.*?)</script>', LEAN.read_text('utf-8'), re.S)
if not block:
    sys.exit('no layout-apps block in the lean')
differ = False
for name, screens in FILES.items():
    file = ROOT / 'launcher' / name
    old = file.read_text('utf-8')
    # the viewer is pure ASCII (it is carried as base64 in a shortcut)
    layout = json.dumps(json.loads((ROOT / f'launcher/screens/{screens}.exp7-app.json').read_text('utf-8')), ensure_ascii=screens == 'viewer', separators=(',', ':')).replace('<', '\\u003c')
    new = one(r'(<script type="application/json" id="screens">)[^<]*(</script>)', old, layout)
    new = one(r'(/\*exp7:layout-apps\*/\n).*?(/\*exp7:end\*/)', new, block.group(1).strip('\n') + '\n')
    if '--check' in sys.argv:
        differ |= new != old
        print(f'{name}: ' + ('same' if new == old else 'not packed from these: run tools/pack_launcher.py'))
    else:
        file.write_text(new, 'utf-8')
        print(f'launcher/{name}: {len(new.encode())} B')
sys.exit(differ)
