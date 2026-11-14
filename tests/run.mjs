/* Runs the Exp7 design-system test layers (docs/design-system.md section 9) against an exp7-platform lean file.
 *   node tests/run.mjs [static|bounds|glyphs|parity ...]     (default: static bounds glyphs)
 * EXP7_LEAN picks the lean file (default: ../exp7-platform/exp7-platform/exp7-platform-lean.html).
 * Exit code 1 when any check fails. */
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { print } from './lib/check.mjs';

const want = process.argv.slice(2).length ? process.argv.slice(2) : ['static', 'bounds', 'glyphs'];
const file = leanPath(), load = () => loadLean(file, { patch: exposeEntries });
console.log('Lean under test: ' + file);
let failed = 0;
for (const layer of want) {
  if (layer === 'static') { const { layer1 } = await import('./layer1-static.mjs'); const c = await layer1(await load()); print(c); failed += c.failed().length; }
  else if (layer === 'bounds') { const { layer2 } = await import('./layer2-bounds.mjs'); const c = await layer2(load); print(c); failed += c.failed().length; }
  else if (layer === 'glyphs') { const { glyphs } = await import('./glyphs.mjs'); const c = await glyphs(load); print(c); failed += c.failed().length; }
  else if (layer === 'parity') { const { parity } = await import('./parity.mjs'); const c = await parity(load); print(c); failed += c.failed().length; }
  else { console.log('Unknown layer ' + layer); failed++; }
}
process.exit(failed ? 1 : 0);
