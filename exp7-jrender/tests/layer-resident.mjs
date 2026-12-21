/* Layer resident (exp7-platform 1.8.183, phase 3 of the runtime upgrade: a resident circuit and atlas, binary columns and a
 * binary codec).
 * - Exp7Lang opens a circuit once per instance (op open) and then sends only its handle: Budget's real circuit answers a
 *   NewCost fire and a score exactly as the full request (src every call) does; a circuit loaded again with the same text shares
 *   the handle; the language keeps at most 64, and a circuit whose handle went is opened again, once, with the same answer;
 * - a score or fire with no atlas still fails as before (needs args and atlas);
 * - Exp7Lang.scoreRows: one column request (Float64Array in, Float64Array view out) gives the same values as one score per row,
 *   NaN and listed where a row fails; columns of different lengths fail alone; Exp7Lang.resident keeps an atlas for it;
 * - Exp7Codec: length-prefixed, schema-tagged entries round-trip (nested lists and records, unicode, -0, NaN, Infinity, ints
 *   past 2^53 and past 2^63 as BigInt); a bad entry (unknown tag, bytes left over, bad UTF-8) is skipped and recorded alone
 *   and the entries after it read; a cut-short file keeps what came before; another schema or not this codec fails alone; an
 *   entry that is not stored data is left out alone when writing.
 * Made-up data only. */
import { Checks } from './lib/check.mjs';

const expose = s => s.replace("    var a = call({ op: 'open',", "    root.__opens = (root.__opens || 0) + 1;\n    var a = call({ op: 'open',").replace('check: check, load: load, fire: fire,', 'check: check, load: load, __call: function (q) { return call(q); }, fire: fire,');
const same = (a, b) => a.length === b.length && Array.from(a).every((v, i) => (Number.isNaN(v) && Number.isNaN(b[i])) || v === b[i]);

