/* Layer codec (exp7-platform 1.8.186): Exp7Codec (E7C1) for stored data, the default and only write format.
 * 1.8.185 had it behind an opt-in (localStorage 'exp7.storage.codec'); Matthew, 2026-12-13: "let's not make the compact optional".
 * - there is no flag: stored has no on / optIn / force / FLAG, and the lean has no 'exp7.storage.codec' anywhere;
 * - pack and body always give E7C1 bytes; ints past 2^53 (BigInt, exact) and floats past 2^53 survive; the bytes are read
 *   back before they are given;
 * - a value E7C1 can't hold (a function, a non-record) is FAIL, recorded (DATA_MISSING, codec:exp7-store/NAME): the save of
 *   that record is rejected, never written as JSON or as the record itself;
 * - reading sniffs: E7C1 bytes (Uint8Array or ArrayBuffer) by their magic, anything else as stored (legacy records, JSON text);
 * - a legacy record is not converted by reading; the app's next ordinary save writes it as E7C1 (tested through the real
 *   budgetKv and budgetpkg idbPut text on a fake IndexedDB), and nothing rewrites records on its own;
 * - partial corruption: one damaged entry is skipped and recorded, the other keys read; Budget's readers treat any skip as an
 *   error, never part of a budget.
 * Made-up data. Node has no IndexedDB: the real IndexedDB round trip is in tools/bench/chrome-exec.mjs (headless Chrome). */
import { Checks } from './lib/check.mjs';

