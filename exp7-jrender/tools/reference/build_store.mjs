// LUMEN copy of the overlay packet's store builder (same JRVP v1 / record format). Build the Exp7 view store (folder form + JRVP pack) from views-src/*.view.mjs. Authoring time only (Node).
// usage: node tools/build_store.mjs
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { pathToFileURL } from 'url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const J = await import(pathToFileURL(root + '/jrender/jrender.js').href);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const out = root + '/store'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out + '/views', { recursive: true }); fs.mkdirSync(out + '/resources', { recursive: true });
const fontSrc = '/workspace/deliver/jrender-exp7/fonts/dejavu.jrf', fontBytes = fs.readFileSync(fontSrc);
fs.copyFileSync(fontSrc, out + '/resources/dejavu.jrf');
const palette = JSON.parse(fs.readFileSync(root + '/parameters.json', 'utf8')).palette;
const resources = {
  fonts: [{ rid: 'font/dejavu', slot: 0, file: 'resources/dejavu.jrf', format: 'JRF v1', bytes: fontBytes.length, sha256: sha(fontBytes) }],
  palettes: { 'palette/lumen': palette }
};
const fontIds = { 'font/dejavu': 0 };
const order = ['lumen-card', 'lumen-confirm', 'lumen-glide'];
const views = [], blobs = [];
// verify every emitted DL loads in the real wasm (Core) before it is stored
const core = await J.Core.create(fs.readFileSync('/workspace/deliver/jrender-exp7/wasm/jrender_full_small.wasm')); core.font(fontBytes);
for (const name of order) {
  const mod = await import(pathToFileURL(root + '/views-src/' + name + '.view.mjs').href);
  const v = mod.default({ rgba: J.rgba }, root);
  const dl = v.emit(J.DL, J.NF, fontIds, { measure: (font, size, str) => core.measure(font, size, str) }).bytes();
  const sc = core.createScene(v.canvas.w, v.canvas.h, 1); const r = sc.load(dl); const verts = sc.x.jrd_len(sc.h, 0) / 16; sc.free();
  const dir = 'views/' + v.id; fs.mkdirSync(out + '/' + dir, { recursive: true });
  fs.writeFileSync(out + '/' + dir + '/view.jrdl', dl);
  const { emit, ...meta } = v;
  const record = { format: 'exp7-view-record/1', ...meta, dl: { format: 'JRDL v1', file: dir + '/view.jrdl', blob: blobs.length, bytes: dl.length, sha256: sha(dl), load: { result: r, coreVertices: verts } }, sourceFile: 'views-src/' + name + '.view.mjs' };
  fs.writeFileSync(out + '/' + dir + '/record.json', JSON.stringify(record, null, 1));
  blobs.push(dl);
  views.push({ id: v.id, role: v.role, hit: v.hit, canvas: v.canvas, record: dir + '/record.json', dl: dir + '/view.jrdl', dlSha256: sha(dl), record_full: record });
  console.log(v.id, v.role, v.hit, 'DL', dl.length, 'B', 'core verts', verts);
}
const base = { format: 'exp7-view-store/1', name: 'artcraft-lumen-2026-11-09', jrender: { api: 'v4 + overlay host patch 2026-11-09 (unchanged in this run)', wasm: 'jrender_full_small.wasm', dl: 'JRDL v1', patch: 'JRDP v1' }, resources };
// folder catalog: records by path
const catalog = { ...base, views: views.map(({ record_full, ...v }) => v) };
fs.writeFileSync(out + '/catalog.json', JSON.stringify(catalog, null, 1));
// JRVP pack: records inline (font bytes are NOT in the pack; the page embeds the font once, shared with any other JRender use)
const packCat = { ...base, views: views.map(({ record_full, record, dl, ...v }) => ({ ...v, record: record_full })) };
const cj = Buffer.from(JSON.stringify(packCat), 'ascii');
if ([...cj].some(c => c > 126 || (c < 32 && c !== 10))) throw new Error('catalog not ASCII');
const pad = (n) => (n + 3) & ~3; let size = 12 + pad(cj.length) + 4; for (const b of blobs) size += 4 + pad(b.length);
const pk = new Uint8Array(size), dv = new DataView(pk.buffer); let o = 0;
dv.setUint32(0, 0x5056524a, true); dv.setUint32(4, 1, true); dv.setUint32(8, cj.length, true); o = 12; pk.set(cj, o); pk.fill(32, o + cj.length, o + pad(cj.length)); o += pad(cj.length);
dv.setUint32(o, blobs.length, true); o += 4; for (const b of blobs) { dv.setUint32(o, b.length, true); o += 4; pk.set(b, o); o += pad(b.length); }
fs.writeFileSync(out + '/store.jrvp', pk);
fs.writeFileSync(out + '/store.manifest.json', JSON.stringify({ pack: { file: 'store.jrvp', bytes: pk.length, sha256: sha(pk) }, catalog: { bytes: cj.length }, views: views.map(v => ({ id: v.id, dlBytes: v.record_full.dl.bytes, dlSha256: v.dlSha256 })) }, null, 1));
console.log('store.jrvp', pk.length, 'B', sha(pk));
