/* Captures one Exp7 view as the draw list JRViews loads into JRender, for the UE6 Slate test (ue/Exp7JRender).
 * Usage: EXP7_LEAN=/path/to/exp7-platform-lean.html node ue/tools/capture_view.mjs <width> <out.dl>
 * The view is the composer's opening screen (CO.start()), laid out with no DOM, the same way tests/layer-composer.mjs does.
 * Writes the DL bytes and prints the width, height and byte count. A layout that fails writes nothing and exits 1. */
import fs from 'node:fs';
import { leanPath, loadLean } from '../../tests/lib/lean.mjs';
const w = Number(process.argv[2]), out = process.argv[3];
if (!(w > 0) || !out) { console.error('usage: capture_view.mjs <width> <out.dl>'); process.exit(2); }
const W = await loadLean(leanPath()), F = W.Exp7Fail, CO = W.Exp7Composer;
await W.Exp7Lang.ready;
F.clear(); const m = CO.model(CO.start());
if (m === F.FAIL) { console.error('composer model failed', JSON.stringify(F.records())); process.exit(1); }
const r = await new W.JRViews.View().show({}, m, w, { displayListOnly: true });
if (r.mode === 'failed' || !r.L) { console.error('layout failed', JSON.stringify(F.records())); process.exit(1); }
const bytes = W.JRViews.fullDL(r.L, w, r.L.H).bytes();
fs.writeFileSync(out, Buffer.from(bytes));
console.log(JSON.stringify({ width: w, height: r.L.H, bytes: bytes.length, nodes: r.L.nodes.length }));