export async function layerCodec(load) {
  const C = Checks('codec'), W = await load(), F = W.Exp7Fail, K = W.Exp7Codec, S = K && K.stored;
  C.ok('the lean has Exp7Codec.stored (pack, unpack, body, read, isE7C1, stats) and no opt-in (no on, optIn, force, FLAG)', !!S && ['pack', 'unpack', 'body', 'read', 'isE7C1', 'stats'].every(k => typeof S[k] === 'function') && ['on', 'optIn', 'force', 'FLAG'].every(k => !(k in S)));
  const code = W.__blocks.map(b => b.code).join('\n');
  const pkgEl = W.__blocks.find(b => b.id === 'budgetpkg'), pkg = pkgEl ? Buffer.from(pkgEl.code.trim(), 'base64').toString('utf8') : '';
  C.ok("nothing in the lean or Budget's page reads or writes localStorage 'exp7.storage.codec'", !/exp7\.storage\.codec/.test(code) && !/exp7\.storage\.codec/.test(pkg) && !/optIn|stored\.force|stored\.on\(/.test(code + pkg));
  const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
  const rec0 = () => ({ atlas: { format: 'jeditor-atlas', rev: 4, items: { a: { name: 'Rent', values: { amount: 1200.5 } }, b: { name: 'Ünïcode ✓', values: { amount: -0.25 } } } }, at: 1765000000000, viewsModule: 'exp7-views@1', presentation: null });
  F.clear();
  const big = BigInt(2) ** BigInt(60) + BigInt(1), neg = -(BigInt(2) ** BigInt(70)), fl = 2 ** 53 + 2;
  const r2 = Object.assign(rec0(), { ids: [big, neg, 9007199254740993n], floats: [fl, 1e300, -0], nested: { deep: [[1, [2, { x: null, y: true }]]] } });
  const u = S.pack('atlasState', r2), back = S.unpack('atlasState', u);
  C.ok('default: pack gives E7C1 bytes (schema exp7-store/atlasState), no setting needed', Object.prototype.toString.call(u) === '[object Uint8Array]' && S.isE7C1(u) && new TextDecoder().decode(u.subarray(6, 6 + 'exp7-store/atlasState'.length)) === 'exp7-store/atlasState');
  const eq = (a, b) => { if (typeof a === 'bigint' || typeof b === 'bigint') return typeof a === typeof b && a === b; if (typeof a === 'number') return typeof b === 'number' && Object.is(a, b); if (a === null || typeof a !== 'object') return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => eq(a[k], b[k])); };
  C.ok('round trip: every key back, ints past 2^53 and 2^63 exact (BigInt), a float past 2^53 exact, -0 kept, unicode', back !== F.FAIL && back.e7c1 && back.skipped.length === 0 && eq(back.value, r2) && back.value.ids[0] === big && back.value.floats[0] === fl && F.records().length === 0, JSON.stringify(recs()));
  C.ok('an ArrayBuffer (as some IndexedDB reads give) reads the same', eq(S.unpack('atlasState', u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)).value, r2));
  /* legacy reads, and written back as E7C1 */
  const legacy = rec0(), lb = S.unpack('atlasState', legacy);
  C.ok('a legacy record (structured clone, stored before) is given back as stored, untouched (no conversion on reading)', lb.value === legacy && lb.e7c1 === false && lb.skipped.length === 0);
  const jt = S.read('exp7-budget-backup/2', new TextEncoder().encode(JSON.stringify({ format: 'exp7-budget-backup/2', atlas: legacy.atlas })));
  C.ok('a legacy sealed plaintext (JSON text) still reads', jt !== F.FAIL && jt.e7c1 === false && jt.value.atlas.items.a.name === 'Rent');
  const again = S.pack('atlasState', lb.value), againBack = S.unpack('atlasState', again);
  C.ok('a legacy record read and saved again is written as E7C1 and reads back the same', S.isE7C1(again) && againBack.e7c1 && eq(againBack.value, legacy));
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
  /* what E7C1 can't hold: loud, never JSON, never the record as it was */
  F.clear(); const odd = { a: 1, f: function () {} }, po = S.pack('atlasState', odd);
  C.ok("a record with a value E7C1 can't hold is FAIL, recorded (not written in any other form)", po === F.FAIL && !S.isE7C1(po) && recs().some(x => /^DATA_MISSING codec:exp7-store\/atlasState/.test(x) && /not written/.test(x)), JSON.stringify(recs()));
  F.clear(); const arr = [1, 2];
  C.ok('only a record is packed: a list is FAIL, recorded', S.pack('atlasState', arr) === F.FAIL && recs().some(x => /only a record/.test(x)));
  F.clear(); const bf = S.body('exp7-budget-backup/2', { a: 1, f: function () {} });
  C.ok("a sealed plaintext E7C1 can't hold is FAIL, recorded, and is not JSON text", bf === F.FAIL && typeof bf !== 'string' && recs().some(x => /^DATA_MISSING codec:exp7-budget-backup\/2/.test(x) && /not written/.test(x)), JSON.stringify(recs()));
  const st = S.stats(); C.ok('stats count packed, failed, unpacked and legacy reads', st.packed > 0 && st.failed >= 3 && st.unpacked > 0 && st.legacy > 0 && !('kept' in st), JSON.stringify(st));
  /* sealed plaintext */
  F.clear(); const bo = { format: 'exp7-budget-backup/2', savedAt: '2026-12-13T00:00:00Z', atlas: r2.atlas, proposals: [], ids: [big] };
  const bb = S.body('exp7-budget-backup/2', bo), br = S.read('exp7-budget-backup/2', bb);
  C.ok('a sealed plaintext is E7C1 bytes by default and reads back whole (an int past 2^53 exact)', S.isE7C1(bb) && br !== F.FAIL && br.e7c1 && eq(br.value, bo) && F.records().length === 0);
  F.clear(); const gb = S.read('exp7-budget-backup/2', new TextEncoder().encode('{not json'));
  C.ok('a plaintext that is neither E7C1 nor JSON fails, recorded', gb === F.FAIL && recs().some(x => /the JSON did not parse/.test(x)));
  /* wiring (the text) */
  const shellOk = /const q=op==="get"\?st\.get\(k\):st\.put\(pk,k\)/.test(code) && /pk===Exp7Fail\.FAIL\)\{d\.close\(\);rej\(/.test(code) && /const u=bsUnstored\(k,r\);if\(u\.why\)rej/.test(code) && /bsUnstored\("atlasState",g\.result\)/.test(code)
    && (code.match(/remote=bsRead\(await bsOpen\(/g) || []).length === 2 && /plain===Exp7Fail\.FAIL\)throw new Error\(/.test(code) && /const sealed=await bsSeal\(plain\)/.test(code) && !/JSON\.parse\(await bsOpen\(/.test(code);
  C.ok('the shell: budgetKv packs atlasState and state and rejects a save that does not encode, reads either form (an error when E7C1 does not read whole), dbAtlas reads either, bsPush seals the E7C1 body or throws, both openers use bsRead', shellOk);
  C.ok('budgetpkg: idbPut packs atlasState and state, rejects a save that does not encode or has no codec, idbGet reads either form and rejects one that does not read whole', /pk = window\.Exp7Codec\.stored\.pack\(k, v\);/.test(pkg) && /pk === window\.Exp7Fail\.FAIL\) \{ rej\(/.test(pkg) && /if \(!window\.Exp7Codec\) \{ rej\(/.test(pkg) && /var u = unstored\(k, g\.result\); if \(u\.why\) rej\(new Error\(u\.why\)\)/.test(pkg), pkg ? 'budgetpkg read' : 'budgetpkg not found');
  /* behaviour of the real shell text on a fake IndexedDB: legacy read, rewritten as E7C1 only by a save, loud failure */
  const a = code.indexOf('const BS_STORED=new Set('), b = code.indexOf('window.__exp7Vault={seal:vaultSeal');
  C.ok('the shell text of budgetKv can be taken out whole', a > 0 && b > a);
  const mkDb = store => ({ close() {}, transaction() { const tx = { objectStore: () => ({ get: k => { const q = {}; setTimeout(() => { q.result = store.has(k) ? store.get(k) : undefined; q.onsuccess && q.onsuccess(); tx.oncomplete && tx.oncomplete(); }, 0); return q; },
    put: (v, k) => { const q = {}; setTimeout(() => { store.set(k, v); q.onsuccess && q.onsuccess(); tx.oncomplete && tx.oncomplete(); }, 0); return q; } }) }; return tx; } });
  const store = new Map(), writes = [];
  const kvSrc = code.slice(a, b).replace(/^[\s\S]*?(?=async function budgetKv)/, m => m); /* BS_STORED, bsUnstored, budgetKv */
  const mod = new Function('Exp7Codec', 'Exp7Fail', 'budgetDb', kvSrc + '; return { budgetKv, bsUnstored };')(K, F, async () => { const d = mkDb(store); return d; });
  const legacyRec = rec0(); store.set('atlasState', legacyRec); store.set('state', legacyRec);
  F.clear(); const got = await mod.budgetKv('get', 'atlasState');
  C.ok('budgetKv reads a legacy structured-clone record as it is, and a read writes nothing (the store still holds the legacy object)', got === legacyRec && store.get('atlasState') === legacyRec && store.get('state') === legacyRec && F.records().length === 0);
  await mod.budgetKv('put', 'atlasState', got);
  const nowStored = store.get('atlasState'), reread = await mod.budgetKv('get', 'atlasState');
  C.ok('the next ordinary save writes it as E7C1 bytes, and it reads back identical; the other key (state) is not touched by it', S.isE7C1(nowStored) && eq(reread, legacyRec) && store.get('state') === legacyRec);
  F.clear(); const before = store.get('atlasState');
  let err = null; try { await mod.budgetKv('put', 'atlasState', { atlas: { f() {} } }); } catch (e) { err = e; }
  C.ok('a save E7C1 cannot encode rejects loudly (recorded, an error naming the save) and the stored record is as it was: nothing written in JSON or as the record', !!err && /could not be written as E7C1/.test(err.message) && store.get('atlasState') === before && recs().some(x => /^DATA_MISSING codec:exp7-store\/atlasState/.test(x)), String(err && err.message));
  F.clear(); err = null; try { await mod.budgetKv('put', 'state', [1]); } catch (e) { err = e; }
  C.ok('the same for a value that is not a record (state): rejected, recorded, state still the legacy record', !!err && store.get('state') === legacyRec && recs().some(x => /only a record/.test(x)));
  await mod.budgetKv('put', 'other', { x: 1 });
  C.ok('a key that is not Budget atlasState or state is stored as given (no codec for it)', store.get('other') && store.get('other').x === 1 && !S.isE7C1(store.get('other')));
  return C;
}
