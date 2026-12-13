/* Schema audit for an exp7-app-data checkout (runtime upgrade phase 4, exp7-platform 1.8.181). Diagnostic only: it reads every
 * file, checks it with the lean's own loaders, and reports. It never writes, migrates or "fixes" anything.
 *   node tools/audit-app-data.mjs /path/to/exp7-app-data [--lean LEAN] [--json OUT.json]
 * Loads the lean under test into Node (tests/lib/lean.mjs: the real circuit-wasm and loaders, no DOM, no network).
 * Checks, each file alone (one failing file never stops the others):
 *   apps/ID.json     Exp7AtlasApps.fromFiles + load beside the built-in apps (shape, language = the running language, owns,
 *                    uses, base, circuit: every declaration Exp7Lang leaves out, CIRCUIT_INVALID); and any function the
 *                    circuit declares with the name of a built-in added in 1.8.178 (BitAnd ... ShiftRightLogical).
 *   screens/ID.json  Exp7Screens.read (exact shape, pieces, props each component takes: 1.8.176's COMPONENT_INVALID checks)
 *   views/ID.json    format exp7-view/3..5, id = file name, 1..64 layers each with an id, a name and a box
 *   packs/ID.json    format exp7-art-pack/1 (or the view format), id = file name
 *   art/SHA.ext      the file's SHA-256 is its name
 *   exp7-app-v1/S/meta.json         format exp7-app-meta/1
 *   exp7-app-v1/APP/atlas.sealed.json  format exp7-sealed/2 with key, cipher and ct (it can't be opened here; nothing is decrypted)
 *   viewers/NAME.html  its exp7-viewer/1 content identifier names a file that is in the checkout
 * Older formats that still read are listed (info), and every file with no schema here is listed as not checked.
 * Exit code 0 always (it is a report); 2 only when the checkout or the lean can't be read. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadLean, leanPath } from '../tests/lib/lean.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const ROOT = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : null;
if (!ROOT || !fs.existsSync(ROOT)) { console.error('usage: node tools/audit-app-data.mjs /path/to/exp7-app-data [--lean LEAN] [--json OUT.json]'); process.exit(2); }
const LEAN = arg('--lean', process.env.EXP7_LEAN || leanPath()), OUT = arg('--json', null);
const W = await loadLean(LEAN), F = W.Exp7Fail, L = W.Exp7Lang; await L.ready;
const NEW_BUILTINS = ['BitAnd', 'BitOr', 'BitXor', 'BitNot', 'PopCount', 'ShiftLeft', 'ShiftRight', 'ShiftRightLogical'];
const rows = []; const add = (file, level, what) => rows.push({ file, level, what });
const ls = d => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).sort() : [];
const readJson = rel => { const t = fs.readFileSync(path.join(ROOT, rel), 'utf8'); try { return { value: JSON.parse(t), why: null }; } catch (e) { return { value: null, why: 'is not JSON (' + e.message + ')' }; } };
const recs = () => { const r = F.records().map(x => x.code + (x.context ? ' [' + x.context + ']' : '') + ': ' + x.detail); F.clear(); return r; };
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/* apps */
const built = JSON.parse(W.document.getElementById('builtin-apps').textContent).apps;
const appFiles = ls('apps').filter(n => n.endsWith('.json'));
for (const name of appFiles) {
  const rel = 'apps/' + name, j = readJson(rel); F.clear();
  if (j.why) { add(rel, 'error', j.why); continue; }
  const recsOf = W.Exp7AtlasApps.fromFiles([{ name, value: j.value, why: null }]);
  const got = recsOf === F.FAIL ? F.FAIL : W.Exp7AtlasApps.load({ builtIn: built, atlas: recsOf });
  const r = recs();
  if (got === F.FAIL) add(rel, 'error', 'the loader refused the list: ' + r.join(' | '));
  else if (!got.apps[j.value.id]) add(rel, 'error', 'left out: ' + (r.join(' | ') || 'no reason recorded'));
  else { add(rel, r.length ? 'warn' : 'ok', r.length ? r.join(' | ') : 'loads (language ' + j.value.language + ', format ' + j.value.format + ')'); }
  if (isObj(j.value) && typeof j.value.circuit === 'string' && j.value.circuit) {
    const chk = F.context('audit', () => L.check(j.value.circuit, [], Array.isArray(j.value.owns) ? j.value.owns : [], []), () => {});
    if (chk !== F.FAIL) {
      const clash = (chk.decls || []).filter(d => NEW_BUILTINS.indexOf(d.name.split('.').pop()) >= 0).map(d => d.name + ' (line ' + d.line + ')');
      if (clash.length) add(rel, 'warn', 'declares a function named like a 1.8.178 built-in: ' + clash.join(', '));
      else add(rel, 'ok', 'no function named like a 1.8.178 bitwise built-in');
    }
    F.clear();
  }
  if (isObj(j.value) && j.value.language !== L.version()) add(rel, 'error', 'language ' + j.value.language + ', the running language is ' + L.version() + ' (an app must name it exactly; no auto-migration)');
}
/* screens */
for (const name of ls('screens').filter(n => n.endsWith('.json'))) {
  const rel = 'screens/' + name, j = readJson(rel); F.clear();
  if (j.why) { add(rel, 'error', j.why); continue; }
  const got = F.context('audit:screens', () => W.Exp7Screens.read(name.replace(/\.json$/, ''), j.value), () => {});
  const r = recs();
  add(rel, got === F.FAIL ? 'error' : r.length ? 'warn' : 'ok', got === F.FAIL ? r.join(' | ') : r.length ? r.join(' | ') : 'reads (' + Object.keys(got.screens || {}).length + ' screens, ' + Object.keys(got.pieces || {}).length + ' pieces)');
}
/* views and packs */
const viewWhy = (id, v) => {
  if (!isObj(v)) return 'not a JSON object';
  if (!/^exp7-view\/[345]$/.test(v.format || '')) return 'format ' + JSON.stringify(v.format) + ' is not exp7-view/3, /4 or /5';
  if (v.id !== id) return 'id ' + JSON.stringify(v.id) + ' is not the file name';
  if (!Array.isArray(v.layers) || v.layers.length > 64) return 'needs 0 to 64 layers';
  for (const l of v.layers) { if (!isObj(l) || typeof l.id !== 'string' || typeof l.name !== 'string' || !isObj(l.box)) return 'layer ' + JSON.stringify(l && l.id) + ' needs id, name and box'; }
  return null;
};
for (const name of ls('views').filter(n => n.endsWith('.json'))) { const rel = 'views/' + name, j = readJson(rel); if (j.why) { add(rel, 'error', j.why); continue; } const w = viewWhy(name.replace(/\.json$/, ''), j.value); add(rel, w ? 'error' : 'ok', w || j.value.format + ', ' + j.value.layers.length + ' layers'); }
for (const name of ls('packs').filter(n => n.endsWith('.json'))) {
  const rel = 'packs/' + name, j = readJson(rel), id = name.replace(/\.json$/, '');
  if (j.why) { add(rel, 'error', j.why); continue; }
  const v = j.value; let w = null;
  if (!isObj(v)) w = 'not a JSON object';
  else if (v.format === 'exp7-art-pack/1') { if (v.id !== undefined && v.id !== id) w = 'id ' + JSON.stringify(v.id) + ' is not the file name'; }
  else if (/^exp7-view\//.test(v.format || '')) w = viewWhy(id, v);
  else w = 'format ' + JSON.stringify(v.format) + ' is neither exp7-art-pack/1 nor a view';
  add(rel, w ? 'error' : 'ok', w || v.format);
}
/* art: content-addressed */
for (const name of ls('art')) {
  const rel = 'art/' + name, m = /^([0-9a-f]{64})\.[a-z0-9]+$/.exec(name);
  if (!m) { add(rel, 'warn', 'not named SHA256.ext'); continue; }
  const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
  add(rel, h === m[1] ? 'ok' : 'error', h === m[1] ? 'SHA-256 matches its name' : 'SHA-256 is ' + h + ', not its name');
}
/* exp7-app-v1 */
for (const d of ls('exp7-app-v1')) for (const name of ls('exp7-app-v1/' + d)) {
  const rel = 'exp7-app-v1/' + d + '/' + name, j = readJson(rel);
  if (j.why) { add(rel, 'error', j.why); continue; }
  const v = j.value;
  if (name === 'meta.json') add(rel, isObj(v) && v.format === 'exp7-app-meta/1' && Array.isArray(v.members) ? 'ok' : 'error', isObj(v) && v.format === 'exp7-app-meta/1' ? 'exp7-app-meta/1, ' + (v.members || []).length + ' members' : 'format ' + JSON.stringify(v && v.format) + ' is not exp7-app-meta/1');
  else if (name === 'atlas.sealed.json') add(rel, isObj(v) && v.format === 'exp7-sealed/2' && isObj(v.key) && isObj(v.cipher) && typeof v.ct === 'string' ? 'ok' : 'error', isObj(v) && v.format === 'exp7-sealed/2' ? 'exp7-sealed/2 (' + v.cipher.name + ', ' + (v.z || 'no compression') + ', ' + v.ct.length + ' chars; not opened here)' : 'format ' + JSON.stringify(v && v.format) + ' is not exp7-sealed/2');
  else add(rel, 'warn', 'a file the platform does not know');
}
/* viewers: a published viewer page names its content (exp7-viewer/1); in this repo, that content should be here */
for (const name of ls('viewers').filter(n => n.endsWith('.html'))) {
  const rel = 'viewers/' + name, t = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const field = k => { const m = new RegExp('\\b' + k + ':\\s*"([^"]*)"').exec(t); return m ? m[1] : null; };
  if (field('format') !== 'exp7-viewer/1') { add(rel, 'warn', 'no exp7-viewer/1 content identifier found'); continue; }
  const repo = field('repo'), kind = field('kind'), id = field('id'), p = field('path');
  const target = p || (kind === 'pack' ? 'packs/' + id + '.json' : 'views/' + id + '.json');
  if (repo !== path.basename(ROOT) && repo !== 'exp7-app-data') { add(rel, 'info', 'names content in another repo (' + repo + '): ' + target); continue; }
  add(rel, fs.existsSync(path.join(ROOT, target)) ? 'ok' : 'error', fs.existsSync(path.join(ROOT, target)) ? 'its content ' + target + ' is here' : 'its content ' + target + ' is missing');
}
/* older formats that still read */
for (const r of rows.slice()) if (r.level === 'ok' && /^exp7-view\/[34]\b/.test(r.what)) add(r.file, 'info', 'an older view format (' + r.what.split(',')[0] + '); still read, not migrated');
/* every file the audit has no schema for, listed so nothing is passed over silently */
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.name === '.git' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const checked = new Set(rows.map(r => r.file));
for (const f of walk('.').map(f => f.replace(/^\.\//, '')).sort()) if (!checked.has(f)) add(f, 'info', 'no schema for this file; not checked');
const count = l => rows.filter(r => r.level === l).length;
console.log('Exp7 app-data audit (diagnostic only; nothing was written) of ' + ROOT);
console.log('lean ' + LEAN + ', language ' + L.version());
for (const r of rows) console.log((r.level === 'ok' ? '  ok    ' : r.level === 'info' ? '  info  ' : r.level === 'warn' ? '  WARN  ' : '  ERROR ') + r.file + ': ' + r.what);
console.log(rows.length + ' rows: ' + count('ok') + ' ok, ' + count('info') + ' info, ' + count('warn') + ' warnings, ' + count('error') + ' errors');
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ root: ROOT, lean: path.basename(LEAN), language: L.version(), rows }, null, 1) + '\n');
