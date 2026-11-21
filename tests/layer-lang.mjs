/* Layer lang: the Exp7 circuit language (exp7-platform docs/circuit-language.md), with failure built in as in Verse's <decides>.
 * The language is Rust compiled to WebAssembly (rust/lang, its own tests in rust/lang/tests); this layer checks the module the
 * lean embeds and the platform's host, Exp7Lang: strict fail and carry on at every level (a declaration, a rule, a score, an op,
 * the module itself), rollback, nesting in Exp7Fail contexts, and that nothing throws past the one WebAssembly boundary. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Checks, attempt } from './lib/check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WASM = path.resolve(HERE, '../rust/web/circuit.wasm');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

const DOC = `on paid(bill, amount) when amount > 0 {
  delta @joys.cash.value -= amount
  add @items[bill].notes "paid"
}
on pick(alt, opt) {
  @alts[alt].opts[opt]
  not @alts[alt].opts[opt].unavail?
  ref @alts[alt].pick = opt
}
on tick when @clock.on?, not @clock.paused? {
  j := @clock.joy
  delta @joys[j].value += 1
}
`;
const atlasOf = () => ({ joys: { cash: { value: 100 }, fun: { value: 3 } }, items: { i7: { notes: [] } },
  alts: { a1: { opts: { o1: { unavail: false }, o2: { unavail: true } } } }, clock: { on: true, paused: false, joy: 'fun' } });

export async function layerLang(load) {
  const C = Checks('lang');
  const W = await load(), L = W.Exp7Lang, F = W.Exp7Fail;

  /* the module the lean carries is the one built from rust/lang */
  const blk = W.__blocks.find(b => b.id === 'circuit-wasm'), host = (W.__blocks.find(b => b.key === 'circuit-lang') || {}).code || '';
  C.ok('the lean embeds circuit-wasm', !!blk && blk.enc === 'b91');
  C.ok('the embedded module is rust/web/circuit.wasm', !!blk && sha(W.JRender.b91ToBytes(blk.code)) === sha(fs.readFileSync(WASM)), blk && sha(W.JRender.b91ToBytes(blk.code)));
  C.ok('Exp7Lang starts', (await L.ready) === true && L.status() === 'ready' && L.version() === 1, L.status());
  C.ok('Exp7Fail knows CIRCUIT_INVALID and CIRCUIT_FAILED', F.CODES.indexOf('CIRCUIT_INVALID') >= 0 && F.CODES.indexOf('CIRCUIT_FAILED') >= 0);
  C.ok('circuit-lang: no throw', !/\bthrow\b/.test(host));
  C.ok('circuit-lang: one try, around the WebAssembly calls only', (host.match(/\btry\s*\{/g) || []).length === 1 && /try \{ \/\* the WebAssembly boundary[^\n]*\n\s*var p = x\.circuit_input[^\n]*\n\s*if \(p !== 0\)[^\n]*circuit_run[^\n]*\n\s*\} catch \(e\) \{ trap = e; \}/.test(host));
  C.ok('circuit-lang: no || defaults', !/(?:[^=!<>]=|\breturn)\s[^;\n]*\|\|/.test(host.replace(/\/\*[\s\S]*?\*\//g, '')));

  /* the doc's three rules */
  F.clear();
  const c = L.load('doc', DOC), a = atlasOf();
  C.ok('the doc circuit loads whole', c !== F.FAIL && c.invalid.length === 0 && c.decls.length === 3 && F.records().length === 0, JSON.stringify(c.invalid));
  let n = L.fire(c, 'paid', { bill: 'i7', amount: 12 }, a, L.apply(a));
  C.ok('paid: cash goes down and the note is added', n.done === 1 && a.joys.cash.value === 88 && a.items.i7.notes.join() === 'paid', JSON.stringify(a));
  n = L.fire(c, 'paid', { bill: 'i7', amount: 0 }, a, L.apply(a));
  C.ok('paid with no amount: when decides no, nothing changes and nothing is recorded', n.skipped === 1 && a.joys.cash.value === 88 && F.records().length === 0);
  n = L.fire(c, 'paid', { bill: 'i9', amount: 5 }, a, L.apply(a));
  C.ok('paid for a bill that is not there: the rule fails alone, cash is not taken (rollback)', n.failed === 1 && a.joys.cash.value === 88 && F.records().some(r => r.code === 'CIRCUIT_FAILED' && r.context === 'circuit:doc:paid:1' && /MISSING/.test(r.detail)), JSON.stringify(F.records()));
  F.clear();
  n = L.fire(c, 'pick', { alt: 'a1', opt: 'o2' }, a, L.apply(a));
  C.ok('pick an unavailable option: fails, no pick made', n.failed === 1 && !('pick' in a.alts.a1) && /NOT|FALSE/.test(F.records()[0].detail), JSON.stringify(F.records()));
  n = L.fire(c, 'pick', { alt: 'a1', opt: 'o1' }, a, L.apply(a));
  C.ok('pick an available option', n.done === 1 && a.alts.a1.pick === 'o1');
  L.fire(c, 'tick', {}, a, L.apply(a));
  C.ok('tick adds a joy', a.joys.fun.value === 4);
  a.clock.paused = true; n = L.fire(c, 'tick', {}, a, L.apply(a));
  C.ok('tick while paused is skipped', n.skipped === 1 && a.joys.fun.value === 4);
  delete a.clock.joy; a.clock.paused = false; F.clear(); n = L.fire(c, 'tick', {}, a, L.apply(a));
  C.ok('tick with no joy chosen: missing stays missing, the rule fails and nothing is filled in', n.failed === 1 && !('joy' in a.clock) && a.joys.fun.value === 4);

  /* a wrong declaration is left out alone; what calls it is left out too; the rest carries on */
  F.clear();
  const c2 = L.load('mixed', `fn bonus(x) <decides> = x > 10
score broken = @a +
score twice(x) = bonus[x] * 2
score uses = broken[] + 1
on go { set @out = twice[20] }
on go { delta @n += 1 }
`);
  const codes = c2.invalid.map(b => b.name + ':' + b.code).sort().join(' ');
  C.ok('a declaration that does not parse is left out, with what calls it', codes === 'broken:PARSE uses:CALLS_LEFT_OUT', codes);
  C.ok('each is recorded as CIRCUIT_INVALID in its circuit', F.records().length === 2 && F.records().every(r => r.code === 'CIRCUIT_INVALID' && r.context === 'circuit:mixed'));
  const a2 = { n: 1 }; F.clear();
  n = L.fire(c2, 'go', {}, a2, L.apply(a2));
  C.ok('the rest of the circuit carries on', n.done === 2 && a2.out === 40 && a2.n === 2, JSON.stringify(a2));
  const v = attempt(W, 'test:score', () => L.score(c2, 'twice', { x: 3 }, {}));
  C.ok('a score that fails as a <decides> call does: FAIL, recorded in the context around it', v.failed && v.records.length === 1 && v.records[0].code === 'CIRCUIT_FAILED' && v.records[0].context === 'test:score' && /FALSE/.test(v.records[0].detail), JSON.stringify(v.records));
  C.ok('a score that works gives its value', attempt(W, 'test:score', () => L.score(c2, 'twice', { x: 30 }, {})).value === 60);

  /* load-time checks: failable steps only inside failure contexts */
  const k = L.check('fn f(x) = @a.b\nfn g(x) = bonus[x]\nscore s = @a / 0\non e { if (@a.b > 1) { set @c = 1 } }\nfn ok(x) = x + 1\n');
  const kc = k.invalid.map(b => b.name + ':' + b.code).sort().join(' ');
  C.ok('a failable read or call outside a failure context is refused when the circuit loads', /f:FAILABLE_OUTSIDE/.test(kc) && /g:UNKNOWN_FUNCTION/.test(kc) && k.decls.some(d => d.name === 'ok'), kc);

  /* rollback inside a rule: what the body wrote before it failed is dropped; ops staged only on success */
  const c3 = L.load('rb', 'on e {\n  set @a = 5\n  delta @b += @a\n  @missing\n}\non e { set @c = 1 }\n');
  const a3 = { a: 1, b: 1 }; F.clear(); n = L.fire(c3, 'e', {}, a3, L.apply(a3));
  C.ok('a rule that fails after writing proposes nothing; the other rule still applies', n.failed === 1 && n.done === 1 && a3.a === 1 && a3.b === 1 && a3.c === 1, JSON.stringify(a3));

  /* nesting: rule contexts inside an outer Exp7Fail context hand their ops up, applied only if it succeeds */
  const a4 = atlasOf(); F.clear();
  F.context('test:outer', () => { L.fire(c, 'paid', { bill: 'i7', amount: 7 }, a4, L.apply(a4)); return F.with('DATA_MISSING', { detail: 'outer fails after the rule worked' }); }, () => {});
  C.ok('an outer context that fails drops the rule\'s ops', a4.joys.cash.value === 100 && a4.items.i7.notes.length === 0);
  F.context('test:outer', () => { L.fire(c, 'paid', { bill: 'i7', amount: 7 }, a4, L.apply(a4)); return true; }, () => {});
  C.ok('an outer context that works applies them', a4.joys.cash.value === 93 && a4.items.i7.notes.join() === 'paid');
  F.force('circuit:doc:paid:1'); F.clear(); n = L.fire(c, 'paid', { bill: 'i7', amount: 1 }, a4, L.apply(a4)); F.unforce();
  C.ok('a rule context can be forced to fail by a test, and fails alone', n.failed === 1 && a4.joys.cash.value === 93 && F.records()[0].code === 'FORCED');

  /* an op that no longer fits when it is applied is left out alone */
  const c5 = L.load('apply', 'on e { set @a = 1 }\non e { set @a.b = 2 }\non e { set @z = 3 }\n'), a5 = { a: { b: 0 } }; F.clear();
  L.fire(c5, 'e', {}, a5, L.apply(a5));
  C.ok('an op whose place an earlier op replaced is left out; the others apply', a5.a === 1 && a5.z === 3 && F.records().length === 1 && F.records()[0].context === 'circuit:apply', JSON.stringify([a5, F.records()]));

  /* faults (a wrong type, a bound) fail their rule alone and say so */
  const c6 = L.load('fault', 'fn deep(n) <decides> = deep[n + 1]\non e { set @a = deep[0] }\non e { delta @t += "x" }\non e { set @ok = 1 }\n'), a6 = { t: 1 }; F.clear();
  n = L.fire(c6, 'e', {}, a6, L.apply(a6));
  const det = F.records().map(r => r.detail).join(' | ');
  C.ok('a call nested past the bound and a wrong type each fail their rule as a fault; the rest carries on', n.failed === 2 && a6.ok === 1 && /fault at .*LIMIT/.test(det) && /fault at .*TYPE/.test(det), det);

  /* bound: a large atlas is still quick */
  const big = { items: {} }; for (let i = 0; i < 20000; i++) big.items['i' + i] = { amount: i, notes: [] };
  const c7 = L.load('big', 'score total = sum(for (x : keys(@items)) { @items[x].amount })\non pay(i) { delta @items[i].amount -= 2 }\n');
  let t0 = performance.now(); const tot = attempt(W, 'test:big', () => L.score(c7, 'total', {}, big)).value, t1 = performance.now();
  n = L.fire(c7, 'pay', { i: 'i5' }, big, L.apply(big)); const t2 = performance.now();
  C.ok('a 20,000-item atlas: a score over all of it and a rule on one item', tot === 199990000 && big.items.i5.amount === 3 && n.done === 1, tot);
  C.info('20,000-item atlas', 'score ' + Math.round(t1 - t0) + ' ms, fire ' + Math.round(t2 - t1) + ' ms (each includes passing the atlas in as JSON)');

  /* the module fails alone: a page with no circuit-wasm still loads; Exp7Lang fails each call */
  const Wn = await load({ patch: s => s.replace(/<script type="text\/plain" id="circuit-wasm"[^>]*>[\s\S]*?<\/script>\n/, '') }), Ln = Wn.Exp7Lang;
  C.ok('with no circuit-wasm, the rest of the page loads and Exp7Lang reports failed', (await Ln.ready) === false && Ln.status() === 'failed' && !!Wn.Exp7Fail && !!Wn.JRViews && Wn.Exp7Fail.records().some(r => r.code === 'CIRCUIT_FAILED'));
  const vn = attempt(Wn, 'test:none', () => Ln.load('x', 'score s = 1\n'));
  C.ok('and each call fails alone, recorded in its context', vn.failed && vn.records[0].code === 'CIRCUIT_FAILED' && /failed/.test(vn.records[0].detail));

  /* a trap at the WebAssembly boundary fails that one call; a fresh instance serves the next */
  const Wt = await load({ patch: s => s.replace('var n = x.circuit_run();', 'var n = root.__trap ? x.circuit_trap() : x.circuit_run();') }), Lt = Wt.Exp7Lang;
  await Lt.ready; Wt.__trap = true;
  const vt = attempt(Wt, 'test:trap', () => Lt.check('score s = 1\n'));
  C.ok('a trap fails its call, recorded, and nothing throws', vt.failed && /trapped/.test(vt.records[0].detail) && Lt.status() === 'loading');
  Wt.__trap = false; await new Promise(r => setTimeout(r, 50));
  C.ok('the next call is served by a fresh instance', Lt.status() === 'ready' && attempt(Wt, 'test:trap', () => Lt.check('score s = 1\n')).value.decls.length === 1);

  /* a request over the bound fails alone */
  const huge = 'x'.repeat(65 << 20), vh = attempt(W, 'test:huge', () => L.score(c, 'none', { s: huge }, {}));
  C.ok('a request over 64 MiB fails alone', vh.failed && /64 MiB/.test(vh.records[0].detail));
  return C;
}
