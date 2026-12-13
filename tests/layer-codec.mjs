/* Layer codec (exp7-platform 1.8.182, follow-up step 3): Exp7Codec (E7C1) for stored data, behind an opt-in.
 * - off by default (and wherever localStorage is refused, as in the null-origin data: viewer): pack gives the record as it was
 *   given, body gives JSON text: nothing changes in how data is stored;
 * - opted in (localStorage 'exp7.storage.codec' = 'E7C1', or force(true) for a page): a record round-trips through E7C1 bytes
 *   with ints past 2^53 (BigInt, exact) and floats past 2^53 exact; the bytes are read back before they are given, and a
 *   value E7C1 can't hold keeps the whole record as before, recorded;
 * - reading sniffs: E7C1 bytes (Uint8Array or ArrayBuffer) by their magic, anything else as stored (legacy records, JSON text);
 * - partial corruption: one damaged entry is skipped and recorded (DATA_MISSING, codec:exp7-store/NAME), the other keys read;
 *   Budget's readers (budgetpkg idbGet, the shell's budgetKv and dbAtlas, bsRead) treat any skip as an error, never part of
 *   a budget;
 * - the shell's IndexedDB writes, bsSeal and its openers, and budgetpkg's idbGet/idbPut go through Exp7Codec.stored.
 * Made-up data. Node has no IndexedDB: the real IndexedDB round trip is in tools/bench/chrome-exec.mjs (headless Chrome). */
import { Checks } from './lib/check.mjs';

