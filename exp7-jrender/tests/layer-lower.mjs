/* Layer lower (exp7-platform 1.8.181, phase 1 of the runtime upgrade: one computation engine).
 * - Exp7Lower.blueprint compiles JBlueprint score graphs to Exp7 circuit language source that loads with nothing left out,
 *   and its scorer gives the same score as JBlueprint.compile for every item, NaN where JBlueprint gives NaN: 300 made-up
 *   random graphs (every stage 1 node type, jfactor included) over made-up items with numbers, numeric strings, missing
 *   values and zeros;
 * - 1.8.185 (follow-up step 2): scoreBatch is the column form (lowc_NAME) through Exp7Exec tier 1; it, the map form item by
 *   item (scoreEach) and the asynchronous scoreColumns agree on every score, and on a batch of 3,000 (past SMALL);
 * - a graph that does not lower (a stage 2 node, a jfactor that needs another, a constant written with an exponent, a
 *   graph JBlueprint refuses) fails alone (CIRCUIT_INVALID, context lower:NAME) and the next graph still lowers;
 * - Exp7Lang in the lean has the bitwise and bit-vector built-ins (BitAnd, BitOr, BitXor, BitNot, PopCount, ShiftLeft,
 *   ShiftRight, ShiftRightLogical) and still says language 14 (an addition: every circuit that loaded before loads the same);
 * - the atlas runtime's passes are bounded: a blueprint that changes what it reads (a loop) stops after maxChain passes in
 *   a row, recorded once (CIRCUIT_FAILED, views.runtime:passes), and an outside change starts a new chain.
 * Made-up data only. */
import { Checks } from './lib/check.mjs';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const FIELDS = [{ id: 'cost' }, { id: 'fun', factor: true }, { id: 'comfort', factor: true }, { id: 'hours' }];
const JOYS = { happy: {}, calm: {} };
/* a random stage 1 graph: leaves, then ops over earlier nodes, sometimes a jfactor, then score.out */
function graph(r) {
  const nodes = [], edges = [], pick = a => a[Math.floor(r() * a.length)], id = () => 'n' + nodes.length;
  const leaf = () => { const t = pick(['data.const', 'item.value', 'item.factor', 'data.boardMax', 'joy.value', 'joy.jmax', 'data.actField', 'board.emit']), n = { id: id(), type: t, p: {} };
    if (t === 'data.const') n.p.value = pick([0, 1, 2.5, -3, 0.125, '4', 10]);
    if (t === 'item.value' || t === 'data.boardMax' || t === 'data.actField') n.p.field = pick(FIELDS).id;
    if (t === 'item.factor') n.p.field = pick(['fun', 'comfort']);
    if (t === 'joy.value' || t === 'joy.jmax') n.p.joy = pick(Object.keys(JOYS));
    nodes.push(n); return n.id; };
  const outs = []; for (let i = 0; i < 3 + Math.floor(r() * 3); i++) outs.push(leaf());
  let jfUsed = false;
  for (let i = 0; i < 2 + Math.floor(r() * 5); i++) {
    if (!jfUsed && r() < 0.25) { const n = { id: id(), type: 'jfactor.call', p: {} }; nodes.push(n); jfUsed = true;
      ['x', 'y', 'xMax', 'yMax'].forEach(q => { if (r() < 0.9) edges.push({ from: [pick(outs), 'out'], to: [n.id, q] }); }); outs.push(n.id); continue; }
    const t = pick(['op.add', 'op.sub', 'op.mul', 'op.div', 'op.min', 'op.max', 'op.clamp01']), n = { id: id(), type: t, p: {} }; nodes.push(n);
    (t === 'op.clamp01' ? ['a'] : ['a', 'b']).forEach(q => { if (r() < 0.95) edges.push({ from: [pick(outs), 'out'], to: [n.id, q] }); });
    outs.push(n.id);
  }
  const s = { id: id(), type: 'score.out', p: {} }; nodes.push(s); edges.push({ from: [outs[outs.length - 1], 'out'], to: [s.id, 'in'] });
  return { version: 1, nodes, edges };
}
function items(r) { const out = []; for (let i = 0; i < 6; i++) { const it = {}; FIELDS.forEach(f => { const x = r(); if (x < 0.15) return; it[f.id] = x < 0.25 ? String(Math.round(r() * 40)) : x < 0.3 ? 0 : Math.round(r() * 1000) / 8; }); out.push(it); } return out; }
const same = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

