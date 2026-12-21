/* Layer codec (exp7-platform 1.8.186): stored data in E7C2, the default and only write format.
 * 1.8.185 had E7C1 behind an opt-in (localStorage 'exp7.storage.codec'); Matthew, 2026-12-13: "let's not make the compact optional",
 * then "Maybe we continue to improve the binary so it's actually better than the json": E7C2 (a text table, record shapes and typed
 * shapes) replaces E7C1 as the written form; E7C1 records (1.8.185's opt-in) and what was stored before still read.
 * - there is no flag: stored has no on / optIn / force / FLAG, and the lean has no 'exp7.storage.codec' anywhere;
 * - pack and body always give E7C2 bytes; the round trip is exact on varied data (unicode, lone surrogates, -0, NaN, ints past
 *   2^31 and 2^53, BigInts at any size, empty containers, records whose fields change kind or go missing, maps past 32 keys,
 *   a "__proto__" key) and on a seeded fuzz of 400 values and 60 tables of rows;
 * - a value E7C2 can't hold (a function, a Date, undefined, a Map, a non-record at the top) is FAIL, recorded (DATA_MISSING,
 *   codec:exp7-store/NAME): the save of that record is rejected, never written as JSON or as the record itself;
 * - reading sniffs: E7C2 or E7C1 bytes (Uint8Array or ArrayBuffer) by magic, anything else as stored (legacy records, JSON text);
 * - a legacy or E7C1 record is not converted by reading; the app's next ordinary save writes it as E7C2 (tested through the real
 *   budgetKv text on a fake IndexedDB), and nothing rewrites records on its own;
 * - damage: one damaged entry is skipped and recorded, the other keys read; damaged tables (texts not UTF-8, cut short, another
 *   schema) fail the whole file, recorded. Budget's readers treat any skip as an error, never part of a budget.
 * Made-up data. Node has no IndexedDB: the real IndexedDB round trip is in tools/bench/chrome-exec.mjs and codec-cost.mjs. */
import { Checks } from './lib/check.mjs';