export async function layerCodec(load) {
  const C = Checks('codec'), W = await load(), F = W.Exp7Fail, K = W.Exp7Codec, S = K && K.stored;
  C.ok('the lean has Exp7Codec.stored (pack, unpack, body, read, optIn, force)', !!S && ['pack', 'unpack', 'body', 'read', 'optIn', 'force', 'isE7C1', 'on'].every(k => typeof S[k] === 'function'));
  const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
  const rec0 = () => ({ atlas: { format: 'jeditor-atlas', rev: 4, items: { a: { name: 'Rent', values: { amount: 1200.5 } }, b: { name: 'Ünïcode ✓', values: { amount: -0.25 } } } }, at: 1765000000000, viewsModule: 'exp7-views@1', presentation: null });
  S.force(null);
  C.ok('off by default (no localStorage here): on() is false', S.on() === false);
  const r = rec0();
  C.ok('off: pack gives the record itself (stored as before), body gives JSON text', S.pack('atlasState', r) === r && S.body('exp7-budget-backup/2', r) === JSON.stringify(r));
  /* the opt-in flag */
  const LS0 = W.localStorage, mem = new Map(); W.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const in1 = S.optIn(true), on1 = S.on(), flag = mem.get('exp7.storage.codec'), in2 = S.optIn(false), on2 = S.on();
  C.ok('optIn(true) sets localStorage exp7.storage.codec = E7C1 and turns it on; optIn(false) takes it away', in1 && on1 && flag === 'E7C1' && in2 && !on2 && !mem.has('exp7.storage.codec'));
  W.localStorage = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() { throw new Error('SecurityError'); } };
  C.ok('a page that refuses localStorage (the null-origin data: viewer) stays off, and optIn says it did not take', S.on() === false && S.optIn(true) === false && S.on() === false);
  W.localStorage = LS0;
  /* opted in */
  S.force(true); F.clear();
  const big = BigInt(2) ** BigInt(60) + BigInt(1), neg = -(BigInt(2) ** BigInt(70)), fl = 2 ** 53 + 2;
  const r2 = Object.assign(rec0(), { ids: [big, neg, 9007199254740993n], floats: [fl, 1e300, -0], nested: { deep: [[1, [2, { x: null, y: true }]]] } });
  const u = S.pack('atlasState', r2), back = S.unpack('atlasState', u);
  C.ok('opted in: pack gives E7C1 bytes (schema exp7-store/atlasState)', Object.prototype.toString.call(u) === '[object Uint8Array]' && S.isE7C1(u) && new TextDecoder().decode(u.subarray(6, 6 + 'exp7-store/atlasState'.length)) === 'exp7-store/atlasState');
  const eq = (a, b) => { if (typeof a === 'bigint' || typeof b === 'bigint') return typeof a === typeof b && a === b; if (typeof a === 'number') return typeof b === 'number' && Object.is(a, b); if (a === null || typeof a !== 'object') return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => eq(a[k], b[k])); };
  C.ok('round trip: every key back, ints past 2^53 and 2^63 exact (BigInt), a float past 2^53 exact, -0 kept, unicode', back !== F.FAIL && back.e7c1 && back.skipped.length === 0 && eq(back.value, r2) && back.value.ids[0] === big && back.value.floats[0] === fl && F.records().length === 0, JSON.stringify(recs()));
  C.ok('an ArrayBuffer (as some IndexedDB reads give) reads the same', eq(S.unpack('atlasState', u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)).value, r2));
  /* legacy reads */
  const legacy = rec0(), lb = S.unpack('atlasState', legacy);
  C.ok('a legacy record (stored before) is given back as stored, untouched (no conversion on reading)', lb.value === legacy && lb.e7c1 === false && lb.skipped.length === 0);
  const jt = S.read('exp7-budget-backup/2', new TextEncoder().encode(JSON.stringify({ format: 'exp7-budget-backup/2', atlas: legacy.atlas })));
  C.ok('a legacy sealed plaintext (JSON text) still reads', jt !== F.FAIL && jt.e7c1 === false && jt.value.atlas.items.a.name === 'Rent');
  /* partial corruption */
  F.clear();
  const pr = { first: 1, atlas: rec0().atlas, last: 'kept' }, pu = S.pack('state', pr).slice();
  let at = 4 + 2 + 'exp7-store/state'.length; const dv = new DataView(pu.buffer); const len0 = dv.getUint32(at, true); at += 4 + len0;
  pu[at + 4] = 99; /* entry 1's tag byte: an unknown tag */
  const pb = S.unpack('state', pu);
  C.ok('one damaged entry (an unknown tag) is skipped and recorded (DATA_MISSING, codec:exp7-store/state); the keys before and after it read', pb !== F.FAIL && pb.skipped.join() === '1' && pb.value.first === 1 && pb.value.last === 'kept' && !('atlas' in pb.value) && recs().some(x => /^DATA_MISSING codec:exp7-store\/state entry 1 skipped: unknown tag 99/.test(x)), JSON.stringify([pb.skipped, recs()]));
  F.clear(); const cut = S.unpack('state', u.slice(0, 3));
  C.ok('bytes that are not E7C1 (cut before the magic ends) are not taken for E7C1: given back as stored', cut.e7c1 === false);
  F.clear(); const other = S.unpack('state', u);
  C.ok('E7C1 of another schema fails, recorded (atlasState bytes read as state)', other === F.FAIL && recs().some(x => /^DATA_MISSING codec:exp7-store\/state .*schema "exp7-store\/atlasState"/.test(x)));
  /* what E7C1 can't hold */
  F.clear(); const odd = { a: 1, f: function () {} }, po = S.pack('atlasState', odd);
  C.ok('a record with a value E7C1 can\'t hold is stored as before, whole, and that is recorded', po === odd && recs().some(x => /could not hold every key/.test(x)), JSON.stringify(recs()));
  F.clear(); const arr = [1, 2];
  C.ok('only a record is packed: a list is stored as before, recorded', S.pack('atlasState', arr) === arr && recs().some(x => /only a record/.test(x)));
  /* sealed plaintext */
  F.clear(); const bo = { format: 'exp7-budget-backup/2', savedAt: '2026-12-13T00:00:00Z', atlas: r2.atlas, proposals: [], ids: [big] };
  const bb = S.body('exp7-budget-backup/2', bo), br = S.read('exp7-budget-backup/2', bb);
  C.ok('opted in: a sealed plaintext is E7C1 bytes and reads back whole (an int past 2^53 exact)', S.isE7C1(bb) && br !== F.FAIL && br.e7c1 && eq(br.value, bo) && F.records().length === 0);
  F.clear(); const gb = S.read('exp7-budget-backup/2', new TextEncoder().encode('{not json'));
  C.ok('a plaintext that is neither E7C1 nor JSON fails, recorded', gb === F.FAIL && recs().some(x => /the JSON did not parse/.test(x)));
  S.force(null);
  /* wiring */
  const code = W.__blocks.map(b => b.code).join('\n');
  const shellOk = /st\.put\(BS_STORED\.has\(k\)\?Exp7Codec\.stored\.pack\(k,v\):v,k\)/.test(code) && /const u=bsUnstored\(k,r\);if\(u\.why\)rej/.test(code) && /bsUnstored\("atlasState",g\.result\)/.test(code)
    && (code.match(/remote=bsRead\(await bsOpen\(/g) || []).length === 2 && /bsSeal\(Exp7Codec\.stored\.body\("exp7-budget-backup\/2",/.test(code) && !/JSON\.parse\(await bsOpen\(/.test(code);
  C.ok('the shell: budgetKv packs atlasState and state and reads either form (an error when E7C1 does not read whole), dbAtlas reads either, bsSeal seals Exp7Codec.stored.body, both openers use bsRead', shellOk);
  const pkgEl = W.__blocks.find(b => b.id === 'budgetpkg'), pkg = pkgEl ? Buffer.from(pkgEl.code.trim(), 'base64').toString('utf8') : '';
  C.ok('budgetpkg: idbPut packs atlasState and state, idbGet reads either form and rejects one that does not read whole', /window\.Exp7Codec\.stored\.pack\(k, v\)/.test(pkg) && /var u = unstored\(k, g\.result\); if \(u\.why\) rej\(new Error\(u\.why\)\)/.test(pkg), pkg ? 'budgetpkg read' : 'budgetpkg not found');
  return C;
}