export async function layerLower(load) {
  const C = Checks('lower'), W = await load(), F = W.Exp7Fail, LO = W.Exp7Lower, JB = W.JBlueprint, L = W.Exp7Lang;
  await L.ready;
  C.ok('the lean has Exp7Lower', !!LO && typeof LO.blueprint === 'function' && typeof LO.scorer === 'function');
  const r = rng(178), ctx = { max: { cost: 400, fun: 90, comfort: 0, hours: '12' }, joy: (j, k, it) => (j === 'calm' && k === 'jmax' ? NaN : (k === 'value' ? 3 : 10) + (typeof it.fun === 'number' ? it.fun / 100 : 0)) };
  let lowered = 0, compared = 0, nan = 0, bad = [], refused = 0; const kept = [];
  for (let gi = 0; gi < 300; gi++) {
    const g = graph(r), its = items(r), c = JB.compile(g, FIELDS, { joys: JOYS });
    if (!c.ok) { refused++; continue; }
    F.clear(); const lo = F.context('test.lower', () => LO.blueprint('g' + gi, g, FIELDS, { joys: JOYS }), () => {});
    if (lo === F.FAIL) { bad.push('g' + gi + ' did not lower: ' + JSON.stringify(F.records())); continue; }
    lowered++;
    const want = c.scoreBatch(its, ctx), got = LO.scorer(lo).scoreBatch(its, ctx);
    kept.push({ lo, its, want, gi });
    its.forEach((it, i) => { compared++; if (Number.isNaN(want[i])) nan++; if (!same(want[i], got[i])) bad.push('g' + gi + ' item ' + i + ': JBlueprint ' + want[i] + ', Exp7Lang ' + got[i] + '\n' + lo.src); });
  }
  C.ok('300 random stage 1 graphs lower and load with nothing left out (' + lowered + ' lowered, ' + refused + ' JBlueprint refuses)', lowered > 200 && bad.filter(b => /did not lower/.test(b)).length === 0, bad.filter(b => /did not lower/.test(b)).slice(0, 2).join('\n'));
  C.ok('every lowered score equals JBlueprint\'s for every item, NaN where it gives NaN (' + compared + ' scores, ' + nan + ' NaN)', compared > 1000 && nan > 0 && bad.length === 0, bad.slice(0, 2).join('\n'));
  /* 1.8.185 (follow-up step 2): scoreBatch is the column form through Exp7Exec (tier 1); the map form one item at a time
     (scoreEach) and the asynchronous scoreColumns give the same, item for item */
  const E = W.Exp7Exec, r0 = E.stats().routes[1]; let eachBad = [], colBad = [];
  for (const k of kept) {
    const sc = LO.scorer(k.lo), each = sc.scoreEach(k.its, ctx), cols = await sc.scoreColumns(k.its, ctx);
    k.its.forEach((it, i) => { if (!same(each[i], k.want[i])) eachBad.push('g' + k.gi + ' item ' + i); if (!same(cols[i], k.want[i])) colBad.push('g' + k.gi + ' item ' + i + ': ' + cols[i] + ' vs ' + k.want[i]); });
  }
  C.ok('the column form (scoreBatch, one Exp7Exec column request per function), the map form item by item and scoreColumns agree on all ' + compared + ' scores', eachBad.length === 0 && colBad.length === 0, eachBad.slice(0, 2).concat(colBad.slice(0, 2)).join('\n'));
  C.ok('scoreBatch went through Exp7Exec tier 1 (' + (E.stats().routes[1] - r0) + ' column requests)', E.stats().routes[1] - r0 >= kept.length * 2);
  { const k = kept.find(x => x.lo.jf.length > 0) || kept[0], many = []; for (let i = 0; i < 3000; i++) many.push(Object.assign({}, k.its[i % k.its.length], { cost: i % 7 === 0 ? undefined : i / 3 }));
    const sc = LO.scorer(k.lo), a = sc.scoreBatch(many, ctx), b = await sc.scoreColumns(many, ctx), cE = sc.scoreEach(many.slice(0, 300), ctx);
    C.ok('a batch of 3,000 (past Exp7Exec.SMALL, ' + E.SMALL + '): scoreColumns (the worker pool where the page has one; tier 1 here) gives what scoreBatch gives, and the map form agrees on the first 300' + (k.lo.jf.length ? ' (a graph with a jfactor)' : ''),
      a.length === 3000 && Array.from(b).every((v, i) => same(v, a[i])) && cE.every((v, i) => same(v, a[i])));
    C.ok('the synchronous batch past SMALL is counted (Exp7Exec.stats().syncBig) so a caller that could wait shows', E.stats().syncBig >= 1); }
  const one = (name, g) => { F.clear(); const v = F.context('test.lower', () => LO.blueprint(name, g, FIELDS, { joys: JOYS }), () => {}); return { v, rec: F.records() }; };
  const base = () => ({ version: 1, nodes: [{ id: 'a', type: 'data.const', p: { value: 2 } }, { id: 's', type: 'score.out', p: {} }], edges: [{ from: ['a', 'out'], to: ['s', 'in'] }] });
  const st2 = base(); st2.nodes.push({ id: 'm', type: 'mech.clamp', p: {} });
  const exp = base(); exp.nodes[0].p.value = 1e21;
  const nest = { version: 1, nodes: [{ id: 'a', type: 'data.const', p: { value: 1 } }, { id: 'j1', type: 'jfactor.call', p: {} }, { id: 'j2', type: 'jfactor.call', p: {} }, { id: 's', type: 'score.out', p: {} }],
    edges: [{ from: ['a', 'out'], to: ['j1', 'x'] }, { from: ['j1', 'out'], to: ['j2', 'x'] }, { from: ['j2', 'out'], to: ['s', 'in'] }] };
  const noOut = base(); noOut.nodes.pop(); noOut.edges.pop();
  const fails = [['a stage 2 node', st2, /stage 2|refuses/], ['a constant written with an exponent', exp, /plain finite/], ['a jfactor that needs another', nest, /another jfactor/], ['a graph JBlueprint refuses', noOut, /refuses/]].map(([why, g, re]) => {
    const o = one('bad', g); return [why, o.v === F.FAIL && o.rec.some(x => x.code === 'CIRCUIT_INVALID' && /^lower:bad/.test(x.context) === false ? x.context === 'test.lower' && re.test(x.detail) : x.code === 'CIRCUIT_INVALID' && re.test(x.detail)), JSON.stringify(o.rec)]; });
  fails.forEach(([why, ok, rec]) => C.ok('a graph with ' + why + ' fails alone (CIRCUIT_INVALID, saying why)', ok, rec));
  const after = one('good', base());
  C.ok('...and the next graph still lowers and scores', after.v !== F.FAIL && LO.scorer(after.v).score({}, {}) === 2, JSON.stringify(after.rec));
  /* bitwise built-ins through the lean's circuit-wasm */
  const bits = L.load('bits', 'Add4(A:int, B:int)<computes><decides>:int =\n  var C:int = 0\n  var S:int = 0\n  for (I := 0..3):\n    X := BitAnd(ShiftRight[A, I], 1)\n    Y := BitAnd(ShiftRight[B, I], 1)\n    set S = BitOr(S, ShiftLeft[BitXor(BitXor(X, Y), C), I])\n    set C = BitOr(BitAnd(X, Y), BitAnd(C, BitXor(X, Y)))\n  BitOr(S, ShiftLeft[C, 4])\nN(X:int)<computes>:int = PopCount(BitNot(X))\nU(X:int)<computes><decides>:int = ShiftRightLogical[X, 60]\nBad(X:int)<computes><decides>:int = ShiftLeft[X, 64]\n', [], [], []);
  let adds = 0; for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) if (L.score(bits, 'Add4', { A: a, B: b }, {}) === a + b) adds++;
  F.clear(); const sh = F.context('test.bits', () => L.score(bits, 'Bad', { X: 1 }, {}), () => {});
  C.ok('Exp7Lang has bitwise built-ins: a 4-bit ripple-carry adder of BitAnd, BitOr, BitXor and shifts adds all 256 pairs', bits !== F.FAIL && bits.invalid.length === 0 && adds === 256, JSON.stringify(bits.invalid));
  C.ok('...PopCount, BitNot and ShiftRightLogical give 64-bit answers, and a shift by 64 fails alone (SHIFT)', L.score(bits, 'N', { X: 0 }, {}) === 64 && L.score(bits, 'U', { X: -8 }, {}) === 15 && sh === F.FAIL && /SHIFT/.test(JSON.stringify(F.records())));
  C.ok('...and the language is main\'s 15, days of the calendar (the bitwise built-ins are an addition, no new version)', L.version() === 15);
  /* bounded passes */
  const atlas = { items: {}, components: {}, joys: { c: { id: 'c', value: 0 } }, clock: { on: false, joy: 'c', ms: 0 }, blueprints: { loop: { id: 'loop', name: 'loop', nodes: [{ id: 'm', type: 'math', p: { op: 'const', value: 1 } }, { id: 'j', type: 'joy', p: { joy: 'c' } }], wires: [{ from: ['m', 'out'], to: ['j', 'add'] }] } }, meta: {} };
  F.clear(); const fw = { JAtlasModel: W.JAtlasModel, JAtlasEval: W.JAtlasEval, Exp7Fail: F }, app = { innerHTML: '' };
  const fd = { body: { classList: { contains() { return false; } } }, getElementById: id => id === 'ja-atlas' ? { textContent: JSON.stringify(atlas) } : id === 'app' ? app : null, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
  W.JA_RUNTIME_FACTORY(fw, fd, setTimeout, () => 0, undefined);
  const J = fw.JAtlas, wait = ms => new Promise(x => setTimeout(x, ms));
  await wait(400); const p1 = J.passes, v1 = J.atlas.joys.c.value, r1 = F.records().filter(x => x.context === 'views.runtime:passes');
  await wait(200);
  C.ok('a blueprint loop stops after maxChain passes in a row (' + p1 + ' passes, the joy at ' + v1 + '), recorded once (CIRCUIT_FAILED, views.runtime:passes)', J.maxChain === 64 && p1 === J.maxChain + 1 && J.passes === p1 && J.capped === 1 && r1.length === 1 && r1[0].code === 'CIRCUIT_FAILED' && /loop/.test(r1[0].detail), JSON.stringify({ p1, passes: J.passes, capped: J.capped, r1 }));
  J.tick(); await wait(400);
  C.ok('...an outside change starts a new chain, bounded the same way', J.capped === 2 && J.passes === 2 * (J.maxChain + 1), JSON.stringify({ passes: J.passes, capped: J.capped }));
  return C;
}