export async function layerCodec(load) {
  const C = Checks('codec'), W = await load(), F = W.Exp7Fail, K = W.Exp7Codec, S = K && K.stored;
  C.ok('the lean has Exp7Codec.stored (pack, unpack, body, read, isE7C1, isE7C2, isCoded, stats), encode2 / decode2, and no opt-in (no on, optIn, force, FLAG)', !!S && ['pack', 'unpack', 'body', 'read', 'isE7C1', 'isE7C2', 'isCoded', 'stats'].every(k => typeof S[k] === 'function') && typeof K.encode2 === 'function' && typeof K.decode2 === 'function' && ['on', 'optIn', 'force', 'FLAG'].every(k => !(k in S)));
  const code = W.__blocks.map(b => b.code).join('\n');
  const pkgEl = W.__blocks.find(b => b.id === 'budgetpkg'), pkg = pkgEl ? Buffer.from(pkgEl.code.trim(), 'base64').toString('utf8') : '';
  C.ok("nothing in the lean or Budget's page reads or writes localStorage 'exp7.storage.codec'", !/exp7\.storage\.codec/.test(code) && !/exp7\.storage\.codec/.test(pkg) && !/optIn|stored\.force|stored\.on\(/.test(code + pkg));
  const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
  const eq = (a, b) => { if (typeof a === 'bigint' || typeof b === 'bigint') return typeof a === typeof b && a === b; if (typeof a === 'number') return typeof b === 'number' && Object.is(a, b); if (a === null || typeof a !== 'object') return a === b;
    if (b === null || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k, i) => kb[i] === k && Object.prototype.hasOwnProperty.call(b, k) && eq(a[k], b[k])); };
  const rec0 = () => ({ atlas: { format: 'jeditor-atlas', rev: 4, items: { a: { name: 'Rent', values: { amount: 1200.5 } }, b: { name: 'Ünïcode ✓', values: { amount: -0.25 } } } }, at: 1765000000000, viewsModule: 'exp7-views@1', presentation: null });
  F.clear();
  const big = BigInt(2) ** BigInt(60) + BigInt(1), neg = -(BigInt(2) ** BigInt(70)), fl = 2 ** 53 + 2;
  const r2 = Object.assign(rec0(), { ids: [big, neg, 9007199254740993n, 5n, 0n, -1n], floats: [fl, 1e300, -0, NaN, Infinity, -Infinity, 0.1, -(2 ** 31), 2 ** 31, -(2 ** 31) - 1, 2 ** 53 - 1, -(2 ** 53) + 1, 5e-324],
    nested: { deep: [[1, [2, { x: null, y: true }]]] }, empty: { list: [], rec: {}, text: '' }, texts: ['😀 emoji', 'é', '\u0000nul', 'a\uD800lone', '\uDC00low first', 'x'.repeat(300)] });
  const u = S.pack('atlasState', r2), back = S.unpack('atlasState', u);
  C.ok('default: pack gives E7C2 bytes (magic E7C2, schema exp7-store/atlasState), no setting needed', Object.prototype.toString.call(u) === '[object Uint8Array]' && S.isE7C2(u) && S.isCoded(u) && !S.isE7C1(u) && u.byteOffset === 0 && u.buffer.byteLength === u.length && new TextDecoder().decode(u.subarray(5, 5 + 'exp7-store/atlasState'.length)) === 'exp7-store/atlasState');
  C.ok('round trip: every key back, BigInts of any size stay BigInts, floats past 2^53, -0, NaN, ±Infinity, ints past 2^31, the smallest float, unicode, emoji, lone surrogates, empty list / record / text', back !== F.FAIL && back.form === 'E7C2' && back.skipped.length === 0 && eq(back.value, r2) && back.value.ids[0] === big && back.value.ids[3] === 5n && Object.is(back.value.floats[2], -0) && back.value.texts[3] === 'a\uD800lone', JSON.stringify(recs()));
  C.ok('an ArrayBuffer (as some IndexedDB reads give) reads the same', eq(S.unpack('atlasState', u.buffer.slice(0)).value, r2));
  C.ok('the same value packs to the same bytes again (pack of a read-back value too)', (() => { const a = S.pack('atlasState', r2), b2 = S.pack('atlasState', back.value); return a.length === u.length && a.every((x, i) => x === u[i]) && b2.length === u.length && b2.every((x, i) => x === u[i]); })());
  /* records whose fields change: shapes, typed shapes, relearning, maps, __proto__ */
  const rows = [];
  for (let i = 0; i < 300; i++) rows.push(i % 50 === 7 ? { name: 'odd ' + i, values: { amount: 'not a number', date: null } } : i % 61 === 3 ? { name: null, values: { amount: i + 0.5 } } : { name: 'Item ' + i, values: { amount: -i, date: i % 2 ? '2026-11-14' : null, every: i % 30 } });
  const wide = {}; for (let i = 0; i < 90; i++) wide['k' + i] = i % 3 ? { v: i } : 'text ' + i;
  const tricky = { rows, wide, first: { name: 'Rent', values: { amount: -900 } }, swapped: [{ a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1 }, { a: 1, b: 2, c: 3 }],
    proto: JSON.parse('{"__proto__": {"x": 1}, "y": 2}'), protoRows: JSON.parse('[{"__proto__": 1}, {"__proto__": 2}, {"__proto__": 3}, {"__proto__": 4}, {"__proto__": 5}]'),
    numericKeys: { 2: 'two', 1: 'one', b: 'bee' }, nullProto: Object.assign(Object.create(null), { a: 1 }) };
  const tb = S.unpack('state', S.pack('state', tricky));
  C.ok('records that change kind mid-run (a text where numbers were, null, missing fields, keys in another order), a map of 90 keys, numeric keys, a null-prototype record round-trip exactly', tb !== F.FAIL && tb.skipped.length === 0 && eq(tb.value, tricky), JSON.stringify(recs()).slice(0, 400));
  C.ok('a "__proto__" key stays an own key (as JSON.parse gives it), in a lone record and in rows read through a record maker; no prototype is changed', Object.prototype.hasOwnProperty.call(tb.value.proto, '__proto__') && Object.getPrototypeOf(Object.getPrototypeOf(tb.value.proto)) === null && Object.getPrototypeOf(tb.value.proto) !== tb.value.proto['__proto__'] && tb.value.protoRows.every((r, i) => Object.prototype.hasOwnProperty.call(r, '__proto__') && r['__proto__'] === i + 1 && Object.getPrototypeOf(Object.getPrototypeOf(r)) === null) && ({}).x === undefined);
  /* seeded fuzz */
  let seed = 0x7e57c0de; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const TEXTS = ['', 'a', 'Item', 'é✓', '😀', '\uD83D', '\uDE00x', 'line\nbreak', '"quote"', '__proto__', 'constructor', '0', '-1'];
  const val = d => { const r = rnd();
    if (d > 4 || r < 0.35) { const p = rnd(); return p < 0.15 ? Math.floor(rnd() * 200) - 100 : p < 0.25 ? (rnd() - 0.5) * 1e6 : p < 0.3 ? pick([-0, NaN, Infinity, -Infinity, 2 ** 31, -(2 ** 31), 2 ** 53, 1e-310]) : p < 0.35 ? BigInt(Math.floor(rnd() * 1e9)) ** BigInt(1 + Math.floor(rnd() * 4)) * (rnd() < 0.5 ? -1n : 1n) : p < 0.6 ? pick(TEXTS) + (rnd() < 0.5 ? String(Math.floor(rnd() * 50)) : '') : p < 0.7 ? null : p < 0.8 ? rnd() < 0.5 : pick(TEXTS); }
    if (r < 0.55) { const n = Math.floor(rnd() * 6); const l = []; for (let i = 0; i < n; i++) l.push(val(d + 1)); return l; }
    const n = rnd() < 0.05 ? 33 + Math.floor(rnd() * 10) : Math.floor(rnd() * 6), o = {}; for (let i = 0; i < n; i++) Object.defineProperty(o, pick(['a', 'b', 'c', 'name', 'values', 'k' + i, pick(TEXTS)]), { value: val(d + 1), enumerable: true, writable: true, configurable: true }); return o; };
  const table = () => { const ks = ['id', 'name', 'amount', 'when', 'tags', 'sub'].slice(0, 2 + Math.floor(rnd() * 5)), n = Math.floor(rnd() * 80), out = [];
    for (let i = 0; i < n; i++) { const r = {}; for (const k of ks) { if (rnd() < 0.03) continue; r[k] = rnd() < 0.08 ? val(3) : k === 'amount' ? (rnd() < 0.8 ? -i : i / 3) : k === 'sub' ? { a: i, b: 'x' + (i % 4) } : k === 'tags' ? [i % 3, 'y'] : 'v' + (i % 7); } out.push(r); } return out; };
  let fuzzBad = 0, fuzzFirst = null;
  for (let i = 0; i < 460; i++) {
    const v = i < 400 ? { v: val(0), w: val(1) } : { t: table(), u: table() };
    const p = S.pack('state', v), b2 = p === F.FAIL ? F.FAIL : S.unpack('state', p), bd = S.body('exp7-budget-backup/2', v), rd = bd === F.FAIL ? F.FAIL : S.read('exp7-budget-backup/2', bd);
    if (b2 === F.FAIL || b2.skipped.length || !eq(b2.value, v) || rd === F.FAIL || !eq(rd.value, v)) { fuzzBad++; fuzzFirst = fuzzFirst || i; }
  }
  C.ok('seeded fuzz: 400 random nested values and 60 tables of rows (missing fields, odd kinds, maps past 32 keys) round-trip exactly through pack / unpack and body / read', fuzzBad === 0, 'bad ' + fuzzBad + ', first at ' + fuzzFirst + ' ' + JSON.stringify(recs()).slice(0, 300));
  /* legacy reads (structured clone, JSON, E7C1), and written back as E7C2 */
  F.clear(); const legacy = rec0(), lb = S.unpack('atlasState', legacy);
  C.ok('a legacy record (structured clone, stored before) is given back as stored, untouched (no conversion on reading)', lb.value === legacy && lb.form === 'legacy' && lb.skipped.length === 0);
  const jt = S.read('exp7-budget-backup/2', new TextEncoder().encode(JSON.stringify({ format: 'exp7-budget-backup/2', atlas: legacy.atlas })));
  C.ok('a legacy sealed plaintext (JSON text) still reads', jt !== F.FAIL && jt.form === 'legacy' && jt.value.atlas.items.a.name === 'Rent');
  const e1 = K.encode('exp7-store/atlasState', Object.keys(r2).map(k => [k, r2[k]])), e1b = S.unpack('atlasState', e1);
  C.ok("an E7C1 record (1.8.185's opt-in) still reads (form E7C1), whole", S.isE7C1(e1) && S.isCoded(e1) && e1b !== F.FAIL && e1b.form === 'E7C1' && e1b.skipped.length === 0 && e1b.value.texts[0] === '😀 emoji' && e1b.value.ids[0] === big);
  const e1s = K.encode('exp7-budget-backup/2', [{ format: 'exp7-budget-backup/2', atlas: legacy.atlas }]), e1r = S.read('exp7-budget-backup/2', e1s);
  C.ok('an E7C1 sealed plaintext still reads (form E7C1)', e1r !== F.FAIL && e1r.form === 'E7C1' && eq(e1r.value.atlas, legacy.atlas));
  const again = S.pack('atlasState', lb.value), againBack = S.unpack('atlasState', again), again1 = S.pack('atlasState', e1b.value);
  C.ok('a legacy or E7C1 record read and saved again is written as E7C2 and reads back the same', S.isE7C2(again) && againBack.form === 'E7C2' && eq(againBack.value, legacy) && S.isE7C2(again1) && eq(S.unpack('atlasState', again1).value, e1b.value));
  /* damage */
  const offsets = bytes => { let i = 4; const rv = () => { let x = 0, m = 1, b; do { b = bytes[i++]; x += (b & 127) * m; m *= 128; } while (b & 128); return x; };
    const sl = rv(); i += sl; i++; const nv = rv(), nk = rv(); for (let s = 0; s < nv + nk; s++) rv(); const bl = rv(), blobAt = i; i += bl;
    const nsh = rv(), shapeKeys = []; for (let h = 0; h < nsh; h++) { const kl = rv(); shapeKeys.push(kl); for (let q = 0; q < kl; q++) rv(); }
    const nty = rv(); for (let y = 0; y < nty; y++) { const bs = rv(); for (let q = 0; q < shapeKeys[bs]; q++) { if (bytes[i++] === 5) rv(); } }
    const ne = rv(), lens = []; for (let e = 0; e < ne; e++) { lens.push(rv()); rv(); } const starts = []; for (const l of lens) { starts.push(i); i += l; } return { starts, blobAt, nty, shapeKeys }; };
  F.clear();
  const pr = { first: 1, atlas: [1, 2, 3], last: 'kept' }, pu = S.pack('state', pr).slice(), off = offsets(pu);
  pu[off.starts[1]] = 99; /* entry 1's tag byte: an unknown tag */
  const pb = S.unpack('state', pu);
  C.ok('one damaged entry (an unknown tag) is skipped and recorded (DATA_MISSING, codec:exp7-store/state); the keys before and after it read', off.nty === 0 && pb !== F.FAIL && pb.skipped.join() === '1' && pb.value.first === 1 && pb.value.last === 'kept' && !('atlas' in pb.value) && recs().some(x => /^DATA_MISSING codec:exp7-store\/state .*entry 1 skipped: unknown tag 99/.test(x)), JSON.stringify(recs()));
  F.clear(); const bad8 = S.pack('state', { a: 'ok text', b: 2 }).slice(); bad8[offsets(bad8).blobAt] = 0xff;
  C.ok('a text table that is not UTF-8 fails the file, recorded', S.unpack('state', bad8) === F.FAIL && recs().some(x => /not UTF-8/.test(x)));
  F.clear(); const cutAt = S.unpack('atlasState', u.slice(0, 40));
  C.ok('bytes cut short in their tables fail, recorded', cutAt === F.FAIL && recs().some(x => /^DATA_MISSING codec:exp7-store\/atlasState .*(cut short|does not read)/.test(x)), JSON.stringify(recs()));
  F.clear(); const cut3 = S.unpack('state', u.slice(0, 3));
  C.ok('bytes that are not coded (cut before the magic ends) are not taken for E7C2: given back as stored', cut3.form === 'legacy');
  F.clear(); const tail = new Uint8Array(pu.length + 3); tail.set(S.pack('state', pr)); const tb2 = S.unpack('state', tail);
  C.ok('bytes after the last entry are recorded as a skip (the entries before them read)', tb2 !== F.FAIL && tb2.skipped.length === 1 && tb2.value.last === 'kept');
  F.clear(); const other = S.unpack('state', u);
  C.ok('E7C2 of another schema fails, recorded (atlasState bytes read as state)', other === F.FAIL && recs().some(x => /^DATA_MISSING codec:exp7-store\/state .*schema "exp7-store\/atlasState"/.test(x)));
  /* what E7C2 can't hold: loud, never JSON, never the record as it was */
  for (const [what, odd] of [['a function', { a: 1, f: function () {} }], ['a Date', { d: new Date(0) }], ['undefined', { u: undefined }], ['a Map', { m: new Map() }], ['a symbol', { s: Symbol('x') }], ['a hole in a list', { l: [1, , 3] }], ['nesting past 64', (() => { let o = {}; const top = o; for (let i = 0; i < 70; i++) { o.n = {}; o = o.n; } return top; })()]]) {
    F.clear(); const po = S.pack('atlasState', odd);
    C.ok("a record holding " + what + " is FAIL, recorded (not written in any other form)", po === F.FAIL && recs().some(x => /^DATA_MISSING codec:exp7-store\/atlasState/.test(x) && /not written/.test(x)), JSON.stringify(recs()).slice(0, 300));
  }
  F.clear();
  C.ok('only a record is packed: a list is FAIL, recorded', S.pack('atlasState', [1, 2]) === F.FAIL && recs().some(x => /only a record/.test(x)));
  F.clear(); const bf = S.body('exp7-budget-backup/2', { a: 1, f: function () {} });
  C.ok("a sealed plaintext E7C2 can't hold is FAIL, recorded, and is not JSON text", bf === F.FAIL && typeof bf !== 'string' && recs().some(x => /^DATA_MISSING codec:exp7-budget-backup\/2/.test(x) && /not written/.test(x)), JSON.stringify(recs()));
  F.clear(); const okAfter = S.unpack('atlasState', S.pack('atlasState', r2));
  C.ok('after a failed save the next save writes and reads whole (no state left over from the failure)', okAfter !== F.FAIL && eq(okAfter.value, r2) && F.records().length === 0);
  const st = S.stats(); C.ok('stats count packed, failed, unpacked (E7C2), unpackedE7C1 and legacy reads', st.packed > 0 && st.failed >= 9 && st.unpacked > 0 && st.unpackedE7C1 >= 2 && st.legacy > 0, JSON.stringify(st));
  /* sealed plaintext */
  F.clear(); const bo = { format: 'exp7-budget-backup/2', savedAt: '2026-12-13T00:00:00Z', atlas: r2.atlas, proposals: [], ids: [big] };
  const bb = S.body('exp7-budget-backup/2', bo), br = S.read('exp7-budget-backup/2', bb);
  C.ok('a sealed plaintext is E7C2 bytes by default and reads back whole (a BigInt exact)', S.isE7C2(bb) && br !== F.FAIL && br.form === 'E7C2' && eq(br.value, bo) && F.records().length === 0);
  F.clear(); const gb = S.read('exp7-budget-backup/2', new TextEncoder().encode('{not json'));
  C.ok('a plaintext that is neither coded nor JSON fails, recorded', gb === F.FAIL && recs().some(x => /the JSON did not parse/.test(x)));
  /* wiring (the text) */
  const shellOk = /const q=op==="get"\?st\.get\(k\):st\.put\(pk,k\)/.test(code) && /pk===Exp7Fail\.FAIL\)\{d\.close\(\);rej\(/.test(code) && /const u=bsUnstored\(k,r\);if\(u\.why\)rej/.test(code) && /bsUnstored\("atlasState",g\.result\)/.test(code) && /Exp7Codec\.stored\.isCoded\(x\)/.test(code)
    && (code.match(/remote=bsRead\(await bsOpen\(/g) || []).length === 2 && /plain===Exp7Fail\.FAIL\)throw new Error\(/.test(code) && /const sealed=await bsSeal\(plain\)/.test(code) && !/JSON\.parse\(await bsOpen\(/.test(code);
  C.ok('the shell: budgetKv packs atlasState and state and rejects a save that does not encode, reads any form (isCoded; an error when a coded record does not read whole), dbAtlas reads any, bsPush seals the E7C2 body or throws, both openers use bsRead', shellOk);
  C.ok('budgetpkg: idbPut packs atlasState and state, rejects a save that does not encode or has no codec, idbGet reads any form (isCoded) and rejects one that does not read whole', /pk = window\.Exp7Codec\.stored\.pack\(k, v\);/.test(pkg) && /pk === window\.Exp7Fail\.FAIL\) \{ rej\(/.test(pkg) && /if \(!window\.Exp7Codec\) \{ rej\(/.test(pkg) && /var u = unstored\(k, g\.result\); if \(u\.why\) rej\(new /.test(pkg) && /K7\.stored\.isCoded\(x\)/.test(pkg) && !/isE7C1/.test(pkg));
  /* behaviour of the real shell text on a fake IndexedDB: legacy read, rewritten as E7C2 only by a save, loud failure */
  const a = code.indexOf('const BS_STORED=new Set('), b = code.indexOf('window.__exp7Vault={seal:vaultSeal');
  C.ok('the shell text of budgetKv can be taken out whole', a > 0 && b > a);
  const mkDb = store => ({ close() {}, transaction() { const tx = { objectStore: () => ({ get: k => { const q = {}; setTimeout(() => { q.result = store.has(k) ? store.get(k) : undefined; q.onsuccess && q.onsuccess(); tx.oncomplete && tx.oncomplete(); }, 0); return q; },
    put: (v, k) => { const q = {}; setTimeout(() => { store.set(k, v); q.onsuccess && q.onsuccess(); tx.oncomplete && tx.oncomplete(); }, 0); return q; } }) }; return tx; } });
  const store = new Map();
  const kvSrc = code.slice(a, b);
  const mod = new Function('Exp7Codec', 'Exp7Fail', 'budgetDb', kvSrc + '; return { budgetKv, bsUnstored };')(K, F, async () => mkDb(store));
  const legacyRec = rec0(); store.set('atlasState', legacyRec); store.set('state', legacyRec);
  F.clear(); const got = await mod.budgetKv('get', 'atlasState');
  C.ok('budgetKv reads a legacy structured-clone record as it is, and a read writes nothing (the store still holds the legacy object)', got === legacyRec && store.get('atlasState') === legacyRec && store.get('state') === legacyRec && F.records().length === 0);
  await mod.budgetKv('put', 'atlasState', got);
  const nowStored = store.get('atlasState'), reread = await mod.budgetKv('get', 'atlasState');
  C.ok('the next ordinary save writes it as E7C2 bytes, and it reads back identical; the other key (state) is not touched by it', S.isE7C2(nowStored) && eq(reread, legacyRec) && store.get('state') === legacyRec);
  store.set('state', K.encode('exp7-store/state', Object.keys(legacyRec).map(k => [k, legacyRec[k]])));
  const gotE1 = await mod.budgetKv('get', 'state');
  C.ok('budgetKv reads an E7C1 record (1.8.185 opt-in) and leaves it E7C1 until a save', eq(gotE1, legacyRec) && S.isE7C1(store.get('state')));
  F.clear(); const before = store.get('atlasState');
  let err = null; try { await mod.budgetKv('put', 'atlasState', { atlas: { f() {} } }); } catch (e) { err = e; }
  C.ok('a save E7C2 cannot encode rejects loudly (recorded, an error naming the save) and the stored record is as it was: nothing written in JSON or as the record', !!err && /could not be written as E7C2/.test(err.message) && store.get('atlasState') === before && recs().some(x => /^DATA_MISSING codec:exp7-store\/atlasState/.test(x)), String(err && err.message));
  F.clear(); err = null; try { await mod.budgetKv('put', 'state', [1]); } catch (e) { err = e; }
  C.ok('the same for a value that is not a record (state): rejected, recorded, state still the E7C1 record', !!err && S.isE7C1(store.get('state')) && recs().some(x => /only a record/.test(x)));
  F.clear(); const dmg = S.pack('atlasState', legacyRec).slice(); dmg[offsets(dmg).starts[0]] = 99; store.set('atlasState', dmg); err = null;
  try { await mod.budgetKv('get', 'atlasState'); } catch (e) { err = e; }
  C.ok('budgetKv rejects a stored record that does not read whole (one entry damaged): an error, never part of a budget', !!err && /did not read whole/.test(err.message));
  await mod.budgetKv('put', 'other', { x: 1 });
  C.ok('a key that is not Budget atlasState or state is stored as given (no codec for it)', store.get('other') && store.get('other').x === 1 && !S.isCoded(store.get('other')));
  return C;
}