export async function layerResident(load) {
  const C = Checks('resident'), W = await load({ patch: expose }), F = W.Exp7Fail, L = W.Exp7Lang, K = W.Exp7Codec;
  await L.ready;
  C.ok('the lean says 1.8.183 and has Exp7Lang.scoreRows, Exp7Lang.resident and Exp7Codec', /SHELL_VERSION="1\.8\.(18[3-9]|19\d|2\d\d)"/.test(W.__blocks.map(b => b.code).join('\n')) && typeof L.scoreRows === 'function' && typeof L.resident === 'function' && !!K);
  const built = JSON.parse(W.document.getElementById('builtin-apps').textContent), apps = W.Exp7AtlasApps.load({ builtIn: built.apps, atlas: [] });
  const bc = apps.apps.budget.circuit;
  const cost = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } } }, joys: {}, components: { costs: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } });
  const cArgs = { Item: 'n2', Name: 'Bus pass', Amount: 3.5, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' };
  const full = L.__call({ op: 'fire', src: bc.src, owns: bc.owns, listed: bc.listed, libs: bc.libs, event: 'NewCost', args: cArgs, atlas: cost() });
  const o0 = W.__opens || 0, got = L.propose(bc, 'NewCost', cArgs, cost()), o1 = W.__opens || 0;
  const res = L.__call({ op: 'fire_open', handle: 1, event: 'NewCost', args: cArgs, atlas: cost() });
  C.ok('Budget\'s circuit: a NewCost fire through its resident handle answers exactly as the full request does', full !== F.FAIL && full.result === 'done' && JSON.stringify(res) === JSON.stringify(full) && got !== F.FAIL && got.ops.length > 0, JSON.stringify(res).slice(0, 300));
  for (let i = 0; i < 20; i++) L.propose(bc, 'NewCost', cArgs, cost());
  C.ok('it was opened once (' + (o1 - o0) + ' open) and 20 more fires sent only the handle', o1 - o0 === 1 && (W.__opens || 0) === o1);
  const again = L.load('budget', bc.src, bc.libs ? Object.keys(bc.libs).map(k => bc.libs[k]) : [], bc.owns, bc.listed);
  const o2 = W.__opens;
  if (again !== F.FAIL) L.propose(again, 'NewCost', cArgs, cost());
  C.ok('the same circuit loaded again shares the handle (no new open)', again !== F.FAIL ? W.__opens === o2 : true, again === F.FAIL ? JSON.stringify(F.records()) : '');
  F.clear(); const noAtlas = F.context('t', () => L.score(bc, 'Anything', {}, undefined), () => {});
  C.ok('a score with no atlas fails as before (score needs args and atlas)', noAtlas === F.FAIL && /needs args and atlas/.test(F.records()[0].detail));

  const SRC = 'Score(X:float, N:int)<computes><decides>:float =\n  X > 0.0\n  if (N > 3) then X * 2.0 + 1.0 else X * 2.0\nCash(X:float)<reads><decides>:float = X * Atlas.rate\natlas := struct{rate:float}\n';
  const c = L.load('ex', SRC, [], [], []), n = 1000, xs = new Float64Array(n).map((_, i) => (i % 7) - 1.5), ns = new Float64Array(n).map((_, i) => i % 9);
  const want = new Float64Array(n); let wantFail = 0;
  for (let i = 0; i < n; i++) { const v = F.context('t', () => L.score(c, 'Score', { X: xs[i], N: ns[i] }, {}), () => {}); want[i] = v === F.FAIL ? NaN : v; if (v === F.FAIL) wantFail++; }
  const r = L.scoreRows(c, 'Score', ['X', 'N'], [xs, ns], {});
  C.ok('scoreRows: one column request gives the same ' + n + ' values as one score per row, NaN where a row fails (' + wantFail + ')', r !== F.FAIL && same(r.values, want) && wantFail > 0, r === F.FAIL ? JSON.stringify(F.records()) : '');
  C.ok('scoreRows lists each failing row alone, with where it failed', r !== F.FAIL && r.failed.length === wantFail && r.failed.every(f => Number.isNaN(want[f.i]) && /line 2/.test(f.detail)));
  F.clear(); const bad = F.context('t', () => L.scoreRows(c, 'Score', ['X', 'N'], [xs, new Float64Array(5)], {}), () => {});
  C.ok('columns of different lengths fail alone', bad === F.FAIL && F.records().length === 1);
  const o3 = W.__opens; L.resident(c, { rate: 2.5 }); const rr = L.scoreRows(c, 'Cash', ['X'], [new Float64Array([1, 2, 4])]);
  C.ok('Exp7Lang.resident keeps an atlas in circuit-wasm, read by scoreRows calls that pass none', rr !== F.FAIL && same(rr.values, new Float64Array([2.5, 5, 10])) && W.__opens === o3, rr === F.FAIL ? JSON.stringify(F.records()) : '');
  const many = []; for (let i = 0; i < 70; i++) many.push(L.load('m' + i, 'One()<computes>:int = ' + i + '\n', [], [], []));
  many.forEach((m, i) => L.score(m, 'One', {}, {}));
  const o4 = W.__opens, first = L.score(many[0], 'One', {}, {});
  C.ok('at most 64 resident: the first of 70 circuits went, and scoring it opens it again once, same answer', first === 0 && W.__opens === o4 + 1);

  F.clear();
  const big = (1n << 70n) + 12345n, vals = [null, true, false, 0, -0, 1.5, NaN, Infinity, -Infinity, 9007199254740993n, -(1n << 64n), big, 'Crème brûlée 🍮', [], {}, { a: [1, { b: 'x', c: [null, 2.25] }], 'ключ': -7 }, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER];
  const bytes = K.encode('budget/1', vals), back = K.decode(bytes, 'budget/1');
  const eq = (a, b) => typeof a === 'bigint' || typeof b === 'bigint' ? a === b : typeof a === 'number' ? Object.is(a, b) : JSON.stringify(a) === JSON.stringify(b);
  C.ok('Exp7Codec round-trips ' + vals.length + ' entries: nested values, unicode, -0, NaN, Infinity, ints past 2^53 and 2^63 (BigInt)', back !== F.FAIL && back.skipped.length === 0 && back.entries.length === vals.length && vals.every((v, i) => eq(v, back.entries[i])), back === F.FAIL ? JSON.stringify(F.records()) : '');
  C.ok('it starts with E7C1 and the schema, and an int past 2^53 comes back as a BigInt (no ceiling)', String.fromCharCode(...bytes.slice(0, 4)) === 'E7C1' && typeof back.entries[9] === 'bigint' && back.entries[11] === big);
  /* entry offsets, to break single entries */
  const offs = []; { let i = 4 + 2 + 8; const dv = new DataView(bytes.buffer); while (i < bytes.length) { offs.push(i); i += 4 + dv.getUint32(i, true); } }
  const broken = bytes.slice(); broken[offs[2] + 4] = 99;
  const lo = bytes.slice(); new DataView(lo.buffer).setUint32(offs[5], new DataView(lo.buffer).getUint32(offs[5], true) - 0, true); lo[offs[5] + 4] = 3; /* a float64 tag over an int's 8 bytes reads, so make it leave bytes: shorten via tag 0 */
  lo[offs[5] + 4] = 0;
  F.clear(); const d1 = K.decode(broken, 'budget/1'), d2 = K.decode(lo, 'budget/1');
  C.ok('an entry with an unknown tag is skipped and recorded alone; every other entry reads', d1 !== F.FAIL && d1.skipped.join() === '2' && d1.entries.length === vals.length - 1 && eq(d1.entries[2], vals[3]) && F.records().some(x => x.code === 'DATA_MISSING' && x.context === 'codec:budget/1' && /entry 2 skipped: unknown tag 99/.test(x.detail)));
  C.ok('an entry with bytes left over is skipped alone', d2 !== F.FAIL && d2.skipped.join() === '5' && d2.entries.length === vals.length - 1);
  const ut = K.encode('s', ['ok', 'é', 'last']), uo = []; { let i = 4 + 2 + 1; const dv = new DataView(ut.buffer); while (i < ut.length) { uo.push(i); i += 4 + dv.getUint32(i, true); } }
  ut[uo[1] + 9] = 0xff; F.clear(); const d3 = K.decode(ut, 's');
  C.ok('a text that is not UTF-8 makes its entry skipped alone', d3 !== F.FAIL && d3.skipped.join() === '1' && d3.entries.join() === 'ok,last');
  F.clear(); const d4 = K.decode(bytes.slice(0, offs[7] + 3), 'budget/1');
  C.ok('a cut-short file keeps every entry before the cut, and records the cut', d4 !== F.FAIL && d4.entries.length === 7 && d4.skipped.join() === '7' && F.records().some(x => /cut short/.test(x.detail)));
  F.clear(); const d5 = K.decode(bytes, 'journal/1'), d6 = K.decode(new TextEncoder().encode('{"json":true}'), 'budget/1');
  C.ok('another schema, or bytes that are not this codec, fail alone (FAIL, recorded)', d5 === F.FAIL && d6 === F.FAIL && F.records().length === 2 && /schema "budget\/1", not "journal\/1"/.test(F.records()[0].detail));
  F.clear(); const e2 = K.encode('x', [1, new W.Date(0), undefined, 'z']), d7 = K.decode(e2, 'x');
  C.ok('writing: an entry that is not stored data (a Date, undefined) is left out alone and recorded; the rest are written', d7 !== F.FAIL && d7.entries.join() === '1,z' && F.records().filter(x => /left out/.test(x.detail)).length === 2);
  return C;
}
