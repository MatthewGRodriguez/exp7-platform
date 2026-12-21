/* Layer lang: the Exp7 circuit language (exp7-platform docs/circuit-language.md), with failure built in as in Verse's <decides>,
 * version 7: Verse's surface syntax (phase V1), Verse's declarations, effects and Event.Subscribe (phase V2), Verse's state:
 * Atlas, var, set, options, map{} and tuples (phase V3), Verse's types: int and float apart, typed lists, maps and options,
 * structs and enums, the Atlas's shape (phase V4) and the rest of Verse's control flow: indented and one-line blocks, case,
 * loop, break, return and defer (phase V5), Verse's concurrency: <suspends>, Sleep, spawn and Await, sync, race, rush and
 * branch on a clock of the request's own (phase V6) and Verse's modules: M<public> := module:, <public> and <internal>, M.F
 * and using { /circuit/M } across circuits (phase V7), with Exp7 stricter than official Verse about failing first and carrying on;
 * version 9: one owner for each part of the atlas, shared write functions that other circuits list (phase A1), and the
 * platform's Exp7AtlasApps, which checks apps kept as data and loads their circuits.
 * version 10: option fields, as Verse has them (phase O1); version 11: a set doesn't write over a map entry the circuit can't
 * read, Exp7Lang.propose, and Budget's own flows saved through Budget's circuit: a cash or owned entry (phase B1), then an
 * activity or cost with its repeat and time (phase B2); version 12: a Sum of a list of floats is a float even when the
 * list is empty, and a pay entry with its deductions (phase B3), then a debt with its level payment (phase B4), then the
 * whole schedule editor (phase B5, language 13), then the day record (phase B6), then alternatives (phase B7), then
 * requirements (phase B8, language 14: -= takes entries out of a map on the Atlas), the plan switch (phase B9), then a new
 * alternative from the alternatives panel (phase B10), an activity or cost added from a day in the views (phase B11), and
 * the views' occurrence form, changing or recording one occurrence or this and later ones (phase B12), and the views' pay,
 * debt and cash form (phase B13), then the boards' own saves: a rename, Remove, the debt a payment pays, and resources (phase
 * B14), then the boards' remaining saves: the sign, Set values, a new item category and a choice taken off (phase B15),
 * then the calendar's saves: a day, a span or a repeat put on it, and Remove on the selected days (phase B16).
 * Version 15 (1.8.180): days of the calendar, Day, DayText, Weekday, MonthDay and MonthLength.
 * The language is Rust compiled to WebAssembly (rust/lang, its own tests in rust/lang/tests); this layer checks the module the
 * lean embeds and the platform's host, Exp7Lang: strict fail and carry on at every level (a declaration, a handler, a score, an op,
 * the module itself), rollback, nesting in Exp7Fail contexts, and that nothing throws past the one WebAssembly boundary. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Checks, attempt } from './lib/check.mjs';
import { homeOn } from './lib/home.mjs';
import { SCREEN_CASES } from './fixtures/screens.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WASM = path.resolve(HERE, '../rust/web/circuit.wasm');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const OLD148 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.148-saves.js'), 'utf8');
const OLD149 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.149-saves.js'), 'utf8');
const OLD150 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.150-saves.js'), 'utf8');
const OLD151 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.151-saves.js'), 'utf8');
const OLD152 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.152-saves.js'), 'utf8');
const OLD153 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.153-saves.js'), 'utf8');
const OLD154 = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.154-saves.js'), 'utf8');
const OLD155C = fs.readFileSync(path.join(HERE, 'fixtures', 'budget-1.8.155-calendar.js'), 'utf8');

/* the Atlas's shape: every circuit that reads or changes the Atlas declares the struct named atlas (phase V4) */
const SHAPE = `joy := struct{value:int}
item := struct{name:string, notes:[]string}
opt := struct{unavail:logic}
alt := struct{pick:string, opts:[string]opt}
clock := struct{on:logic, paused:logic, joy:string}
atlas := struct{joys:[string]joy, items:[string]item, alts:[string]alt, clock:clock}
`;
const DOC = `PayBill(Bill:string, Amount:int)<transacts><decides>:void = {
  if (Amount > 0) {
    set Atlas.joys["cash"].value -= Amount
    set Atlas.items[Bill].notes += array{"paid"}
  }
}
Paid.Subscribe(PayBill)
PickOption(Alt:string, Opt:string)<transacts><decides>:void = {
  Atlas.alts[Alt].opts[Opt]
  not Atlas.alts[Alt].opts[Opt].unavail?
  set Atlas.alts[Alt].pick = Opt
}
Pick.Subscribe(PickOption)
CountTick()<transacts><decides>:void = {
  if (Atlas.clock.on?, not Atlas.clock.paused?) {
    J := Atlas.clock.joy
    set Atlas.joys[J].value += 1
  }
}
Tick.Subscribe(CountTick)
` + SHAPE;
const atlasOf = () => ({ joys: { cash: { value: 100 }, fun: { value: 3 } }, items: { i7: { notes: [] } },
  alts: { a1: { opts: { o1: { unavail: false }, o2: { unavail: true } } } }, clock: { on: true, paused: false, joy: 'fun' } });
/* functions and subscriptions, leaving out the declared types */
const acts = c => c.decls.filter(d => d.kind === 'function' || d.kind === 'subscribe');
/* the top-level parts of a circuit's own atlas struct: what a fixture's app owns, in the checks from before phase A1 */
function ownParts(src) {
  const m = /^atlas := struct\{(.*)\}$/m.exec(src); if (!m) return [];
  const out = []; let depth = 0, cur = '';
  for (const ch of m[1] + ',') {
    if (ch === ',' && depth === 0) { out.push(cur.split(':')[0].trim()); cur = ''; continue; }
    if ('[({'.includes(ch)) depth++; if ('])}'.includes(ch)) depth--; cur += ch;
  }
  return out.filter(x => x);
}

export async function layerLang(load) {
  const C = Checks('lang');
  const W = await load(), L0 = W.Exp7Lang, F = W.Exp7Fail;
  /* the checks from before phase A1: each fixture's app owns every part of its own atlas and lists no other circuit's
   * write functions; the phase A1 checks below call Exp7Lang itself */
  const L = Object.assign({}, L0, { load: (n, s, u) => L0.load(n, s, u, ownParts(s), []), check: (s, u) => L0.check(s, u, ownParts(s), []) });

  /* the module the lean carries is the one built from rust/lang */
  const blk = W.__blocks.find(b => b.id === 'circuit-wasm'), host = (W.__blocks.find(b => b.key === 'circuit-lang') || {}).code || '';
  C.ok('the lean embeds circuit-wasm', !!blk && blk.enc === 'b91');
  C.ok('the embedded module is rust/web/circuit.wasm', !!blk && sha(W.JRender.b91ToBytes(blk.code)) === sha(fs.readFileSync(WASM)), blk && sha(W.JRender.b91ToBytes(blk.code)));
  C.ok('Exp7Lang starts (language version 15: days of the calendar)', (await L.ready) === true && L.status() === 'ready' && L.version() === 15, L.status());
  C.ok('Exp7Fail knows CIRCUIT_INVALID and CIRCUIT_FAILED', F.CODES.indexOf('CIRCUIT_INVALID') >= 0 && F.CODES.indexOf('CIRCUIT_FAILED') >= 0);
  C.ok('circuit-lang: no throw', !/\bthrow\b/.test(host));
  C.ok('circuit-lang: one try, around the WebAssembly calls only (1.8.183: the column buffer and the value buffer inside it too)', (host.match(/\btry\s*\{/g) || []).length === 1 && /try \{ \/\* the WebAssembly boundary[^\n]*\n\s*var cp = cols \? x\.circuit_cols[^\n]*\n\s*if \(cols && cp !== 0\)[^\n]*\n\s*var p = cp === 0 \? 0 : x\.circuit_input[^\n]*\n\s*if \(p !== 0\)[^\n]*circuit_run[^\n]*circuit_vals[^\n]*\n\s*\} catch \(e\) \{ trap = e; \}/.test(host));
  C.ok('circuit-lang: no || defaults', !/(?:[^=!<>]=|\breturn)\s[^;\n]*\|\|/.test(host.replace(/\/\*[\s\S]*?\*\//g, '')));

  /* language 15 (Exp7 1.8.180): days of the calendar. A day is an int, the days since 1970-01-01; Day and DayText can
   * fail (DATE), Weekday, MonthDay and MonthLength can't. Each is held against JavaScript's own calendar. */
  {
    F.clear();
    const cal = L.load('cal', 'D(S:string)<computes><decides>:int = Day[S]\nT(N:int)<computes><decides>:string = DayText[N]\nW(N:int)<computes>:int = Weekday(N)\nM(N:int)<computes>:int = MonthDay(N)\nLen(N:int)<computes>:int = MonthLength(N)\nFirst(Mo:string)<computes><decides>:int = Day["{Mo}-01"]\nBad()<computes>:int = Day["2026-01-01"]\nBad2()<computes><decides>:int = Day("2026-01-01")\n', []);
    C.ok('language 15: the calendar built-ins load; Day outside a failure context and Day with parentheses are refused', cal !== F.FAIL
      && cal.invalid.map(b => b.name + ':' + b.code).join() === 'Bad:FAILABLE_OUTSIDE,Bad2:CALL_BRACKETS', JSON.stringify(cal && cal.invalid));
    const at = atlasOf(), sc = (f, a) => L.score(cal, f, a, at), two = n => (n < 10 ? '0' : '') + n;
    let bad = [];
    for (let d = -800; d < 800; d += 1) {
      const js = new Date(Date.UTC(2026, 0, 1 + d)), txt = js.getUTCFullYear() + '-' + two(js.getUTCMonth() + 1) + '-' + two(js.getUTCDate()), n = Math.round(js.getTime() / 86400000);
      const len = new Date(Date.UTC(js.getUTCFullYear(), js.getUTCMonth() + 1, 0)).getUTCDate();
      if (sc('D', { S: txt }) !== n || sc('T', { N: n }) !== txt || sc('W', { N: n }) !== js.getUTCDay() || sc('M', { N: n }) !== js.getUTCDate() || sc('Len', { N: n }) !== len) bad.push(txt);
    }
    C.ok('language 15: Day, DayText, Weekday, MonthDay and MonthLength agree with JavaScript\'s calendar for every day from 2023-10-24 to 2028-03-10', bad.length === 0, bad.slice(0, 5).join());
    C.ok('language 15: Day["1970-01-01"] is 0, and a month YYYY-MM starts on Day["{M}-01"]', sc('D', { S: '1970-01-01' }) === 0 && sc('First', { Mo: '2028-02' }) === Math.round(Date.UTC(2028, 1, 1) / 86400000));
    bad = ['2026-02-29', '2026-1-01', '2026-01-01T00', '2026/01/01', ' 2026-01-01', '', '2026-13-01'].filter(x => sc('D', { S: x }) !== F.FAIL);
    C.ok('language 15: Day fails on text that isn\'t a day written YYYY-MM-DD, and DayText past 9999-12-31', bad.length === 0 && sc('T', { N: 2932897 }) === F.FAIL && sc('T', { N: 2932896 }) === '9999-12-31'
      && sc('First', { Mo: '2026-2' }) === F.FAIL, bad.join());
  }

  /* the doc's three handlers and their subscriptions */
  F.clear();
  const c = L.load('doc', DOC, []), a = atlasOf();
  C.ok('the doc circuit loads whole', c !== F.FAIL && c.invalid.length === 0 && acts(c).length === 6 && c.decls.length === 12 && F.records().length === 0, JSON.stringify(c.invalid));
  let n = L.fire(c, 'Paid', { Bill: 'i7', Amount: 12 }, a, L.apply(a));
  C.ok('paid: cash goes down and the note is added', n.done === 1 && a.joys.cash.value === 88 && a.items.i7.notes.join() === 'paid', JSON.stringify(a));
  n = L.fire(c, 'Paid', { Bill: 'i7', Amount: 0 }, a, L.apply(a));
  C.ok('paid with no amount: the if decides no, the handler works and changes nothing, nothing is recorded', n.done === 1 && n.failed === 0 && !('skipped' in n) && a.joys.cash.value === 88 && F.records().length === 0);
  n = L.fire(c, 'Paid', { Bill: 'i9', Amount: 5 }, a, L.apply(a));
  C.ok('paid for a bill that is not there: the handler fails alone, cash is not taken (rollback)', n.failed === 1 && a.joys.cash.value === 88 && F.records().some(r => r.code === 'CIRCUIT_FAILED' && r.context === 'circuit:doc:Paid:7' && /MISSING/.test(r.detail)), JSON.stringify(F.records()));
  F.clear();
  n = L.fire(c, 'Pick', { Alt: 'a1', Opt: 'o2' }, a, L.apply(a));
  C.ok('pick an unavailable option: fails, no pick made', n.failed === 1 && !('pick' in a.alts.a1) && /NOT|FALSE/.test(F.records()[0].detail), JSON.stringify(F.records()));
  n = L.fire(c, 'Pick', { Alt: 'a1', Opt: 'o1' }, a, L.apply(a));
  C.ok('pick an available option', n.done === 1 && a.alts.a1.pick === 'o1');
  L.fire(c, 'Tick', {}, a, L.apply(a));
  C.ok('tick adds a joy', a.joys.fun.value === 4);
  a.clock.paused = true; n = L.fire(c, 'Tick', {}, a, L.apply(a));
  C.ok('tick while paused: the if decides no and the handler proposes nothing', n.done === 1 && a.joys.fun.value === 4);
  delete a.clock.joy; a.clock.paused = false; F.clear(); n = L.fire(c, 'Tick', {}, a, L.apply(a));
  C.ok('tick with no joy chosen: missing stays missing, the handler fails and nothing is filled in', n.failed === 1 && !('joy' in a.clock) && a.joys.fun.value === 4);

  /* a wrong declaration is left out alone; what calls it is left out too; the rest carries on */
  F.clear();
  const c2 = L.load('mixed', `Bonus(X:int)<computes><decides>:int = X > 10
Broken()<reads><decides>:int = Atlas.a +
Twice(X:int)<computes><decides>:int = Bonus[X] * 2
Uses()<reads><decides>:int = Broken[] + 1
SetOut()<transacts><decides>:void = { set Atlas.out = Twice[20] }
Count()<transacts><decides>:void = { set Atlas.n += 1 }
Go.Subscribe(SetOut)
Go.Subscribe(Count)
atlas := struct{a:int, out:int, n:int}
`, []);
  const codes = c2.invalid.map(b => b.name + ':' + b.code).sort().join(' ');
  C.ok('a declaration that does not parse is left out, with what calls it', codes === 'Broken:PARSE Uses:CALLS_LEFT_OUT', codes);
  C.ok('each is recorded as CIRCUIT_INVALID in its circuit', F.records().length === 2 && F.records().every(r => r.code === 'CIRCUIT_INVALID' && r.context === 'circuit:mixed'));
  const a2 = { n: 1 }; F.clear();
  n = L.fire(c2, 'Go', {}, a2, L.apply(a2));
  C.ok('the rest of the circuit carries on', n.done === 2 && a2.out === 40 && a2.n === 2, JSON.stringify(a2));
  const v = attempt(W, 'test:score', () => L.score(c2, 'Twice', { X: 3 }, {}));
  C.ok('a score that fails as a <decides> call does: FAIL, recorded in the context around it', v.failed && v.records.length === 1 && v.records[0].code === 'CIRCUIT_FAILED' && v.records[0].context === 'test:score' && /FALSE/.test(v.records[0].detail), JSON.stringify(v.records));
  C.ok('a score that works gives its value', attempt(W, 'test:score', () => L.score(c2, 'Twice', { X: 30 }, {})).value === 60);

  /* load-time checks: failable steps only inside failure contexts */
  const k = L.check('F(X:int)<reads>:int = Atlas.a.b\nG(X:int)<reads>:int = Bonus[X]\nS()<reads>:rational = Atlas.a.b / 0\nH()<transacts><decides>:void = { if (Atlas.a.b > 1) { set Atlas.c = 1 } }\nE.Subscribe(H)\nOk(X:int)<computes>:int = X + 1\ninner := struct{b:int}\natlas := struct{a:inner, c:int}\n', []);
  const kc = k.invalid.map(b => b.name + ':' + b.code).sort().join(' ');
  C.ok('a failable read or call outside a failure context is refused when the circuit loads', /F:FAILABLE_OUTSIDE/.test(kc) && /G:UNKNOWN_FUNCTION/.test(kc) && k.decls.some(d => d.name === 'Ok'), kc);

  /* rollback inside a handler: what the body wrote before it failed is dropped; ops staged only on success */
  const c3 = L.load('rb', 'A()<transacts><decides>:void = {\n  set Atlas.a = 5\n  set Atlas.b += Atlas.a\n  Atlas.missing\n}\nB()<transacts><decides>:void = { set Atlas.c = 1 }\nE.Subscribe(A)\nE.Subscribe(B)\natlas := struct{a:int, b:int, c:int, missing:int}\n', []);
  const a3 = { a: 1, b: 1 }; F.clear(); n = L.fire(c3, 'E', {}, a3, L.apply(a3));
  C.ok('a handler that fails after writing proposes nothing; the other handler still applies', n.failed === 1 && n.done === 1 && a3.a === 1 && a3.b === 1 && a3.c === 1, JSON.stringify(a3));

  /* nesting: handler contexts inside an outer Exp7Fail context hand their ops up, applied only if it succeeds */
  const a4 = atlasOf(); F.clear();
  F.context('test:outer', () => { L.fire(c, 'Paid', { Bill: 'i7', Amount: 7 }, a4, L.apply(a4)); return F.with('DATA_MISSING', { detail: 'outer fails after the handler worked' }); }, () => {});
  C.ok('an outer context that fails drops the handler\'s ops', a4.joys.cash.value === 100 && a4.items.i7.notes.length === 0);
  F.context('test:outer', () => { L.fire(c, 'Paid', { Bill: 'i7', Amount: 7 }, a4, L.apply(a4)); return true; }, () => {});
  C.ok('an outer context that works applies them', a4.joys.cash.value === 93 && a4.items.i7.notes.join() === 'paid');
  F.force('circuit:doc:Paid:7'); F.clear(); n = L.fire(c, 'Paid', { Bill: 'i7', Amount: 1 }, a4, L.apply(a4)); F.unforce();
  C.ok('a handler context can be forced to fail by a test, and fails alone', n.failed === 1 && a4.joys.cash.value === 93 && F.records()[0].code === 'FORCED');

  /* an op that no longer fits when it is applied is left out alone */
  const c5 = L.load('apply', 'A()<transacts><decides>:void = { set Atlas.a = map{} }\nB()<transacts><decides>:void = { set Atlas.a["k"].b = 2 }\nZ()<transacts><decides>:void = { set Atlas.z = 3 }\nE.Subscribe(A)\nE.Subscribe(B)\nE.Subscribe(Z)\nw := struct{b:int}\natlas := struct{a:[string]w, z:int}\n', []), a5 = { a: { k: { b: 0 } } }; F.clear();
  L.fire(c5, 'E', {}, a5, L.apply(a5));
  C.ok('an op whose place an earlier op replaced is left out; the others apply', JSON.stringify(a5.a) === '{}' && a5.z === 3 && F.records().length === 1 && F.records()[0].context === 'circuit:apply', JSON.stringify([a5, F.records()]));

  /* faults (an int past 64 bits, a bound) fail their handler alone and say so */
  const c6 = L.load('fault', 'Deep(N:int)<computes><decides>:int = Deep[N + 1]\nA()<transacts><decides>:void = { set Atlas.a = Deep[0] }\nT()<transacts><decides>:void = { set Atlas.t = Atlas.t * 9223372036854775807 }\nOk()<transacts><decides>:void = { set Atlas.ok = 1 }\nE.Subscribe(A)\nE.Subscribe(T)\nE.Subscribe(Ok)\natlas := struct{a:int, t:int, ok:int}\n', []), a6 = { t: 2 }; F.clear();
  n = L.fire(c6, 'E', {}, a6, L.apply(a6));
  const det = F.records().map(r => r.detail).join(' | ');
  C.ok('a call nested past the bound and an int past 64 bits each fail their handler as a fault; the rest carries on', n.failed === 2 && a6.ok === 1 && a6.t === 2 && /fault at .*LIMIT/.test(det) && /fault at .*OVERFLOW/.test(det), det);

  /* V1, Verse's surface syntax, through the module the lean carries (its full tests are in rust/lang/tests) */
  F.clear();
  const c8 = L.load('v1', `<# made-up data #>
Label(N:int)<computes><decides>:string = "Total: {N * 2} \\{ok\\}"
Firsts()<computes><decides>:[]int = for (I -> X : array{3, 9, 4}, X <> 9) { I }
Big()<reads><decides>:int = first(X : Atlas.list, X > 2) { X }
Rounded()<computes><decides>:[]int = for (X := 0..3) { Round[X * 1.0 + 0.5] }
Old()<reads><decides>:int = len(Atlas.list) == 3
atlas := struct{list:[]int}
`, []);
  const inv8 = c8.invalid.map(b => b.name + ':' + b.code).join(' ');
  C.ok('V1: the old spelling just fails, with no hint, and the V1 declarations load', inv8 === 'Old:PARSE' && !/written|write|Length/.test(c8.invalid[0].detail) && acts(c8).length === 4, inv8 + ' ' + (c8.invalid[0] || {}).detail);
  const at8 = { list: [1, 2, 5, 7] }, sc = (nm, args) => attempt(W, 'test:v1', () => L.score(c8, nm, args || {}, at8));
  C.ok('V1: text with {X} in it', sc('Label', { N: 21 }).value === 'Total: 42 {ok}', JSON.stringify(sc('Label', { N: 21 })));
  C.ok('V1: array{}, <> and for (I -> X : L)', JSON.stringify(sc('Firsts').value) === '[0,2]');
  C.ok('V1: first(...) gives the first item that passes', sc('Big').value === 5);
  C.ok('V1: Round[] breaks ties to even', JSON.stringify(sc('Rounded').value) === '[0,2,2,4]', JSON.stringify(sc('Rounded').value));
  at8.list = [1]; const vb = sc('Big');
  C.ok('V1: first(...) with no item that passes fails, recorded in its context, and nothing is filled in', vb.failed && vb.records.length === 1 && /NONE/.test(vb.records[0].detail), JSON.stringify(vb.records));

  /* V2, Verse's declarations: effects checked at load, named parameters with no defaults, Event.Subscribe in place of rules */
  F.clear();
  const c9 = L.load('v2', `Scale(X:int, ?By:int)<computes>:int = X * By
Doubled()<computes>:int = Scale(4, ?By := 2)
Total()<reads><decides>:int = Atlas.joys["cash"].value
Pay(Amount:int)<transacts><decides>:void = { set Atlas.joys["cash"].value -= Amount }
Paid.Subscribe(Pay)
score Old = 1
on Paid(X) { set Atlas.a = X }
NoEffect(X:int):int = X
Peek()<computes><decides>:int = Atlas.joys["cash"].value
Missing()<computes>:int = Scale(1)
Paid.Subscribe(Total)
` + SHAPE, []);
  const inv9 = c9.invalid.map(b => b.name + ':' + b.code).join(' ');
  C.ok('V2: the old score and on just fail, with no hint', c9.invalid.length === 6 && c9.invalid.slice(0, 2).every(b => b.code === 'PARSE' && b.kind === '' && !/Subscribe|<|function|effect|write/.test(b.detail)), inv9 + ' ' + JSON.stringify(c9.invalid.slice(0, 2)));
  C.ok('V2: a function with no effect, one that reads the atlas as <computes>, a named parameter not given and a handler that is not <transacts> are each left out', inv9 === ':PARSE :PARSE NoEffect:EFFECT Peek:EFFECT Missing:ARITY Paid:EFFECT', inv9);
  C.ok('V2: each is recorded as CIRCUIT_INVALID, saying what it is', F.records().length === 6 && F.records().some(r => r.id === 'Peek' && /^function line 9, col \d+: EFFECT, Peek is <computes> and reads the Atlas$/.test(r.detail)), JSON.stringify(F.records().map(r => r.detail)));
  C.ok('V2: check lists functions with their effects and named parameters, and subscriptions', JSON.stringify(acts(c9).map(d => d.kind === 'subscribe' ? d.event + '.Subscribe(' + d.handler + ')' : d.name + ':' + d.effects.join('+') + ':' + d.named.join())) === '["Scale:computes:By","Doubled:computes:","Total:reads+decides:","Pay:transacts+decides:","Paid.Subscribe(Pay)"]', JSON.stringify(c9.decls));
  const at9 = atlasOf(), sc9 = (nm, args) => attempt(W, 'test:v2', () => L.score(c9, nm, args, at9));
  C.ok('V2: a named argument is given at the call', sc9('Doubled', {}).value === 8);
  C.ok('V2: run as a score, named parameters come by name from the arguments', sc9('Scale', { X: 3, By: 5 }).value === 15);
  const v9 = sc9('Scale', { X: 3 });
  C.ok('V2: a named parameter missing from the arguments fails, nothing fills it in', v9.failed && /ARG_MISSING, no value given for By/.test(v9.records[0].detail), JSON.stringify(v9.records));
  const t9 = sc9('Pay', { Amount: 1 });
  C.ok('V2: a <transacts> function is not run as a score', t9.failed && /UNKNOWN_SCORE, Pay is <transacts>/.test(t9.records[0].detail) && at9.joys.cash.value === 100, JSON.stringify(t9.records));
  n = L.fire(c9, 'Paid', { Amount: 10 }, at9, L.apply(at9));
  C.ok('V2: an event runs the <transacts> handler subscribed to it', n.done === 1 && n.failed === 0 && at9.joys.cash.value === 90, JSON.stringify(n));

  /* V3, Verse's state: Atlas read and changed with set, var, rollback of vars, options, map{} and tuples */
  F.clear();
  const c10 = L.load('v3', `Total(L:[]float)<computes>:float = { var T:float = 0.0; for (X : L) { set T += X }; T }
Back()<computes>:int = { var X:int = 1; if (set X = 5, X > 10) { 0 } else { X } }
Name(Id:string)<reads>:string = { O := option{Atlas.items[Id].name}; if (N := O?) { N } else { "none" } }
Pairs()<computes>:[]string = for (K -> V : map{"x" => 1, "y" => 2}) { "{K}={V}" }
Second()<computes>:string = { T := (3, "b"); T(1) }
Spend(Amount:int, Note:string)<transacts><decides>:void = {
  set Atlas.joys["cash"].value -= Amount
  set Atlas.items["i7"].notes += array{Note}
  set Atlas.alts["a1"].pick = "o1"
}
Spent.Subscribe(Spend)
OldRead()<reads><decides>:int = @joys.cash.value
OldOp()<transacts><decides>:void = { delta Atlas.joys["cash"].value += 1 }
NotVar(X:int)<computes>:int = { set X = 1; X }
` + SHAPE, []);
  const inv10 = c10.invalid.map(b => b.name + ':' + b.code).join(' ');
  C.ok('V3: the old @ read and the old ops just fail, with no hint; set on a name that is not a var is refused', inv10 === 'OldRead:PARSE OldOp:PARSE NotVar:NOT_VAR' && c10.invalid.slice(0, 2).every(b => !/Atlas|set |instead|use /.test(b.detail.replace('found Atlas', ''))), inv10 + ' ' + JSON.stringify(c10.invalid.map(b => b.detail)));
  const at10 = atlasOf(); at10.items.i7.name = 'Rent';
  const sc10 = (nm, args) => attempt(W, 'test:v3', () => L.score(c10, nm, args || {}, at10));
  C.ok('V3: a var changed with set += in a for', sc10('Total', { L: [1, 2, 3.5] }).value === 6.5);
  C.ok('V3: a failed if condition puts its var back', sc10('Back').value === 1);
  C.ok('V3: option{} and ? read what is there, and nothing fills in what is not', sc10('Name', { Id: 'i7' }).value === 'Rent' && sc10('Name', { Id: 'i9' }).value === 'none');
  C.ok('V3: for over a map{}, and a tuple\'s item', JSON.stringify(sc10('Pairs').value) === '["x=1","y=2"]' && sc10('Second').value === 'b');
  n = L.fire(c10, 'Spent', { Amount: 15, Note: 'lunch' }, at10, L.apply(at10));
  C.ok('V3: set on the Atlas proposes delta, add and set ops, and they apply', n.done === 1 && at10.joys.cash.value === 85 && at10.items.i7.notes.join() === 'lunch' && at10.alts.a1.pick === 'o1', JSON.stringify(at10));
  n = L.fire(c10, 'Spent', { Amount: 15, Note: 'lunch' }, at10, L.apply(at10));
  C.ok('V3: adding an item already in the list fails the handler, and nothing it did is applied', n.failed === 1 && at10.joys.cash.value === 85 && at10.items.i7.notes.join() === 'lunch' && F.records().some(r => /IN_LIST/.test(r.detail)), JSON.stringify([at10, F.records().map(r => r.detail)]));

  /* V4, Verse's types: int and float apart, structs and enums with no defaults, and the Atlas read as its declared shape */
  F.clear();
  const c11 = L.load('v4', `size := enum{small, large}
point := struct{x:float, y:float}
Make(X:float, S:size)<computes>:point = point{x := X, y := if (S = size.large) { 10.0 } else { 1.0 }}
Half(N:int)<computes><decides>:int = Floor[N / 2]
Price()<reads><decides>:int = Atlas.price
Store(N:int)<transacts><decides>:void = { set Atlas.price = N * 2 }
Saved.Subscribe(Store)
Mixed()<computes>:int = 1 + 1.0
NoDefault()<computes>:point = point{x := 1.0}
OldVar()<computes>:int = { var V := 1; V }
AsNum(X:int)<computes>:int = AsNumber(X)
atlas := struct{price:int}
`, []);
  const inv11 = c11.invalid.map(b => b.name + ':' + b.code).join(' ');
  C.ok('V4: mixing int and float, a struct with a field not given, an untyped var and a removed built-in are each left out, with no hint', inv11 === 'Mixed:TYPE NoDefault:FIELDS OldVar:PARSE AsNum:UNKNOWN_FUNCTION' && c11.invalid[0].detail === "+ can't take int and float" && c11.invalid[1].detail === "y isn't given", inv11 + ' ' + JSON.stringify(c11.invalid.map(b => b.detail)));
  C.ok('V4: check lists a struct with its typed fields and an enum with its values', JSON.stringify(c11.decls.filter(d => d.kind !== 'function' && d.kind !== 'subscribe').map(d => d.name + ':' + (d.fields || d.values).join())) === '["size:small,large","point:x:float,y:float","atlas:price:int"]', JSON.stringify(c11.decls));
  const at11 = { price: 12 }, sc11 = (nm, args) => attempt(W, 'test:v4', () => L.score(c11, nm, args || {}, at11));
  C.ok('V4: a struct is built from an enum argument, and crosses JSON as a record', JSON.stringify(sc11('Make', { X: 2, S: 'large' }).value) === '{"x":2,"y":10}', JSON.stringify(sc11('Make', { X: 2, S: 'large' })));
  const bad11 = [sc11('Make', { X: 2, S: 'huge' }), sc11('Make', { X: '2', S: 'small' }), sc11('Half', { N: 2.5 })];
  C.ok('V4: an argument that is not its declared type fails its call, and nothing converts it', bad11.every(v => v.failed && /ARG_TYPE/.test(v.records[0].detail)), JSON.stringify(bad11.map(v => v.records)));
  C.ok('V4: dividing ints gives a rational, and Floor[] turns it into an int', sc11('Half', { N: 7 }).value === 3 && sc11('Half', { N: -7 }).value === -4);
  C.ok('V4: an Atlas value of the declared type is read', sc11('Price').value === 12);
  at11.price = 'lots'; const vs = sc11('Price');
  C.ok('V4: an Atlas value that does not fit its declared type is not there: the read fails (not a fault) and nothing converts it', vs.failed && /SHAPE/.test(vs.records[0].detail) && !/fault at/.test(vs.records[0].detail), JSON.stringify(vs.records));
  at11.price = 1; F.clear(); n = L.fire(c11, 'Saved', { N: 5 }, at11, L.apply(at11));
  C.ok('V4: a handler writes an int', n.done === 1 && at11.price === 10);
  F.clear(); n = L.fire(c11, 'Saved', { N: 4503599627370496 }, at11, L.apply(at11));
  C.ok('V4: an int past 2^53 is not written to the Atlas: the handler fails as a fault and the Atlas keeps its value', n.failed === 1 && at11.price === 10 && /fault at .*NUMBER/.test(F.records()[0].detail), JSON.stringify(F.records().map(r => r.detail)));

  /* V5, the rest of Verse's control flow: indented and one-line blocks, case, loop, break, return and defer */
  F.clear();
  const c12 = L.load('v5', `size := enum{small, large}
Label(S:size)<computes>:string = case (S) {size.small => "s", size.large => "l"}
Code(T:string)<computes><decides>:int =
  case (T):
    "one" => 1
    "two" => 2
Count(N:int)<computes>:int =
  var I:int = 0
  loop:
    if (I >= N) then break
    set I += 1
  I
Find(L:[]int, W:int)<computes>:int =
  for (I -> X : L):
    if (X = W) then return I
  -1
Order()<computes>:int =
  var X:int = 0
  block:
    defer. set X = X * 10 + 1
    defer. set X = X * 10 + 2
    set X = 5
  X
Spin()<computes>:int =
  loop:
    if (1 = 2) then break
  0
Keep(N:int)<transacts><decides>:void =
  if (N < 0) then return
  set Atlas.price = N
Saved.Subscribe(Keep)
NoExit()<computes>:int = { loop { 1 }; 0 }
After()<computes>:int = { return 1; 2 }
Fails()<computes>:int = { defer { X := 1 / 0 }; 0 }
Some(N:int)<computes>:int = case (N) { 1 => 1 }
Never(S:size)<computes>:int = case (S) { size.small => 0, size.large => 1, _ => 2 }
Tab()<computes>:int =
\t1
atlas := struct{price:int}
`, []);
  const inv12 = c12.invalid.map(b => b.name + ':' + b.code).join(' ');
  C.ok('V5: a loop with no way out, a statement after return, a defer that can fail, a case that can fail outside a failure context, an _ never reached and a tab in an indent are each left out, with no hint', inv12 === 'NoExit:NO_EXIT After:UNREACHABLE Fails:DEFER Some:FAILABLE_OUTSIDE Never:CASE Tab:PARSE', inv12 + ' ' + JSON.stringify(c12.invalid.map(b => b.detail)));
  const at12 = { price: 1 }, sc12 = (nm, args) => attempt(W, 'test:v5', () => L.score(c12, nm, args || {}, at12));
  C.ok('V5: case picks the arm whose pattern matches', sc12('Label', { S: 'large' }).value === 'l' && sc12('Code', { T: 'two' }).value === 2);
  const nm12 = sc12('Code', { T: 'three' });
  C.ok('V5: a case where no pattern matches fails its call (not a fault), and nothing picks an arm for it', nm12.failed && /NO_MATCH/.test(nm12.records[0].detail) && !/fault at/.test(nm12.records[0].detail), JSON.stringify(nm12.records));
  C.ok('V5: loop runs until break, and return leaves a for', sc12('Count', { N: 4 }).value === 4 && sc12('Find', { L: [5, 6, 7], W: 7 }).value === 2 && sc12('Find', { L: [5, 6, 7], W: 9 }).value === -1);
  C.ok('V5: defers run when their block ends, the last one first', sc12('Order').value === 521);
  const sp12 = sc12('Spin');
  C.ok('V5: a loop that never breaks is ended by the step bound, as a fault', sp12.failed && /fault at .*LIMIT/.test(sp12.records[0].detail), JSON.stringify(sp12.records));
  F.clear(); n = L.fire(c12, 'Saved', { N: -1 }, at12, L.apply(at12));
  C.ok('V5: a return ends a handler early, and it is done with nothing proposed', n.done === 1 && at12.price === 1, JSON.stringify(n));
  F.clear(); n = L.fire(c12, 'Saved', { N: 6 }, at12, L.apply(at12));
  C.ok('V5: a handler that carries on past its if writes', n.done === 1 && at12.price === 6);

  /* V6, Verse's concurrency, on a clock of the request's own; a task that faults fails alone */
  F.clear();
  const c13 = L.load('v6', `Put(N:int)<transacts><decides>:void =
  set Atlas.list += array{N}
After(S:float, N:int)<transacts><suspends>:int =
  Sleep(S)
  if (Put[N]) {}
  N
W(S:float, N:int)<computes><suspends>:int =
  Sleep(S)
  N
Boom(S:float)<transacts><suspends>:int =
  Sleep(S)
  if (Put[99]) {}
  Abs(-9223372036854775807 - 1)
Order()<transacts><suspends>:void =
  spawn{ After(2.0, 20) }
  spawn{ After(1.0, 10) }
  After(3.0, 30)
Go.Subscribe(Order)
Race()<transacts><suspends>:void =
  V := race:
    After(2.0, 20)
    After(1.0, 10)
  Sleep(5.0)
  if (Put[V + 1]) {}
Won.Subscribe(Race)
Fault()<transacts><suspends>:void =
  spawn{ Boom(1.0) }
  After(2.0, 20)
Alone.Subscribe(Fault)
First()<computes><suspends>:int =
  race:
    W(2.0, 2)
    W(1.0, 1)
Clock()<transacts><suspends>:void =
  Sleep(86400.5)
Late.Subscribe(Clock)
Grow(S:float)<transacts><suspends>:int =
  if (Put[5]) {}
  Sleep(S)
  Abs(-9223372036854775807 - 1)
Take()<transacts><decides>:void =
  set Atlas.list -= array{5}
Undone()<transacts><suspends>:void =
  spawn{ Grow(2.0) }
  Sleep(1.0)
  if (Take[]) {}
  After(3.0, 30)
Needed.Subscribe(Undone)
NotSusp()<computes>:int =
  Sleep(1.0)
  1
Larger()<computes><suspends>:int =
  W(1.0, 1) + 1
OneArm()<computes><suspends>:int =
  race:
    W(1.0, 1)
Both2()<computes><suspends><decides>:int = 1
atlas := struct{list:[]int}
`, []);
  const inv13 = c13.invalid.map(b => b.name + ':' + b.code).join(' ');
  C.ok('V6: a function that suspends without <suspends>, a step that suspends inside a larger expression, a race with one arm and <suspends> with <decides> are each left out, with no hint', inv13 === 'NotSusp:EFFECT Larger:SUSPENDS OneArm:ARMS Both2:EFFECT', inv13 + ' ' + JSON.stringify(c13.invalid.map(b => b.detail)));
  let at13 = { list: [] };
  F.clear(); n = L.fire(c13, 'Go', {}, at13, L.apply(at13));
  C.ok('V6: spawned tasks run beside the handler, each waking when the clock reaches it', n.done === 1 && n.tasks === 0 && at13.list.join() === '10,20,30', JSON.stringify(at13));
  at13 = { list: [] }; F.clear(); n = L.fire(c13, 'Won', {}, at13, L.apply(at13));
  C.ok('V6: race gives the first arm to end and cancels the rest', n.done === 1 && at13.list.join() === '10,11', JSON.stringify(at13));
  at13 = { list: [] }; F.clear(); n = L.fire(c13, 'Alone', {}, at13, L.apply(at13));
  C.ok('V6: a spawned task that faults fails alone: recorded in its handler\'s context, what it changed is rolled back, the handler carries on', n.done === 1 && n.failed === 0 && n.tasks === 1 && at13.list.join() === '20'
    && F.records().length === 1 && F.records()[0].code === 'CIRCUIT_FAILED' && /^circuit:v6:Alone:\d+$/.test(F.records()[0].context) && /^a task failed alone and was rolled back, fault at line \d+, col 3: OVERFLOW/.test(F.records()[0].detail), JSON.stringify(F.records()));
  at13 = { list: [] }; F.clear(); n = L.fire(c13, 'Needed', {}, at13, L.apply(at13));
  C.ok('V6: a change that needed what a failed task changed is left out too, recorded as UNDONE where it was made; the rest is kept', n.done === 1 && n.tasks === 1 && at13.list.join() === '30'
    && F.records().length === 2 && /^a change was left out when a task was rolled back, at line \d+, col 3: UNDONE, a change left out: it needed what a failed task changed \(MISSING/.test(F.records()[1].detail), JSON.stringify(F.records()));
  const sc13 = nm => attempt(W, 'test:v6', () => L.score(c13, nm, {}, { list: [] }));
  C.ok('V6: a score may suspend; race gives the arm that ends first', sc13('First').value === 1);
  at13 = { list: [] }; F.clear(); n = L.fire(c13, 'Late', {}, at13, L.apply(at13));
  C.ok('V6: the clock is bounded: past a day the handler fails as a fault and nothing is kept', n.failed === 1 && at13.list.length === 0 && /fault at .*LIMIT/.test(F.records()[0].detail), JSON.stringify(F.records()));

  /* phase V7: modules and access specifiers, shared between circuits (made-up data) */
  const shared = L.load('shared', `Money<public> := module:
    side<public> := enum{In, Out}
    Total<public>(L:[]int)<computes>:int = Sum(L) + Bump(0)
    Bump<internal>(X:int)<computes>:int = X
    Signed<public>(X:int, S:side)<computes>:int = case (S) { side.In => X, side.Out => -X }
    Cash<public>()<reads><decides>:int = Atlas.joys["cash"].value
    Put<public>()<transacts>:void = {}
Hidden<internal> := module:
    Secret<public>()<computes>:int = 7
` + SHAPE, []);
  C.ok('V7: a module\'s members load as M.F (since phase A1 a <transacts> one too: a shared write function)', shared !== F.FAIL
    && shared.invalid.length === 0 && acts(shared).map(d => d.name).join() === 'Money.Total,Money.Bump,Money.Signed,Money.Cash,Money.Put,Hidden.Secret', JSON.stringify(shared.invalid));
  F.clear();
  const app = L.load('app', `using { /shared/Money }
Spend(L:[]int)<computes>:int = Total(L) + Money.Total(L)
Out(X:int)<computes>:int = Signed(X, side.Out)
Have()<reads><decides>:int = Cash[]
Peek()<computes>:int = Money.Bump(1)
Paid(Amount:int)<transacts><decides>:void = { set Atlas.joys["cash"].value -= Money.Total(array{Amount, 1}) }
Pay.Subscribe(Paid)
` + SHAPE, [shared]);
  C.ok('V7: a circuit uses another circuit\'s public module, by name or with using; an <internal> member is refused where it is written (ACCESS) and only that declaration is left out',
    app !== F.FAIL && app.invalid.map(b => b.name + ':' + b.code).join() === 'Peek:ACCESS' && F.records().length === 1 && F.records()[0].code === 'CIRCUIT_INVALID' && F.records()[0].context === 'circuit:app'
    && app.libs.shared.src === shared.src && acts(app).some(d => d.name === '/shared/Money.Total') && !acts(app).some(d => d.name.startsWith('/shared/Hidden')), JSON.stringify(app.invalid));
  const sc14 = (nm, args, at) => attempt(W, 'test:v7', () => L.score(app, nm, args, at || atlasOf()));
  C.ok('V7: scores and handlers run what the module gives', sc14('Spend', { L: [1, 2] }).value === 6 && sc14('Out', { X: 4 }).value === -4 && sc14('Have', {}).value === 100);
  const a14 = atlasOf(); F.clear(); n = L.fire(app, 'Pay', { Amount: 9 }, a14, L.apply(a14));
  C.ok('V7: a handler changes the atlas with a module\'s value; the module itself never changes it', n.done === 1 && a14.joys.cash.value === 90, JSON.stringify(a14.joys));
  C.ok('V7: a public member of a circuit\'s own module scores by M.F; another circuit\'s does not', attempt(W, 'test:v7', () => L.score(shared, 'Money.Total', { L: [4] }, {})).value === 4
    && sc14('/shared/Money.Total', { L: [1] }).failed);
  F.clear();
  const app2 = L.load('app2', 'using { /shared/Hidden }\nusing { /gone/Money }\nA()<computes>:int = 1\n', [shared]);
  C.ok('V7: using an <internal> module of another circuit, or a circuit not in uses, is recorded and left out alone', app2.invalid.map(b => b.name + ':' + b.code).join() === '/shared/Hidden:ACCESS,/gone/Money:NO_MODULE'
    && acts(app2).length === 1, JSON.stringify(app2.invalid));
  const noUses = attempt(W, 'test:v7', () => L.load('x', 'A()<computes>:int = 1\n'));
  C.ok('V7: uses is never implied: a load without it fails, recorded', noUses.failed && /uses is not a list/.test(noUses.records[0].detail), JSON.stringify(noUses.records));
  const clash = attempt(W, 'test:v7', () => L.load('x', 'A()<computes>:int = 1\n', [shared, { name: 'shared', src: 'B()<computes>:int = 2\n', owns: [], listed: [], libs: {}, decls: [], invalid: [] }]));
  C.ok('V7: two different circuits with one name fail the load', clash.failed && /two different circuits are named shared/.test(clash.records[0].detail));
  const user = L.load('user', 'using { /app/Wrap }\nWrap<public> := module:\n    X<public>()<computes>:int = 2\n', [app]);
  C.ok('V7: a circuit also gets the circuits that the ones it uses use; a module one of them lacks is refused (NO_MODULE)', user.libs.shared.src === shared.src && user.libs.app.src === app.src
    && user.invalid.map(b => b.code).join() === 'NO_MODULE', JSON.stringify(user.invalid));

  /* phase A1: one owner for each part of the atlas, and shared write functions that other circuits list (made-up data) */
  const SHAPE_A1 = 'chore := struct{done:logic}\nentry := struct{amount:int}\natlas := struct{chores:[string]chore, ledger:[string]entry}\n';
  const CHORES = `Tasks<public> := module:
    Done<public>(Name:string)<transacts><decides>:void = {
        Atlas.chores[Name]
        set Atlas.chores[Name].done = true
    }
    Count<public>()<reads><decides>:int = Atlas.chores.Length
` + SHAPE_A1;
  const a1 = () => ({ chores: { dishes: { done: false } }, ledger: { x: { amount: 0 } } });
  const noOwns = attempt(W, 'test:a1', () => L0.load('x', 'A()<computes>:int = 1\n', []));
  const noListed = attempt(W, 'test:a1', () => L0.load('x', 'A()<computes>:int = 1\n', [], []));
  C.ok('A1: what a circuit owns and lists is never implied: a load without either fails, recorded', noOwns.failed && /owns is not a list/.test(noOwns.records[0].detail)
    && noListed.failed && /listed is not a list/.test(noListed.records[0].detail), JSON.stringify([noOwns.records, noListed.records]));
  F.clear();
  const mine = L0.load('mine', 'Mine()<transacts><decides>:void = { set Atlas.ledger["x"].amount = 1 }\nTheirs()<transacts><decides>:void = { set Atlas.chores["dishes"].done = true }\nPeek()<reads><decides>:int = Atlas.chores.Length\n' + SHAPE_A1, [], ['ledger'], []);
  C.ok('A1: a change to a part the circuit\'s app doesn\'t own is recorded and left out (OWNER); reading it still works', mine !== F.FAIL
    && mine.invalid.map(b => b.name + ':' + b.code).join() === 'Theirs:OWNER' && F.records().length === 1 && F.records()[0].context === 'circuit:mine'
    && acts(mine).map(d => d.name).join() === 'Mine,Peek' && attempt(W, 'test:a1', () => L0.score(mine, 'Peek', {}, a1())).value === 1, JSON.stringify(mine.invalid));
  const chores = L0.load('chores', CHORES, [], ['chores'], []);
  const fin = 'using { /chores/Tasks }\nFinish(N:string)<transacts><decides>:void = Done[N]\nE.Subscribe(Finish)\n' + SHAPE_A1;
  const listed = L0.load('ledger', fin, [chores], ['ledger'], ['/chores/Tasks.Done']), at1 = a1(); F.clear(); n = L0.fire(listed, 'E', { N: 'dishes' }, at1, L0.apply(at1));
  C.ok('A1: a circuit changes another app\'s part through that app\'s shared write function, when it lists it', chores.invalid.length === 0 && listed.invalid.length === 0
    && n.done === 1 && at1.chores.dishes.done === true, JSON.stringify(listed.invalid));
  F.clear(); const unlisted = L0.load('ledger', fin, [chores], ['ledger'], []);
  C.ok('A1: a call to a shared write function the circuit doesn\'t list is recorded and left out with its users (UNLISTED)', unlisted.invalid.map(b => b.name + ':' + b.code).join() === 'Finish:UNLISTED,E:CALLS_LEFT_OUT'
    && F.records().length === 2, JSON.stringify(unlisted.invalid));
  const badList = attempt(W, 'test:a1', () => L0.load('x', 'A()<computes>:int = 1\n', [], ['a', 'a'], []));
  C.ok('A1: owns that names a part twice fails the load', badList.failed && /twice/.test(badList.records[0].detail), JSON.stringify(badList.records));

  /* Exp7AtlasApps: apps kept as data, each its own fail point (made-up data) */
  const A = W.Exp7AtlasApps, appsHost = (W.__blocks.find(b => b.key === 'atlas-apps') || {}).code || '';
  C.ok('atlas-apps: no throw, no try, no || defaults', appsHost.length > 0 && !/\bthrow\b/.test(appsHost) && !/\btry\s*\{/.test(appsHost)
    && !/(?:[^=!<>]=|\breturn)\s[^;\n]*\|\|/.test(appsHost.replace(/\/\*[\s\S]*?\*\//g, '')));
  const rec = (id, more) => Object.assign({ format: 'exp7-app/3', id: id, name: id, language: 15, owns: [], using: [], uses: [], views: [], circuit: 'A()<computes>:int = 1\n', base: null }, more);
  const choresApp = rec('chores', { name: 'Chores', owns: ['chores'], circuit: CHORES });
  F.clear();
  const got = A.load({ builtIn: [choresApp], atlas: [
    rec('ledger', { owns: ['ledger', 'chores'], using: ['chores'], uses: ['/chores/Tasks.Done', '/chores/Tasks.Count', '/notes/Tasks.Done'], circuit: fin }),
    rec('old', { language: 10 }), rec('was14', { language: 14 }), { format: 'exp7-app/3', id: 'half' }, rec('chores'), rec('extra', { more: 1 }),
    rec('ring1', { using: ['ring2'] }), rec('ring2', { using: ['ring1'] }), rec('waits', { using: ['ring1', 'gone'] })] });
  const ctx = F.records().map(r => r.context + ':' + r.code);
  C.ok('apps: the good apps load, each with the parts it owns; a built-in\'s part stays the built-in\'s', got !== F.FAIL
    && Object.keys(got.apps).sort().join() === 'chores,ledger,ring1,ring2,waits' && JSON.stringify(got.owners) === '{"chores":"chores","ledger":"ledger"}'
    && got.apps.chores.builtIn === true && got.apps.ledger.owns.join() === 'ledger' && got.apps.ledger.circuit.owns.join() === 'ledger', JSON.stringify(got && got.owners));
  C.ok('apps: a record that isn\'t one, a language that doesn\'t match and an id a built-in has each keep only that app out (APP_INVALID)',
    ['apps:old:APP_INVALID', 'apps:was14:APP_INVALID', 'apps:half:APP_INVALID', 'apps:extra:APP_INVALID', 'apps:chores:APP_INVALID'].every(c => ctx.indexOf(c) >= 0)
    && /written for language version 10; the language is version 15$/.test(F.records().find(r => r.context === 'apps:old').detail)
    && /written for language version 14; the language is version 15$/.test(F.records().find(r => r.context === 'apps:was14').detail), JSON.stringify(ctx));
  C.ok('apps: a claim on a built-in\'s part fails alone, and the app loads without it', ctx.indexOf('apps:ledger:owns:chores:APP_INVALID') >= 0);
  C.ok('apps: a shared write function the app lists is kept only when it is a <transacts> function of an app it uses',
    got.apps.ledger.uses.join() === '/chores/Tasks.Done' && ctx.indexOf('apps:ledger:uses:/chores/Tasks.Count:APP_INVALID') >= 0 && ctx.indexOf('apps:ledger:uses:/notes/Tasks.Done:APP_INVALID') >= 0, JSON.stringify(ctx));
  C.ok('apps: two apps that use each other are each left without that use; one that only waits on them keeps its use', got.apps.ring1.using.length === 0 && got.apps.ring2.using.length === 0
    && got.apps.waits.using.join() === 'ring1' && ctx.indexOf('apps:ring1:using:ring2:APP_INVALID') >= 0 && ctx.indexOf('apps:ring2:using:ring1:APP_INVALID') >= 0 && ctx.indexOf('apps:waits:using:gone:APP_INVALID') >= 0, JSON.stringify(ctx));
  const at2 = a1(); F.clear(); n = L0.fire(got.apps.ledger.circuit, 'E', { N: 'dishes' }, at2, L0.apply(at2));
  C.ok('apps: a loaded app\'s circuit runs, changing the built-in\'s part through its shared write function', n.done === 1 && at2.chores.dishes.done === true);
  F.clear();
  const twice = A.load({ builtIn: [], atlas: [rec('a', { owns: ['ledger'], circuit: 'Put()<transacts><decides>:void = { set Atlas.ledger["x"].amount = 1 }\n' + SHAPE_A1 }), rec('b', { owns: ['ledger'] })] });
  C.ok('apps: a part two of a person\'s apps claim is owned by neither, and the sets on it are left out (OWNER)', JSON.stringify(twice.owners) === '{}'
    && twice.apps.a.circuit.invalid.map(b => b.code).join() === 'OWNER' && F.records().filter(r => r.code === 'APP_INVALID').length === 2, JSON.stringify(F.records()));
  F.clear();
  const many = A.load({ builtIn: [], atlas: Array.from({ length: 66 }, (_, i) => rec('a' + i)) });
  C.ok('apps: bounded at 64; each app past it is left out alone', Object.keys(many.apps).length === 64 && !many.apps.a64 && F.records().length === 2);
  const notLists = attempt(W, 'test:apps', () => A.load({ builtIn: [] }));
  C.ok('apps: load takes both lists; neither is implied', notLists.failed && /two lists/.test(notLists.records[0].detail));

  /* phase A2: the apps in a person's data repo, the files apps/ID.json, and the built-in apps the lean ships (made-up data) */
  F.clear();
  const names = A.listing([{ name: 'b.json', type: 'file', size: 10 }, { name: 'a.json', type: 'file', size: 10 }, { name: 'notes.txt', type: 'file', size: 1 },
    { name: 'sub', type: 'dir', size: 0 }, { name: 'big.json', type: 'file', size: A.MAX_FILE + 1 }, { name: 'if.json', type: 'file', size: 1 }]);
  const lctx = F.records().map(r => r.context + ':' + r.code);
  C.ok('A2: the apps folder lists files named ID.json in name order; any other entry is recorded and left out alone',
    names.join() === 'a.json,b.json' && ['apps:file:notes.txt', 'apps:file:sub', 'apps:file:big.json', 'apps:file:if.json'].every(c => lctx.indexOf(c + ':APP_INVALID') >= 0)
    && F.records().find(r => r.context === 'apps:file:big.json').app === 'big', JSON.stringify(lctx));
  F.clear();
  const capped = A.listing(Array.from({ length: 66 }, (_, i) => ({ name: 'x' + String(i).padStart(2, '0') + '.json', type: 'file', size: 1 })));
  C.ok('A2: the folder is bounded at 64 files; each file past it is left out alone', capped.length === 64 && capped[63] === 'x63.json' && F.records().length === 2);
  F.clear();
  const recs = A.fromFiles([{ name: 'a.json', value: rec('a'), why: null }, { name: 'b.json', value: null, why: 'is not JSON' },
    { name: 'c.json', value: rec('d'), why: null }, { name: 'e.json', value: null, why: 'could not be read (network/CORS failure)' }, { name: 'f.json' }]);
  const fctx = F.records().map(r => r.context + ':' + r.code);
  C.ok('A2: each file read is its own fail point: one not JSON, unread or holding another app is recorded and left out alone',
    recs.length === 1 && recs[0].id === 'a' && ['b', 'c', 'e', 'f'].every(x => fctx.indexOf('apps:file:' + x + '.json:APP_INVALID') >= 0)
    && /apps\/b\.json is not JSON/.test(F.records()[0].detail), JSON.stringify(F.records()));
  F.clear();
  const fromRepo = A.load({ builtIn: [choresApp], atlas: A.fromFiles([{ name: 'ledger.json', value: rec('ledger', { owns: ['ledger'], using: ['chores'], uses: ['/chores/Tasks.Done'], circuit: fin }), why: null }]) });
  C.ok('A2: an app read from the repo loads beside the built-ins and uses their shared write functions', fromRepo !== F.FAIL && fromRepo.apps.ledger.uses.join() === '/chores/Tasks.Done' && F.records().length === 0, JSON.stringify(F.records()));
  const notList = attempt(W, 'test:apps', () => A.listing({ name: 'apps' })), notFiles = attempt(W, 'test:apps', () => A.fromFiles(null));
  C.ok('A2: listing and fromFiles fail only when they are not given a list', notList.failed && notFiles.failed && A.FOLDER === 'apps' && A.MAX_FILE === 2 << 20);
  const builtBlock = W.__blocks.find(b => b.key === 'builtin-apps'), built = builtBlock ? JSON.parse(builtBlock.code) : null;
  C.ok('A2: the lean ships its built-in apps as data in the builtin-apps block (the composer since 1.8.134, Budget since 1.8.139)',
    !!built && built.format === 'exp7-builtin-apps/1' && Array.isArray(built.apps) && built.apps.map(a => a.id).join() === 'composer,budget', builtBlock && builtBlock.code.slice(0, 200));

  /* phase A7 (1.8.139): Budget in the app format. Its record owns the parts Budget changes (items, joys, components) and its
   * circuit shares Budget.Rename, Show and Hide, which a person's apps list to change Budget's data (made-up data) */
  F.clear();
  const both = built ? A.load({ builtIn: built.apps, atlas: [] }) : F.FAIL, bud = both !== F.FAIL ? both.apps.budget : null;
  C.ok('A7: the built-in apps load together with nothing left out; Budget owns items, joys and components, the composer views',
    !!bud && bud.builtIn === true && bud.name === 'Budget' && bud.circuit.invalid.length === 0 && both.apps.composer.circuit.invalid.length === 0
    && JSON.stringify(both.owners) === '{"views":"composer","items":"budget","joys":"budget","components":"budget"}' && F.records().length === 0, JSON.stringify(F.records()));
  const pub = bud ? L0.check(bud.circuit.src !== undefined ? bud.circuit.src : built.apps[1].circuit, [], bud.owns, []).decls.filter(d => d.kind === 'function' && /^Budget\./.test(d.name)).map(d => d.name + (d.effects.indexOf('transacts') >= 0 ? '!' : '')).sort().join() : '';
  C.ok('A7: Budget\'s shared write functions include Budget.Rename, Show and Hide', /Budget\.Hide!/.test(pub) && /Budget\.Rename!/.test(pub) && /Budget\.Show!/.test(pub), pub);
  const planner = rec('planner', { name: 'Planner', owns: ['plans'], using: ['budget'], uses: ['/budget/Budget.Rename', '/budget/Budget.Show', '/budget/Budget.Hide'],
    circuit: 'using { /budget/Budget }\nplan := struct{n:int}\natlas := struct{plans:[string]plan, items:[string]Budget.item, components:[string]Budget.board}\nName(Item:string, Name:string)<transacts><decides>:void = Rename[Item, Name]\nOn(Board:string, Item:string)<transacts><decides>:void = Show[Board, Item]\nOff(Board:string, Item:string)<transacts><decides>:void = Hide[Board, Item]\nRenamed.Subscribe(Name)\nShown.Subscribe(On)\nHidden.Subscribe(Off)\n' });
  const thief = rec('thief', { owns: ['items'], circuit: 'it := struct{name:string}\natlas := struct{items:[string]it}\nGrab(I:string)<transacts><decides>:void = { set Atlas.items[I].name = "mine" }\nG.Subscribe(Grab)\n' });
  F.clear();
  const pa = built ? A.load({ builtIn: built.apps, atlas: [planner, thief] }) : F.FAIL, ctxA7 = F.records().map(r => r.context + ':' + r.code);
  C.ok('A7: a person\'s app lists Budget\'s shared write functions and loads; one that claims Budget\'s items is refused that claim and its set is left out (OWNER)',
    pa !== F.FAIL && pa.apps.planner.uses.length === 3 && pa.apps.planner.circuit.invalid.length === 0 && pa.owners.items === 'budget'
    && ctxA7.indexOf('apps:thief:owns:items:APP_INVALID') >= 0 && pa.apps.thief.circuit.invalid.map(b => b.code).join().indexOf('OWNER') === 0, JSON.stringify(ctxA7));
  const bw = () => ({ items: { lunch: { name: 'Lunch', values: { amount: -12.5 } }, rent: { name: 'Rent' } }, joys: {}, components: { cal: { items: ['item:rent'] }, plan: { kind: 'plan' } } });
  if (pa !== F.FAIL) {
    const pc = pa.apps.planner.circuit, fireP = (ev, args, w) => { F.clear(); const r = L0.fire(pc, ev, args, w, L0.apply(w)); return { r: r, recs: F.records() }; };
    let w = bw(), f = fireP('Renamed', { Item: 'lunch', Name: 'Team lunch' }, w);
    C.ok('A7: Rename changes the item\'s name and keeps the rest of its record', f.r.done === 1 && w.items.lunch.name === 'Team lunch' && w.items.lunch.values.amount === -12.5, JSON.stringify(f));
    const bad = ['', 'x'.repeat(61)].map(nm => { const w2 = bw(), g = fireP('Renamed', { Item: 'lunch', Name: nm }, w2); return g.r.failed === 1 && w2.items.lunch.name === 'Lunch'; });
    w = bw(); f = fireP('Renamed', { Item: 'gone', Name: 'X' }, w);
    C.ok('A7: a name that is empty or over 60 characters, or an item that isn\'t there, fails alone and changes nothing', bad.every(x => x) && f.r.failed === 1 && !w.items.gone, JSON.stringify(f));
    w = bw(); f = fireP('Shown', { Board: 'cal', Item: 'lunch' }, w);
    const twiceShown = fireP('Shown', { Board: 'cal', Item: 'lunch' }, w);
    C.ok('A7: Show adds item:ID to the board\'s list once; shown again, it fails alone (IN_LIST)', f.r.done === 1 && w.components.cal.items.join() === 'item:rent,item:lunch' && twiceShown.r.failed === 1 && w.components.cal.items.length === 2, JSON.stringify(twiceShown));
    const w3 = bw(), noItem = fireP('Shown', { Board: 'cal', Item: 'gone' }, w3), noList = fireP('Shown', { Board: 'plan', Item: 'lunch' }, w3);
    C.ok('A7: Show for an item that isn\'t there, or a board with no list, fails alone and changes nothing', noItem.r.failed === 1 && noList.r.failed === 1 && w3.components.cal.items.length === 1 && !('items' in w3.components.plan), JSON.stringify([noItem.recs, noList.recs]));
    const w4 = bw(); w4.components.cal.items = Array.from({ length: 1000 }, (_, i) => 'item:x' + i); const full = fireP('Shown', { Board: 'cal', Item: 'lunch' }, w4);
    C.ok('A7: a board holds at most 1000 items; Show on a full one fails alone', full.r.failed === 1 && w4.components.cal.items.length === 1000);
    w = bw(); f = fireP('Hidden', { Board: 'cal', Item: 'rent' }, w); const hidGone = fireP('Hidden', { Board: 'cal', Item: 'rent' }, w);
    C.ok('A7: Hide takes item:ID off the board and keeps the item; hiding one that isn\'t on it fails alone (MISSING)', f.r.done === 1 && w.components.cal.items.length === 0 && !!w.items.rent && hidGone.r.failed === 1, JSON.stringify(hidGone));
  }
  const unlistedP = rec('sneak', { using: ['budget'], circuit: 'using { /budget/Budget }\natlas := struct{items:[string]Budget.item}\nN(I:string)<transacts><decides>:void = Rename[I, "x"]\nE.Subscribe(N)\n' });
  F.clear(); const ul = built ? A.load({ builtIn: built.apps, atlas: [unlistedP] }) : F.FAIL;
  C.ok('A7: an app that calls Budget.Rename without listing it has that call left out (UNLISTED)', ul !== F.FAIL && ul.apps.sneak.circuit.invalid.map(b => b.name + ':' + b.code).join() === 'N:UNLISTED,E:CALLS_LEFT_OUT', JSON.stringify(ul !== F.FAIL && ul.apps.sneak.circuit.invalid));

  /* phase O1 (Exp7 1.8.140, language 10): option fields, as Verse has them. Saved, an empty option is a missing key and
   * a full one is its value; a key that is there and doesn't fit (null too) doesn't fit. No default, no upgrade. */
  const OPT = 'act := struct{name:string, at:?int}\natlas := struct{acts:[string]act}\n'
    + 'At(A:string)<reads><decides>:int = Atlas.acts[A].at?\nNames()<reads><decides>:[]string = Keys(Atlas.acts)\n'
    + 'Whole(A:string)<reads><decides>:act = Atlas.acts[A]\n'
    + 'Time(A:string, T:int)<transacts><decides>:void =\n  set Atlas.acts[A].at = option{T}\nClear(A:string)<transacts><decides>:void =\n  set Atlas.acts[A].at = false\n'
    + 'Add(A:string, N:string)<transacts><decides>:void =\n  set Atlas.acts[A] = act{name := N, at := false}\n'
    + 'T.Subscribe(Time)\nC.Subscribe(Clear)\nN.Subscribe(Add)\n';
  const co = L.load('opts', OPT, []);
  C.ok('O1: a struct with an option field loads, and the Atlas may hold it', co !== F.FAIL && co.invalid.length === 0 && co.decls.some(d => d.kind === 'struct' && d.fields.join() === 'name:string,at:?int'), JSON.stringify(co && co.invalid));
  const ao = () => ({ acts: { run: { name: 'Run', at: 7 }, swim: { name: 'Swim' }, odd: { name: 'Odd', at: null } } });
  const so = (n, args) => attempt(W, 'test:o1', () => L.score(co, n, args, ao()));
  C.ok('O1: a full option field reads as its value; an empty one (no key) fails alone', so('At', { A: 'run' }).value === 7 && so('At', { A: 'swim' }).failed);
  C.ok('O1: a null in an option field doesn\'t fit: that record is left out of the map', so('At', { A: 'odd' }).failed && so('Names', {}).value.join() === 'run,swim', JSON.stringify(so('Names', {}).value));
  C.ok('O1: a whole record comes back with its empty field as a missing key', JSON.stringify(so('Whole', { A: 'swim' }).value) === '{"name":"Swim"}', JSON.stringify(so('Whole', { A: 'swim' }).value));
  let wo = ao(); F.clear(); n = L.fire(co, 'T', { A: 'swim', T: 5 }, wo, L.apply(wo));
  C.ok('O1: setting an option field writes its value', n.done === 1 && wo.acts.swim.at === 5, JSON.stringify(wo.acts.swim));
  wo = ao(); F.clear(); n = L.fire(co, 'C', { A: 'run' }, wo, L.apply(wo));
  C.ok('O1: emptying an option field drops its key (op drop), and the record stays', n.done === 1 && !('at' in wo.acts.run) && wo.acts.run.name === 'Run', JSON.stringify(wo.acts.run));
  wo = ao(); F.clear(); n = L.fire(co, 'N', { A: 'ski', N: 'Ski' }, wo, L.apply(wo));
  C.ok('O1: a new record with an empty option field is saved without that key', n.done === 1 && JSON.stringify(wo.acts.ski) === '{"name":"Ski"}', JSON.stringify(wo.acts.ski));
  wo = ao(); F.clear(); n = L.fire(co, 'C', { A: 'nope' }, wo, L.apply(wo));
  C.ok('O1: emptying the field of a record that isn\'t there fails alone and changes nothing', n.failed === 1 && JSON.stringify(wo) === JSON.stringify(ao()), JSON.stringify(n));
  const nested = attempt(W, 'test:o1', () => L.check('atlas := struct{a:[]?int}\n', []));
  C.ok('O1: a list of options can\'t be saved: the Atlas refuses it at load', !nested.failed && nested.value.invalid.some(b => b.name === 'atlas' && b.code === 'TYPE' && /\?int/.test(b.detail)), JSON.stringify(nested.value && nested.value.invalid));

  /* phase B1 (Exp7 1.8.141, language 11): Budget's own saving moves into its circuit, one flow at a time; the first is a
   * cash or owned entry (NewAsset, which calls the shared Budget.AddAsset). Exp7Lang.propose gives a handler's ops without
   * applying them; a set doesn't write over a map entry the circuit can't read. Made-up data only. */
  const pr = L.load('prop', 'atlas := struct{n:[string]int}\nPut(K:string)<transacts><decides>:void =\n  set Atlas.n[K] = 1\nP.Subscribe(Put)\n', []);
  const pw = { n: { a: 2 } }; F.clear(); const pp = L.propose(pr, 'P', { K: 'b' }, pw);
  C.ok('B1: Exp7Lang.propose gives the ops a handler makes and applies none of them', pp !== F.FAIL && pp.done === 1 && pp.failed === 0
    && JSON.stringify(pp.ops) === '[{"op":"set","path":"n/b","value":1}]' && JSON.stringify(pw) === '{"n":{"a":2}}', JSON.stringify(pp));
  const gd = L.load('guard', 'it := struct{name:string}\natlas := struct{items:[string]it}\nPut(I:string)<transacts><decides>:void =\n  set Atlas.items[I] = it{name := "x"}\nNm(I:string)<transacts><decides>:void =\n  set Atlas.items[I].name = "y"\nP.Subscribe(Put)\nN.Subscribe(Nm)\n', []);
  const gw = () => ({ items: { odd: { name: 5 }, ok: { name: 'Ok' } } });
  let gwo = gw(); F.clear(); const g1 = L.fire(gd, 'P', { I: 'odd' }, gwo, L.apply(gwo)), g1r = F.records().map(r => r.code + ':' + r.detail).join();
  C.ok('B1: a set of a whole map entry that is there and doesn\'t fit fails alone (SHAPE) and writes nothing', g1.failed === 1 && JSON.stringify(gwo) === JSON.stringify(gw()) && /SHAPE/.test(g1r), g1r);
  gwo = gw(); F.clear(); const g2 = L.fire(gd, 'P', { I: 'ok' }, gwo, L.apply(gwo)), g3 = L.fire(gd, 'N', { I: 'odd' }, gwo, L.apply(gwo));
  C.ok('B1: a set over an entry that fits, or of one field inside an entry that doesn\'t, still writes', g2.done === 1 && g3.done === 1 && gwo.items.ok.name === 'x' && gwo.items.odd.name === 'y', JSON.stringify(gwo));
  const JB = W.Exp7Journal, ba = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } }, odd: { name: 7 } }, joys: {},
    components: { assets: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { asset: 'assets' } } });
  const bArgs = (o) => Object.assign({ Item: 'n1', Name: 'Bicycle', Kind: 'owned', Amount: 640, When: '2026-11-14' }, o || {});
  C.ok('B1: Budget\'s circuit shares Budget.AddAsset and handles NewAsset', /Budget\.AddAsset!/.test(pub) && !!bud && bud.circuit.decls.some(d => d.kind === 'subscribe' && /NewAsset/.test(d.name + (d.event || ''))), pub);
  F.clear(); const bwa = ba(), bm = JB.budgetChange(bwa, 'NewAsset', bArgs());
  C.ok('B1: a new owned item from Budget\'s circuit: the item, on the asset board and the calendar the atlas names; the atlas is not changed',
    bm !== F.FAIL && JSON.stringify(bm) === JSON.stringify([
      { path: 'items/n1', op: 'set', value: { name: 'Bicycle', id: 'n1', values: { type: 'asset', assetKind: 'owned', amount: 640, asOf: '2026-11-14', date: '2026-11-14' } } },
      { path: 'components/assets/items', op: 'add', value: 'item:n1' }, { path: 'components/cal/items', op: 'add', value: 'item:n1' }])
    && JSON.stringify(bwa) === JSON.stringify(ba()) && F.records().length === 0, JSON.stringify(bm) + JSON.stringify(F.records()));
  const refused = [['an empty name', bArgs({ Name: '' }), ba()], ['a name over 60 characters', bArgs({ Name: 'x'.repeat(61) }), ba()],
    ['a kind that is not cash or owned', bArgs({ Kind: 'debt' }), ba()], ['a negative amount', bArgs({ Amount: -1 }), ba()],
    ['a day that is not YYYY-MM-DD', bArgs({ When: '2026-11' }), ba()], ['an id that is taken', bArgs({ Item: 'rent' }), ba()],
    ['an id whose entry is there and doesn\'t fit', bArgs({ Item: 'odd' }), ba()],
    ['an atlas that names no asset board', bArgs(), Object.assign(ba(), { meta: { calId: 'cal' } })],
    ['a calendar with no item list', bArgs(), Object.assign(ba(), { components: { assets: { items: [] }, cal: {} } })]];
  refused.forEach(([why, args, atl]) => { F.clear(); const r = JB.budgetChange(atl, 'NewAsset', args), rr = F.records();
    C.ok('B1: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:NewAsset, nothing saved',
      r === F.FAIL && rr.length >= 1 && rr.every(x => /(^|:)budget:NewAsset(:|$)/.test(x.context)) && /refused NewAsset/.test(rr[rr.length - 1].detail), JSON.stringify(r) + JSON.stringify(rr)); });
  {
    const c = SCREEN_CASES.find(x => x.name === 'add owned, named'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b1test' }; HW.__exp7ViewsPropose = { b1test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0], it = sv ? sv.ops.find(o => /^items\//.test(o.path)) : null, A0 = H.A;
    C.ok('B1: saving an owned item on Budget\'s screen saves the change Budget\'s circuit made, through the views host',
      got.length === 1 && sv.src === 'journal:save' && !!it && it.op === 'set' && it.value.name === 'Bicycle' && it.value.values.assetKind === 'owned' && it.value.values.amount === 640
      && sv.ops.some(o => o.path === 'components/' + A0.meta.boardIds.asset + '/items' && o.value === 'item:' + it.value.id)
      && sv.ops.some(o => o.path === 'components/' + A0.meta.calId + '/items' && o.value === 'item:' + it.value.id), JSON.stringify(got).slice(0, 600) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }

  /* phase B2 (Exp7 1.8.142): the second flow, an activity or cost (NewCost, which calls the shared Budget.AddCost), with
   * its repeat (once, every N days, days of the month) and time. Made-up data only. */
  const ca = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } }, odd: { name: 7 } }, joys: {},
    components: { costs: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } });
  const cArgs = (o) => Object.assign({ Item: 'n2', Name: 'Bus pass', Amount: 3.5, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' }, o || {});
  C.ok('B2: Budget\'s circuit shares Budget.AddCost and handles NewCost', /Budget\.AddCost!/.test(pub) && !!bud && bud.circuit.decls.some(d => d.kind === 'subscribe' && /NewCost/.test(d.name + (d.event || ''))), pub);
  const costVals = (extra) => Object.assign({ type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -3.5, date: '2026-11-14' }, extra);
  [['no repeat, all day', {}, { allDay: true }],
   ['once, at a time', { Repeat: 'once', Time: '07:30' }, { repeat: 'once', time: '07:30', allDay: false }],
   ['every 14 days', { Repeat: 'every', Every: 14 }, { repeat: 'every', every: 14, allDay: true }],
   ['on days 1 and 15 of the month, at a time', { Repeat: 'monthdays', Days: [1, 15], Time: '23:45' }, { repeat: 'monthdays', on: [1, 15], time: '23:45', allDay: false }]
  ].forEach(([why, o, extra]) => { F.clear(); const cw = ca(), cm = JB.budgetChange(cw, 'NewCost', cArgs(o));
    C.ok('B2: a new cost from Budget\'s circuit, ' + why + ': the item, on the expense board and the calendar the atlas names; the atlas is not changed',
      cm !== F.FAIL && JSON.stringify(cm) === JSON.stringify([
        { path: 'items/n2', op: 'set', value: { name: 'Bus pass', id: 'n2', values: costVals(extra) } },
        { path: 'components/costs/items', op: 'add', value: 'item:n2' }, { path: 'components/cal/items', op: 'add', value: 'item:n2' }])
      && JSON.stringify(cw) === JSON.stringify(ca()) && F.records().length === 0, JSON.stringify(cm) + JSON.stringify(F.records())); });
  const costRefused = [['an empty name', cArgs({ Name: '' }), ca()], ['a negative amount', cArgs({ Amount: -1 }), ca()],
    ['a day that is not YYYY-MM-DD', cArgs({ When: '2026-11' }), ca()], ['a repeat it doesn\'t know', cArgs({ Repeat: 'dates' }), ca()],
    ['every 0 days', cArgs({ Repeat: 'every', Every: 0 }), ca()], ['a count of days without every', cArgs({ Repeat: 'once', Every: 3 }), ca()],
    ['days of the month with none given', cArgs({ Repeat: 'monthdays' }), ca()], ['day 0 of the month', cArgs({ Repeat: 'monthdays', Days: [0] }), ca()],
    ['day 32 of the month', cArgs({ Repeat: 'monthdays', Days: [32] }), ca()], ['the same day twice', cArgs({ Repeat: 'monthdays', Days: [5, 5] }), ca()],
    ['days without days of the month', cArgs({ Days: [5] }), ca()], ['a time that is not HH:MM', cArgs({ Time: '7:30' }), ca()],
    ['an id that is taken', cArgs({ Item: 'rent' }), ca()], ['an id whose entry is there and doesn\'t fit', cArgs({ Item: 'odd' }), ca()],
    ['an atlas that names no expense board', cArgs(), Object.assign(ca(), { meta: { calId: 'cal', boardIds: {} } })]];
  costRefused.forEach(([why, args, atl]) => { F.clear(); const r = JB.budgetChange(atl, 'NewCost', args), rr = F.records();
    C.ok('B2: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:NewCost, nothing saved',
      r === F.FAIL && rr.length >= 1 && rr.every(x => /(^|:)budget:NewCost(:|$)/.test(x.context)) && /refused NewCost/.test(rr[rr.length - 1].detail), JSON.stringify(r) + JSON.stringify(rr)); });
  F.clear(); const aw = Object.assign(ca(), { components: { assets: { items: [] }, cal: { items: [] } }, meta: { calId: 'cal', boardIds: { asset: 'assets' } } }), am = JB.budgetChange(aw, 'NewAsset', bArgs());
  C.ok('B2: a cash or owned entry still saves when the atlas names no expense board', am !== F.FAIL && am.length === 3, JSON.stringify(am) + JSON.stringify(F.records()));
  {
    const c = SCREEN_CASES.find(x => x.name === 'add an activity, time picker at 23:45'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b2test' }; HW.__exp7ViewsPropose = { b2test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0], it = sv ? sv.ops.find(o => /^items\//.test(o.path)) : null, A0 = H.A, v = it ? it.value.values : {};
    C.ok('B2: saving an activity on Budget\'s screen saves the change Budget\'s circuit made, with its repeat and time, through the views host',
      got.length === 1 && sv.src === 'journal:save' && !!it && it.op === 'set' && it.value.name === 'Night bus' && v.amount === -3.5 && v.repeat === 'monthdays'
      && JSON.stringify(v.on) === '[14]' && v.time === '23:45' && v.allDay === false
      && sv.ops.some(o => o.path === 'components/' + A0.meta.boardIds.expense + '/items' && o.value === 'item:' + it.value.id)
      && sv.ops.some(o => o.path === 'components/' + A0.meta.calId + '/items' && o.value === 'item:' + it.value.id), JSON.stringify(got).slice(0, 600) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }

  /* phase B3 (Exp7 1.8.143, language 12): the third flow, pay with its deductions (NewPay, which calls the shared
   * Budget.AddPay). The screen works out take-home pay (BudgetRules.takeHome, each amount to the cent); the circuit checks
   * each deduction and that the amounts and the take-home agree, and saves the deductions without their amounts. A Sum of
   * a list of floats is a float even when the list is empty (language 12). Made-up data only. */
  const pay3 = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } }, odd: { name: 7 } }, joys: {},
    components: { pay: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { income: 'pay' } } });
  const pLines = [{ name: 'Tax', kind: 'percent', value: 12, amount: 240 }, { name: 'Dues', kind: 'fixed', value: 85.5, amount: 85.5 }];
  const pArgs = (o) => Object.assign({ Item: 'n3', Name: 'Paycheck', Gross: 2000, Net: 1674.5, Lines: pLines, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' }, o || {});
  C.ok('B3: Budget\'s circuit shares Budget.AddPay and handles NewPay', /Budget\.AddPay!/.test(pub) && !!bud && bud.circuit.decls.some(d => d.kind === 'subscribe' && /NewPay/.test(d.name + (d.event || ''))), pub);
  const pDens = [{ name: 'Tax', kind: 'percent', value: 12 }, { name: 'Dues', kind: 'fixed', value: 85.5 }];
  const payVals = (extra) => Object.assign({ type: 'income', flow: 'in', charge: 'per', amount: 1674.5, date: '2026-11-14' }, extra);
  [['with two deductions, every 14 days', { Repeat: 'every', Every: 14 }, { repeat: 'every', every: 14, allDay: true, gross: 2000, deductions: pDens }],
   ['with no deductions', { Lines: [], Net: 2000 }, { amount: 2000, allDay: true, gross: 2000, deductions: [] }],
   ['on days 1 and 15 of the month, at a time', { Repeat: 'monthdays', Days: [1, 15], Time: '09:00' }, { repeat: 'monthdays', on: [1, 15], time: '09:00', allDay: false, gross: 2000, deductions: pDens }]
  ].forEach(([why, o, extra]) => { F.clear(); const pw = pay3(), pm = JB.budgetChange(pw, 'NewPay', pArgs(o));
    C.ok('B3: new pay from Budget\'s circuit, ' + why + ': the item, on the income board and the calendar the atlas names; the atlas is not changed',
      pm !== F.FAIL && JSON.stringify(pm) === JSON.stringify([
        { path: 'items/n3', op: 'set', value: { name: 'Paycheck', id: 'n3', values: payVals(extra) } },
        { path: 'components/pay/items', op: 'add', value: 'item:n3' }, { path: 'components/cal/items', op: 'add', value: 'item:n3' }])
      && JSON.stringify(pw) === JSON.stringify(pay3()) && F.records().length === 0, JSON.stringify(pm) + JSON.stringify(F.records())); });
  {
    /* every take-home BudgetRules.takeHome works out passes, rounding included */
    let tried = 0, refusedTH = 0;
    for (let g = 1000.01; g < 1001; g = Math.round((g + 0.01) * 100) / 100) for (const v of [5, 7.5, 12.345, 33.3]) {
      const TH = W.BudgetRules.takeHome({ gross: g, deductions: [{ name: 'Tax', kind: 'percent', value: v }, { name: 'Dues', kind: 'fixed', value: 1.115 }] });
      F.clear(); tried++; if (JB.budgetChange(pay3(), 'NewPay', pArgs({ Gross: g, Net: TH.net, Lines: TH.lines })) === F.FAIL) refusedTH++;
    }
    C.ok('B3: every take-home BudgetRules.takeHome works out is accepted, each amount rounded to the cent (' + tried + ' tried)', tried === 396 && refusedTH === 0, refusedTH + ' refused');
  }
  const dl3 = (o) => [Object.assign({ name: 'Tax', kind: 'fixed', value: 10, amount: 10 }, o)];
  const payRefused = [['an empty name', pArgs({ Name: '' })], ['a name over 60 characters', pArgs({ Name: 'x'.repeat(61) })],
    ['gross pay of 0', pArgs({ Gross: 0, Lines: [], Net: 0 })], ['a take-home that isn\'t gross less the deductions', pArgs({ Net: 1700 })],
    ['a deduction with no name', pArgs({ Lines: dl3({ name: '' }), Net: 1990 })], ['a deduction that is neither percent nor fixed', pArgs({ Lines: dl3({ kind: 'flat' }), Net: 1990 })],
    ['a negative deduction', pArgs({ Lines: dl3({ value: -10, amount: -10 }), Net: 2010 })], ['a percent over 100', pArgs({ Lines: dl3({ kind: 'percent', value: 101, amount: 2020 }), Net: -20 })],
    ['a percent whose amount is wrong', pArgs({ Lines: dl3({ kind: 'percent', value: 10, amount: 150 }), Net: 1850 })],
    ['a fixed deduction whose amount is wrong', pArgs({ Lines: dl3({ amount: 12 }), Net: 1988 })],
    ['deductions over gross pay', pArgs({ Lines: dl3({ value: 2500, amount: 2500 }), Net: -500 })],
    ['33 deductions', pArgs({ Lines: Array.from({ length: 33 }, (_, i) => ({ name: 'D' + i, kind: 'fixed', value: 1, amount: 1 })), Net: 1967 })],
    ['a day that is not YYYY-MM-DD', pArgs({ When: '2026-11' })], ['every 0 days', pArgs({ Repeat: 'every', Every: 0 })],
    ['a time that is not HH:MM', pArgs({ Time: '9:00' })], ['an id that is taken', pArgs({ Item: 'rent' })],
    ['an id whose entry is there and doesn\'t fit', pArgs({ Item: 'odd' })]].map(x => x.concat([pay3()]));
  payRefused.push(['an atlas that names no income board', pArgs(), Object.assign(pay3(), { meta: { calId: 'cal', boardIds: {} } })]);
  payRefused.forEach(([why, args, atl]) => { F.clear(); const r = JB.budgetChange(atl, 'NewPay', args), rr = F.records();
    C.ok('B3: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:NewPay, nothing saved',
      r === F.FAIL && rr.length >= 1 && rr.every(x => /(^|:)budget:NewPay(:|$)/.test(x.context)) && /refused NewPay/.test(rr[rr.length - 1].detail), JSON.stringify(r) + JSON.stringify(rr)); });
  F.clear(); const cw3 = Object.assign(ca(), { meta: { calId: 'cal', boardIds: { expense: 'costs' } } }), cm3 = JB.budgetChange(cw3, 'NewCost', cArgs());
  C.ok('B3: an activity still saves when the atlas names no income board', cm3 !== F.FAIL && cm3.length === 3, JSON.stringify(cm3) + JSON.stringify(F.records()));
  {
    const c = SCREEN_CASES.find(x => x.name === 'add pay, deductions'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b3test' }; HW.__exp7ViewsPropose = { b3test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0], it = sv ? sv.ops.find(o => /^items\//.test(o.path)) : null, A0 = H.A, v = it ? it.value.values : {};
    C.ok('B3: saving pay on Budget\'s screen saves the change Budget\'s circuit made, with its deductions, repeat and take-home, through the views host',
      got.length === 1 && sv.src === 'journal:save' && !!it && it.op === 'set' && it.value.name === 'Paycheck' && v.type === 'income' && v.gross === 2000 && v.amount === 1674.5
      && JSON.stringify(v.deductions) === '[{"name":"Federal tax withholding","kind":"percent","value":12},{"name":"Health plan with a long name that wraps","kind":"fixed","value":85.5}]'
      && v.repeat === 'monthdays' && JSON.stringify(v.on) === '[1,15]'
      && sv.ops.some(o => o.path === 'components/' + A0.meta.boardIds.income + '/items' && o.value === 'item:' + it.value.id)
      && sv.ops.some(o => o.path === 'components/' + A0.meta.calId + '/items' && o.value === 'item:' + it.value.id), JSON.stringify(got).slice(0, 700) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }


  /* phase B4 (Exp7 1.8.144): the fourth flow, a debt (NewDebt, which calls the shared Budget.AddDebt). The screen works
   * out the level payment (BudgetRules.debtSchedule, to the cent); the circuit works it out again by Budget's debt rule
   * and takes a payment less than a cent from it. Made-up data only. */
  const debt4 = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } }, odd: { name: 7 } }, joys: {},
    components: { owe: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { debt: 'owe' } } });
  const dPay = (o) => W.BudgetRules.debtSchedule({ balance: o.Balance, apr: o.Apr, terms: o.Terms, every: o.Every, asOf: o.AsOf }).payment;
  const dArgs = (o) => { const a = Object.assign({ Item: 'n4', Creditor: 'Credit union', Purpose: 'Car loan', Balance: 5000, AsOf: '2026-11-14', Apr: 19.9, Terms: 36, Every: 30 }, o || {}); if (a.Payment === undefined) a.Payment = dPay(a); return a; };
  C.ok('B4: Budget\'s circuit shares Budget.AddDebt and handles NewDebt', /Budget\.AddDebt!/.test(pub) && !!bud && bud.circuit.decls.some(d => d.kind === 'subscribe' && /NewDebt/.test(d.name + (d.event || ''))), pub);
  const debtVals = (extra) => Object.assign({ type: 'debt', amount: 5000, asOf: '2026-11-14', date: '2026-11-14', every: 30, creditor: 'Credit union', purpose: 'Car loan', apr: 19.9, terms: 36, payment: 184.87 }, extra);
  [['at 19.9% over 36 payments 30 days apart', {}, {}],
   ['with no interest', { Apr: 0 }, { apr: 0, payment: 138.89 }],
   ['in one payment', { Terms: 1 }, { terms: 1, payment: 5081.78 }]
  ].forEach(([why, o, extra]) => { F.clear(); const dw = debt4(), dm = JB.budgetChange(dw, 'NewDebt', dArgs(o));
    C.ok('B4: a new debt from Budget\'s circuit, ' + why + ': the item named for what it is for and who it is owed to, on the debt board and the calendar the atlas names; the atlas is not changed',
      dm !== F.FAIL && JSON.stringify(dm) === JSON.stringify([
        { path: 'items/n4', op: 'set', value: { name: 'Car loan (Credit union)', id: 'n4', values: debtVals(extra) } },
        { path: 'components/owe/items', op: 'add', value: 'item:n4' }, { path: 'components/cal/items', op: 'add', value: 'item:n4' }])
      && JSON.stringify(dw) === JSON.stringify(debt4()) && F.records().length === 0, JSON.stringify(dm) + JSON.stringify(F.records())); });
  {
    /* every level payment BudgetRules.debtSchedule works out passes, rounding included */
    let tried = 0, refusedD = 0;
    for (const B of [0.01, 99.99, 1234.56, 250000]) for (const apr of [0, 4.99, 29.99, 300]) for (const n of [1, 12, 360, 2400]) for (const ev of [1, 14, 365]) {
      const a = dArgs({ Balance: B, Apr: apr, Terms: n, Every: ev, Payment: null }), Sd = W.BudgetRules.debtSchedule({ balance: B, apr, terms: n, every: ev, asOf: a.AsOf });
      if (!Sd.ok) continue; a.Payment = Sd.payment; F.clear(); tried++; if (JB.budgetChange(debt4(), 'NewDebt', a) === F.FAIL) refusedD++;
    }
    C.ok('B4: every level payment BudgetRules.debtSchedule works out is accepted, rounded to the cent (' + tried + ' tried)', tried === 123 && refusedD === 0, tried + ' tried, ' + refusedD + ' refused');
  }
  const debtRefused = [['no creditor', dArgs({ Creditor: '' })], ['nothing it is for', dArgs({ Purpose: '' })],
    ['a name over 60 characters', dArgs({ Purpose: 'x'.repeat(50), Creditor: 'y'.repeat(10) })], ['a balance of 0', dArgs({ Balance: 0, Payment: 0 })],
    ['a day that is not YYYY-MM-DD', dArgs({ AsOf: '2026-11', Payment: 184.87 })], ['a negative APR', dArgs({ Apr: -1, Payment: 140 })],
    ['an APR over 1000', dArgs({ Apr: 1001, Payment: 5000 })], ['0 payments', dArgs({ Terms: 0, Payment: 5000 })],
    ['over 2400 payments', dArgs({ Terms: 2401, Payment: 2.09 })], ['payments part of a number of payments apart', dArgs({ Terms: 36.5, Payment: 184.87 })],
    ['payments 0 days apart', dArgs({ Every: 0, Payment: 200 })], ['payments over 3660 days apart', dArgs({ Every: 3661, Payment: 6000 })],
    ['a payment a cent or more from the level payment', dArgs({ Payment: 184.86 })], ['an id that is taken', dArgs({ Item: 'rent' })],
    ['an id whose entry is there and doesn\'t fit', dArgs({ Item: 'odd' })]].map(x => x.concat([debt4()]));
  debtRefused.push(['an atlas that names no debt board', dArgs(), Object.assign(debt4(), { meta: { calId: 'cal', boardIds: {} } })]);
  debtRefused.forEach(([why, args, atl]) => { F.clear(); const r = JB.budgetChange(atl, 'NewDebt', args), rr = F.records();
    C.ok('B4: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:NewDebt, nothing saved',
      r === F.FAIL && rr.length >= 1 && rr.every(x => /(^|:)budget:NewDebt(:|$)/.test(x.context)) && /refused NewDebt/.test(rr[rr.length - 1].detail), JSON.stringify(r) + JSON.stringify(rr)); });
  F.clear(); const pm4 = JB.budgetChange(Object.assign(pay3(), { meta: { calId: 'cal', boardIds: { income: 'pay' } } }), 'NewPay', pArgs());
  C.ok('B4: pay still saves when the atlas names no debt board', pm4 !== F.FAIL && pm4.length === 3, JSON.stringify(pm4) + JSON.stringify(F.records()));
  {
    const c = SCREEN_CASES.find(x => x.name === 'add a debt, calculated'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b4test' }; HW.__exp7ViewsPropose = { b4test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0], it = sv ? sv.ops.find(o => /^items\//.test(o.path)) : null, A0 = H.A, v = it ? it.value.values : {};
    C.ok('B4: saving a debt on Budget\'s screen saves the change Budget\'s circuit made, with its level payment, through the views host',
      got.length === 1 && sv.src === 'journal:save' && !!it && it.op === 'set' && it.value.name === 'Car loan (Credit union)' && v.type === 'debt' && v.amount === 5000
      && v.apr === 19.9 && v.terms === 36 && v.every === 30 && v.payment === 184.87 && v.asOf === '2026-11-14' && v.date === '2026-11-14'
      && sv.ops.some(o => o.path === 'components/' + A0.meta.boardIds.debt + '/items' && o.value === 'item:' + it.value.id)
      && sv.ops.some(o => o.path === 'components/' + A0.meta.calId + '/items' && o.value === 'item:' + it.value.id), JSON.stringify(got).slice(0, 700) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }
  /* the views' occurrence form's old ops (BudgetFlows.occOps until 1.8.152) are gone from the lean; fixtures/budget-1.8.151-saves.js
   * keeps them, and phases B5, B6 and B12 compare with them */
  const Wocc = await load({ patch: s => s.replace('  var PENDING = null;\n', '  var PENDING = null;\n' + OLD151 + '  root.__occ = { oldOccOps: oldOccOps, occChanges: occChanges };\n') }), OCC = Wocc.__occ.oldOccOps;
  /* phase B5 (Exp7 1.8.145, language 13): the schedule editor, whole. One occurrence (EditOccurrence, Budget.EditOne),
   * this and every later one (EditFuture, Budget.EditFrom), the item's own schedule (EditSchedule, Budget.EditItem), and
   * with no item a new cost (NewCost). The circuit's changes are compared with the ops the screen built before
   * (BudgetFlows.occOps, kept in fixtures/budget-1.8.151-saves.js, and the merged values), applied to the same atlas.
   * Made-up data only. */
  C.ok('B5: Budget\'s circuit shares Budget.EditItem, EditOne and EditFrom and handles EditSchedule, EditOccurrence and EditFuture',
    ['EditItem', 'EditOne', 'EditFrom'].every(f => new RegExp('Budget\\.' + f + '!').test(pub)) && !!bud
    && ['EditSchedule', 'EditOccurrence', 'EditFuture'].every(e => bud.circuit.decls.some(d => d.kind === 'subscribe' && new RegExp(e).test(d.name + (d.event || '')))), pub);
  {
    const BF = W.BudgetFlows, cl = x => JSON.parse(JSON.stringify(x));
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { w = cl(w); for (const o of ops) { const q = o.path.split('/'), k = q.pop(); let t = w; for (const x of q) { if (t[x] === undefined) t[x] = {}; t = t[x]; }
      if (o.op === 'drop') delete t[k]; else if (o.op === 'add' && Array.isArray(t[k])) t[k].push(o.value); else if (o.op === 'remove') t[k] = t[k].filter(x => x !== o.value); else t[k] = cl(o.value); } return w; };
    const sa = () => ({ meta: { calId: 'cal', boardIds: { expense: 'be' } }, joys: {}, components: { cal: { items: ['item:r1', 'item:r2', 'item:r3'] }, be: { items: [] } },
      items: {
        r1: { name: 'Gym', values: { type: 'expense', flow: 'out', charge: 'per', amount: -20, date: '2026-11-02', repeat: 'every', every: 7, time: '08:00', allDay: false,
          ex: { '2026-11-09': { amount: -25 }, '2026-11-23': { time: '09:00' }, '2026-11-16': { moved: '2026-11-17' } },
          then: { delta: true, cut: '2026-11-30', date: '2026-11-30', amount: -30, ex: { '2026-12-07': { amount: -31 }, '2026-12-21': { amount: -33 } },
            then: { delta: true, cut: '2026-12-14', date: '2026-12-14', amount: -40 } } } },
        r2: { name: 'Pay', values: { type: 'income', flow: 'in', charge: 'per', amount: 1000, date: '2026-11-06', repeat: 'every', every: 14, allDay: true } },
        r3: { name: 'Odd', values: { amount: -5, date: '2026-11-02', repeat: 'every', every: 7, ex: { '2026-11-09': { amount: -6, was: null } } } },
        r4: { name: 'Bare' }, r5: { name: 'Off', values: { amount: -3, note: 'kept', date: '2026-11-01', time: '07:00' } } } });
    /* the screen's args for an occurrence edit, as the schedule editor gives them */
    const occ = (w, en, cc, scope, day) => { const a = { Entry: en.id, Name: w.items[en.id].name, Target: en.tid, Depth: en.path.length, Key: en.exKey, C: cc };
      if (scope === 'once') return ['EditOccurrence', a]; let ph = w.items[en.tid].values; en.path.forEach(k => { ph = ph[k]; });
      return ['EditFuture', Object.assign(a, { Day: day, First: !!en.first, Later: Object.keys(ph.ex || {}).filter(k => k > en.exKey).sort(), KeepNext: !!(ph.then && String(ph.then.date) > String(cc.moved || day)) })]; };
    let n5 = 0; const bad5 = [];
    for (const id of ['r1', 'r2']) for (const day of ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-17', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'])
      for (const cc of [{ amount: -50 }, { time: '10:30' }, { time: '' }, { moved: '2026-12-31' }, { amount: -7, time: '06:15', moved: '2026-12-30' }, { amount: -20 }]) for (const scope of ['once', 'future']) {
        const w = sa(), en = BF.entryOn(w, id, day); if (!en || !en.repeating) continue; n5++;
        const want = on(w, OCC(w, en, cc, scope, day)), [ev, a] = occ(w, en, cc, scope, day); F.clear(); const got = JB.budgetChange(w, ev, a);
        if (got === F.FAIL || canon(on(w, got)) !== canon(want) || canon(w) !== canon(sa())) bad5.push([id, day, cc, scope, got === F.FAIL ? F.records() : got]); }
    C.ok('B5: every occurrence edit (one, or this and every later one, over overrides and phases two deep) from Budget\'s circuit leaves the atlas as the screen\'s old ops did (' + n5 + ' edits)',
      n5 === 240 && bad5.length === 0, JSON.stringify(bad5.slice(0, 3)));
    /* the schedule of a saved item: before, the screen set the whole values, merged with what it read */
    const rv = (d, when) => { const v = {}; if (d.repeat === 'every') { v.repeat = 'every'; v.every = +d.every; } else if (d.repeat === 'mdays') { v.repeat = 'monthdays'; v.on = d.on; } else if (d.repeat === 'none') v.repeat = 'once';
      if (d.time) { v.time = d.time; v.allDay = false; } else v.allDay = true; return v; };
    let m5 = 0; const badI = [];
    for (const eid of ['r1', 'r2', 'r4', 'r5']) for (const d of [{ name: '', repeat: '' }, { name: 'New name', repeat: 'every', every: 3, time: '09:45' }, { name: 'Gym', repeat: 'mdays', on: [1, 15] }, { name: '', repeat: 'none', time: '23:00' }]) for (const amount of [0, 12.5]) {
      const w = sa(), it = w.items[eid], iv = it.values || {}, sg = (iv.flow === 'in' || iv.type === 'income') ? 1 : -1, when = '2026-11-20', r = rv(d, when), old = [];
      if (d.name && d.name !== it.name) old.push({ path: 'items/' + eid + '/name', op: 'set', value: d.name });
      const vals = Object.assign({}, iv, r, { charge: 'per', amount: sg * amount, date: when }); old.push({ path: 'items/' + eid + '/values', op: 'set', value: vals });
      if (w.components.cal.items.indexOf('item:' + eid) < 0) old.push({ path: 'components/cal/items', op: 'add', value: 'item:' + eid });
      F.clear(); m5++; const got = JB.budgetChange(w, 'EditSchedule', { Item: eid, Name: d.name || it.name, Amount: amount, When: when, Repeat: r.repeat || '', Every: r.repeat === 'every' ? r.every : 0, Days: r.on || [], Time: r.time || '' });
      if (got === F.FAIL || canon(on(w, got)) !== canon(on(w, old))) badI.push([eid, d, amount, got === F.FAIL ? F.records() : got]); }
    C.ok('B5: every schedule edit of a saved item (name, amount, day, repeat, time; with values or none, on the calendar or not) from Budget\'s circuit leaves the atlas as the screen\'s old ops did (' + m5 + ' edits)',
      m5 === 32 && badI.length === 0, JSON.stringify(badI.slice(0, 3)));
    /* an override already there takes only what changes: a key the circuit doesn't name stays */
    const wk = sa(); wk.items.r1.values.ex['2026-11-09'].tag = 'mine'; F.clear();
    const gk = JB.budgetChange(wk, 'EditOccurrence', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', C: { amount: -60 } });
    C.ok('B5: one occurrence\'s change writes only the field it changes; the override\'s other keys stay as saved',
      gk !== F.FAIL && JSON.stringify(gk) === '[{"path":"items/r1/values/ex/2026-11-09/amount","op":"set","value":-60}]', JSON.stringify(gk) + JSON.stringify(F.records()));
    const occBad = [['an override that holds was: null (null fits no option)', 'EditOccurrence', { Entry: 'r3', Name: 'Odd', Target: 'r3', Depth: 0, Key: '2026-11-09', C: { amount: -9 } }],
      ['a key that is not a day', 'EditOccurrence', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11', C: { amount: -9 } }],
      ['a time that is not HH:MM', 'EditOccurrence', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', C: { time: '9:30' } }],
      ['a phase that is not there', 'EditOccurrence', { Entry: 'r2', Name: 'Pay', Target: 'r2', Depth: 1, Key: '2026-11-20', C: { amount: 900 } }],
      ['an empty name', 'EditOccurrence', { Entry: 'r1', Name: '', Target: 'r1', Depth: 0, Key: '2026-11-09', C: { amount: -9 } }],
      ['a later day with no override', 'EditFuture', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', Day: '2026-11-09', First: false, Later: ['2026-11-10'], KeepNext: true, C: { amount: -9 } }],
      ['an item that is not there', 'EditSchedule', { Item: 'nope', Name: 'X', Amount: 1, When: '2026-11-20', Repeat: '', Every: 0, Days: [], Time: '' }],
      ['days of the month with none named', 'EditSchedule', { Item: 'r2', Name: 'Pay', Amount: 1, When: '2026-11-20', Repeat: 'monthdays', Every: 0, Days: [], Time: '' }],
      ['an amount below 0', 'EditSchedule', { Item: 'r2', Name: 'Pay', Amount: -1, When: '2026-11-20', Repeat: '', Every: 0, Days: [], Time: '' }]];
    occBad.forEach(([why, ev, a]) => { F.clear(); const r = JB.budgetChange(sa(), ev, a), rr = F.records();
      C.ok('B5: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === F.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
  }
  {
    const c = SCREEN_CASES.find(x => x.name === 'edit a scheduled item'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b5test' }; HW.__exp7ViewsPropose = { b5test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0];
    C.ok('B5: saving the schedule editor on Budget\'s screen saves the change Budget\'s circuit made, through the views host',
      got.length === 1 && sv.src === 'journal:save' && sv.ops.length >= 1 && sv.ops.every(o => /^items\/groceries11\/|^components\//.test(o.path)) && HW.Exp7Fail.records().length === 0,
      JSON.stringify(got).slice(0, 700) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }
  /* phase B6 (Exp7 1.8.146, language 13): the day record screen. One occurrence (RecordDay, Budget.RecordOne), or a
   * different cost for this and every later one of a repeating item (RecordFuture, Budget.RecordFrom). The circuit's
   * changes are compared with BudgetFlows.occOps (fixtures/budget-1.8.151-saves.js), the screen's old ops, as it should be: a record that replaced no planned
   * amount is marked unplanned (null, the old was, fits no option), a planned amount recorded as happening stays the
   * planned amount when it is then changed, and as planned or not at all for this and future occurrences records this one
   * only. Made-up data only. */
  C.ok('B6: Budget\'s circuit shares Budget.RecordOne and RecordFrom and handles RecordDay and RecordFuture',
    ['RecordOne', 'RecordFrom'].every(f => new RegExp('Budget\\.' + f + '!').test(pub)) && !!bud
    && ['RecordDay', 'RecordFuture'].every(e => bud.circuit.decls.some(d => d.kind === 'subscribe' && new RegExp(e).test(d.name + (d.event || '')))), pub);
  {
    const BF = W.BudgetFlows, cl = x => JSON.parse(JSON.stringify(x)), AT = '2026-11-30';
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { w = cl(w); for (const o of ops) { const q = o.path.split('/'), k = q.pop(); let t = w; for (const x of q) { if (t[x] === undefined) t[x] = {}; t = t[x]; }
      if (o.op === 'drop') delete t[k]; else if (o.op === 'add' && Array.isArray(t[k])) t[k].push(o.value); else if (o.op === 'remove') t[k] = t[k].filter(x => x !== o.value); else t[k] = cl(o.value); } return w; };
    const sa = () => ({ meta: { calId: 'cal', boardIds: { expense: 'be' } }, joys: {}, components: { cal: { items: ['item:r1', 'item:r2', 'item:r6'] }, be: { items: [] } },
      items: {
        r1: { name: 'Gym', values: { type: 'expense', flow: 'out', charge: 'per', amount: -20, date: '2026-11-02', repeat: 'every', every: 7, time: '08:00', allDay: false,
          ex: { '2026-11-09': { amount: -25 }, '2026-11-23': { time: '09:00' }, '2026-11-16': { moved: '2026-11-17' } },
          then: { delta: true, cut: '2026-11-30', date: '2026-11-30', amount: -30, ex: { '2026-12-07': { amount: -31 }, '2026-12-21': { amount: -33, skip: true } },
            then: { delta: true, cut: '2026-12-14', date: '2026-12-14', amount: -40 } } } },
        r2: { name: 'Pay', values: { type: 'income', flow: 'in', charge: 'per', amount: 1000, date: '2026-11-06', repeat: 'every', every: 14, allDay: true } },
        r6: { name: 'Dentist', values: { type: 'expense', flow: 'out', charge: 'per', amount: -80, date: '2026-11-12', repeat: 'once', time: '10:00', allDay: false } } } });
    const phOf = (w, e) => { let ph = w.items[e.tid].values; e.path.forEach(k => { ph = ph[k]; }); return ph; };
    /* the old ops, as they should be (see above), on an atlas that holds unplanned where the old ops wrote was: null */
    const want = (w, e, c, scope, day) => { if (scope === 'future' && c.outcome !== 'changed') scope = 'once';
      const prev = cl((phOf(w, e).ex || {})[e.exKey] || {}), w2 = cl(w), q2 = phOf(w2, e);
      if (prev.unplanned) { q2.ex[e.exKey].was = null; delete q2.ex[e.exKey].unplanned; }
      if (prev.actual && prev.outcome !== 'changed' && prev.amount != null && prev.was === undefined && c.outcome === 'changed') delete q2.ex[e.exKey].actual;
      const out = on(w2, OCC(w2, e, c, scope, day)), m = (phOf(out, e).ex || {})[e.exKey];
      if (m) { if (m.was === null) { delete m.was; m.unplanned = true; } if (prev.actual && m.actual === undefined) m.actual = true; }
      return JSON.parse(JSON.stringify(out).replace(/"at":"\d{4}-\d{2}-\d{2}"/g, '"at":"' + AT + '"')); };
    /* what the day record screen fires, and the change it asked occOps for */
    const fire = (w, en, rk, act, scope, day) => { const outcome = rk === 'diff' ? 'changed' : rk === 'none' ? 'skipped' : 'done', amount = outcome === 'changed' ? Math.round((en.income ? 1 : -1) * act * 100) / 100 : 0;
      const cc = { actual: true, outcome }; if (outcome === 'skipped') cc.skip = true; if (outcome === 'changed') cc.amount = amount;
      if (scope === 'future' && en.repeating && outcome === 'changed') { const ph = phOf(w, en);
        return ['RecordFuture', { Entry: en.id, Target: en.tid, Depth: en.path.length, Key: en.exKey, Day: day, First: !!en.first, Later: Object.keys(ph.ex || {}).filter(k => k > en.exKey).sort(), KeepNext: !!(ph.then && String(ph.then.date) > String(day)), Amount: amount, At: AT, Note: '' }, cc]; }
      return ['RecordDay', { Target: en.tid, Depth: en.path.length, Key: en.exKey, Outcome: outcome, Amount: amount, At: AT, Note: '' }, cc]; };
    const steps = [['planned'], ['diff', 12.5], ['none'], ['diff', 0], ['diff', 31]];
    let n6 = 0, unlike = 0; const bad6 = [];
    for (const id of ['r1', 'r2', 'r6']) for (const day of ['2026-11-02', '2026-11-06', '2026-11-09', '2026-11-12', '2026-11-16', '2026-11-17', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'])
      for (const s1 of steps) for (const s2 of [null, ...steps]) for (const scope of ['once', 'future']) {
        let w = sa(), wr = sa(), first = true;
        for (const st of [s1, s2]) { if (!st) continue; const en = BF.entryOn(w, id, day); if (!en) break;
          const [ev, a, cc] = fire(w, en, st[0], st[1], scope, day), ref = want(wr, BF.entryOn(wr, id, day), cc, scope, day); F.clear(); const got = JB.budgetChange(w, ev, a); n6++;
          if (got === F.FAIL) { bad6.push([id, day, s1, s2, scope, F.records()]); break; }
          const have = on(w, got); if (canon(have) !== canon(ref)) { bad6.push([id, day, s1, s2, scope, got]); break; }
          if (first && !(scope === 'future' && st[0] !== 'diff' && en.repeating)) { const old = JSON.parse(JSON.stringify(on(w, OCC(w, en, cc, scope, day))).replace(/"at":"\d{4}-\d{2}-\d{2}"/g, '"at":"' + AT + '"'));
            if (canon(have).replace(/"unplanned":true/g, '"was":null') !== canon(old)) unlike++; }
          w = have; wr = ref; first = false; } }
    C.ok('B6: every day record (as planned, a different cost or not at all; one occurrence or this and later; one record or two on the same occurrence; over overrides and phases two deep) from Budget\'s circuit leaves the atlas as the screen\'s old ops should (' + n6 + ' records)',
      n6 === 3960 && bad6.length === 0, n6 + ' ' + JSON.stringify(bad6.slice(0, 3)));
    C.ok('B6: a first record is as the screen\'s old ops made it, unplanned in place of was: null, apart from as planned or not at all for this and future occurrences', unlike === 0, String(unlike));
    /* a planned amount recorded as happening, then a different cost, then as planned again: the planned amount comes back */
    { let w = sa(); const go = (o, amt) => { const r = JB.budgetChange(w, 'RecordDay', { Target: 'r1', Depth: 0, Key: '2026-11-09', Outcome: o, Amount: amt, At: AT, Note: '' }); if (r !== F.FAIL) w = on(w, r); return r; };
      const r1 = go('done', 0), m1 = cl(w.items.r1.values.ex['2026-11-09']), r2 = go('changed', -27.5), m2 = cl(w.items.r1.values.ex['2026-11-09']), r3 = go('done', 0), m3 = w.items.r1.values.ex['2026-11-09'];
      C.ok('B6: a planned amount recorded as happening, then as a different cost, then as planned again is the planned amount again',
        [r1, r2, r3].every(r => r !== F.FAIL) && m1.amount === -25 && m2.amount === -27.5 && m2.was === -25 && m2.unplanned === undefined && m3.amount === -25 && m3.was === undefined && m3.outcome === 'done',
        JSON.stringify([m1, m2, m3])); }
    /* a different cost with no planned amount of its own: unplanned; as planned takes the amount off */
    { let w = sa(); const a = JB.budgetChange(w, 'RecordDay', { Target: 'r2', Depth: 0, Key: '2026-11-20', Outcome: 'changed', Amount: 950, At: AT, Note: '' }); w = a === F.FAIL ? w : on(w, a); const m = cl(w.items.r2.values.ex['2026-11-20']);
      const b = JB.budgetChange(w, 'RecordDay', { Target: 'r2', Depth: 0, Key: '2026-11-20', Outcome: 'done', Amount: 0, At: AT, Note: '' }); w = b === F.FAIL ? w : on(w, b);
      C.ok('B6: a different cost where the schedule had the amount is marked unplanned, and as planned takes its amount off',
        a !== F.FAIL && b !== F.FAIL && canon(m) === canon({ actual: true, amount: 950, at: AT, outcome: 'changed', unplanned: true }) && canon(w.items.r2.values.ex['2026-11-20']) === canon({ actual: true, at: AT, outcome: 'done' }),
        JSON.stringify([m, w.items.r2.values.ex])); }
    const recBad = [['an override that holds was: null (an old day record)', 'RecordDay', { Target: 'r1', Depth: 0, Key: '2026-11-09', Outcome: 'done', Amount: 0, At: AT, Note: '' }, w => { w.items.r1.values.ex['2026-11-09'] = { amount: -12, actual: true, outcome: 'changed', was: null }; }],
      ['an outcome that is not done, changed or skipped', 'RecordDay', { Target: 'r1', Depth: 0, Key: '2026-11-09', Outcome: 'maybe', Amount: 0, At: AT, Note: '' }],
      ['an amount with as planned', 'RecordDay', { Target: 'r1', Depth: 0, Key: '2026-11-09', Outcome: 'done', Amount: 5, At: AT, Note: '' }],
      ['an item that is not there', 'RecordDay', { Target: 'nope', Depth: 0, Key: '2026-11-09', Outcome: 'done', Amount: 0, At: AT, Note: '' }],
      ['a phase that is not there', 'RecordDay', { Target: 'r2', Depth: 1, Key: '2026-11-20', Outcome: 'done', Amount: 0, At: AT, Note: '' }],
      ['a key that is not a day', 'RecordDay', { Target: 'r1', Depth: 0, Key: '11-09', Outcome: 'done', Amount: 0, At: AT, Note: '' }],
      ['a record day that is not a day', 'RecordDay', { Target: 'r1', Depth: 0, Key: '2026-11-09', Outcome: 'done', Amount: 0, At: 'today', Note: '' }],
      ['a later day with no override', 'RecordFuture', { Entry: 'r1', Target: 'r1', Depth: 0, Key: '2026-11-09', Day: '2026-11-09', First: false, Later: ['2026-11-10'], KeepNext: true, Amount: -9, At: AT, Note: '' }]];
    recBad.forEach(([why, ev, a, f]) => { const w = sa(); if (f) f(w); F.clear(); const r = JB.budgetChange(w, ev, a), rr = F.records();
      C.ok('B6: Budget\'s circuit refuses ' + why + ': the record fails alone, recorded in budget:' + ev + ', nothing saved',
        r === F.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
  }
  {
    const c = SCREEN_CASES.find(x => x.name === 'record a different cost'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b6test' }; HW.__exp7ViewsPropose = { b6test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0], ex = sv ? sv.ops.find(o => /\/ex(\/|$)/.test(o.path)) : null, mk = ex ? (/\/ex$/.test(ex.path) ? Object.values(ex.value)[0] : ex.value) : null;
    C.ok('B6: saving the day record on Budget\'s screen saves the record Budget\'s circuit made, through the views host',
      got.length === 1 && sv.src === 'journal:save' && sv.ops.every(o => /^items\/[^/]+\/values\//.test(o.path)) && !!mk && mk.actual === true && mk.outcome === 'changed' && mk.amount === -14.2
      && (mk.unplanned === true || typeof mk.was === 'number') && HW.Exp7Fail.records().length === 0,
      JSON.stringify(got).slice(0, 700) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }
  /* phase B7 (Exp7 1.8.147, language 13): alternatives. Adding one (NewAlternative, Budget.AddAlternative) and the marks
   * preferred (PreferChoice, Budget.Prefer) and unavailable (ChoiceUnavailable, Budget.Unavailable), on the day item page
   * and in the alternatives panel. The circuit's changes are compared with the screens' old ops: the add alternative
   * save, the panel's preferred op and restrictOps. A mark the old ops took off by writing null is taken off by dropping
   * the key, so null and no key read the same here. Made-up data only. */
  C.ok('B7: Budget\'s circuit shares Budget.AddAlternative, Prefer and Unavailable and handles NewAlternative, PreferChoice and ChoiceUnavailable',
    ['AddAlternative', 'Prefer', 'Unavailable'].every(f => new RegExp('Budget\\.' + f + '!').test(pub)) && !!bud
    && ['NewAlternative', 'PreferChoice', 'ChoiceUnavailable'].every(e => bud.circuit.decls.some(d => d.kind === 'subscribe' && new RegExp(e).test(d.name + (d.event || '')))), pub);
  {
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JB.journalApplyOps(ops, x); return x; };
    const norm = w => { w = cl(w); for (const it of Object.values(w.items)) { if (it.alts && it.alts.pref === null) delete it.alts.pref; if (it.state && it.state.userPick === null) delete it.state.userPick;
      delete it.jreq; delete it.blueprint; if (it.state && !Object.keys(it.state).length) delete it.state; if (it.alts === null) delete it.alts; } return w; };
    const aa = (sv, alts, state) => { const w = { meta: { budget: 1, calId: 'cal', boardIds: { expense: 'be' } }, joys: {}, components: { cal: { items: ['item:s', 'item:m1', 'item:m2'] }, be: { items: ['item:s'] } },
      items: { s: { id: 's', name: 'Gas', values: sv }, m1: { id: 'm1', name: 'Bus', values: { flow: 'out', amount: -3 } }, m2: { id: 'm2', name: 'Bike', values: { flow: 'out', amount: 0 } } } };
      if (alts) w.items.s.alts = alts; if (state) w.items.s.state = state; return w; };
    const steps = [];
    for (const flow of ['in', 'out', undefined]) for (const type of ['expense', '', undefined]) for (const consume of [true, false, undefined]) for (const charge of ['per', '', undefined]) {
      const v = { amount: -10, date: '2026-11-02' }; if (flow !== undefined) v.flow = flow; if (type !== undefined) v.type = type; if (consume !== undefined) v.consume = consume; if (charge !== undefined) v.charge = charge; steps.push(v); }
    const altsSets = [null, { name: 'Ways', members: ['item:s', 'item:m1'] }, { name: 'Ways', members: ['item:s', 'item:m1', 'item:m2'], pref: 'item:m1', unavail: ['item:m2'] }];
    const drafts = [{}, { repeat: 'none' }, { repeat: 'every', every: 7 }, { repeat: 'mdays', mdays: '1, 15' }, { repeat: 'every', every: 3, time: '7:30 pm' }, { time: '07:05' }];
    let n7 = 0; const bad7 = [];
    for (const sv of steps) for (const A of altsSets) for (const d of drafts) for (const pref of [true, false]) for (const amount of [0, 12.5]) {
      const w = aa(cl(sv), cl(A)), when = '2026-11-30', id = 'nX', name = 'Train', cname = A ? '' : 'Getting there';
      /* the screen's old add alternative save */
      const s2 = w.items.s.values, sIn = s2.flow === 'in', b = { flow: sIn ? 'in' : 'out', amount: (sIn ? 1 : -1) * amount, date: when };
      if (s2.type) b.type = s2.type; if (s2.consume != null) b.consume = s2.consume; if (s2.charge) b.charge = s2.charge;
      const ops = [{ path: 'items/' + id, op: 'add', value: { id, name, values: JB.journalRepeat(d, b, when), state: {}, alts: null, jreq: [], blueprint: null } }, { path: 'components/cal/items', op: 'add', value: 'item:' + id }];
      if (!A) { const av = { name: cname, members: ['item:s', 'item:' + id] }; if (pref) av.pref = 'item:' + id; ops.push({ path: 'items/s/alts', op: 'set', value: av }); }
      else { ops.push({ path: 'items/s/alts/members', op: 'set', value: A.members.concat(['item:' + id]) }); if (pref) ops.push({ path: 'items/s/alts/pref', op: 'ref', value: 'item:' + id }); }
      const rv = JB.journalRepeat(d, {}, when); F.clear();
      const got = JB.budgetChange(w, 'NewAlternative', { Item: id, Step: 's', Name: name, Category: cname, Preferred: pref, Amount: amount, When: when, Repeat: String(rv.repeat || ''), Every: rv.repeat === 'every' ? rv.every : 0, Days: rv.on || [], Time: String(rv.time || '') });
      n7++; if (got === F.FAIL) { bad7.push(['refused', sv, A, d, F.records()]); continue; }
      /* 1.8.148: the old save went through syncCalPlanOps, which put the new item on its type's board; the circuit now does too */
      if (canon(norm(on(w, W.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w })))) !== canon(norm(on(w, got)))) bad7.push(['differs', sv, A, d, pref, amount, got]); }
    C.ok('B7: every new alternative (to an item coming in or going out, with or without a type, consume and charge; the first choice or a later one; preferred or not; each repeat and time) from Budget\'s circuit leaves the atlas as the screen\'s old save did',
      n7 === 5832 && bad7.length === 0, n7 + ' ' + JSON.stringify(bad7.slice(0, 2)).slice(0, 800));
    const prefs = [undefined, null, 'item:s', 'item:m1', 'item:m2'], unavs = [undefined, [], ['item:m2'], ['item:m1', 'item:m2']], picks = [undefined, { userPick: null }, { userPick: 'item:m1' }, { userPick: 'item:m2' }];
    let nm = 0, offRefused = 0; const badm = [];
    for (const pr of prefs) for (const un of unavs) for (const st of picks) for (const mid of ['s', 'm1', 'm2']) {
      const A = { name: 'Ways', members: ['item:s', 'item:m1', 'item:m2'] }; if (pr !== undefined) A.pref = pr; if (un !== undefined) A.unavail = cl(un);
      const w = aa({ flow: 'out', amount: -10 }, A, st && cl(st)), ref = 'item:' + mid, off = (un || []).includes(ref), was = A.pref === ref, nw = norm(w);
      F.clear(); const p = JB.budgetChange(nw, 'PreferChoice', { Cat: 's', Member: mid }); nm++;
      if (p === F.FAIL) { if (off && !was) offRefused++; else badm.push(['prefer refused', pr, un, mid]); }
      else if (canon(norm(on(w, [{ path: 'items/s/alts/pref', op: 'ref', value: was ? null : ref }]))) !== canon(norm(on(nw, p)))) badm.push(['prefer differs', pr, un, mid]);
      F.clear(); const u = JB.budgetChange(nw, 'ChoiceUnavailable', { Cat: 's', Member: mid }); nm++;
      if (u === F.FAIL) badm.push(['unavailable refused', pr, un, st, mid]);
      else if (canon(norm(on(w, W.restrictOps('s', cl(w.items.s), mid).ops))) !== canon(norm(on(nw, u)))) badm.push(['unavailable differs', pr, un, st, mid]); }
    C.ok('B7: every mark preferred or unavailable (on or off, with or without a preferred, unavailable or picked choice) from Budget\'s circuit leaves the atlas as the old ops did, a mark taken off by dropping its key',
      nm === 480 && badm.length === 0 && offRefused === 48, nm + ' ' + offRefused + ' ' + JSON.stringify(badm.slice(0, 3)));
    { const w = aa({ flow: 'out', amount: -10 }, { name: 'Ways', members: ['item:s', 'item:m1', 'item:m2'], pref: 'item:m1' }, { userPick: 'item:m1', prev: 'item:s' });
      const u = JB.budgetChange(w, 'ChoiceUnavailable', { Cat: 's', Member: 'm1' }), w2 = u === F.FAIL ? null : on(w, u);
      C.ok('B7: a preferred choice in use marked unavailable loses the mark and stops being picked; the item\'s other state stays',
        !!w2 && canon(w2.items.s.alts) === canon({ name: 'Ways', members: ['item:s', 'item:m1', 'item:m2'], unavail: ['item:m1'] }) && canon(w2.items.s.state) === canon({ prev: 'item:s' }) && u.every(o => o.op === 'set' || o.op === 'drop'),
        JSON.stringify(u)); }
    const w0 = () => aa({ flow: 'out', amount: -10 }, { name: 'Ways', members: ['item:s', 'item:m1'] }), alt = o => Object.assign({ Item: 'n1', Step: 's', Name: 'X', Category: '', Preferred: true, Amount: 1, When: '2026-11-30', Repeat: '', Every: 0, Days: [], Time: '' }, o);
    const altBad = [['an empty name', 'NewAlternative', alt({ Name: '' })], ['an id that is taken', 'NewAlternative', alt({ Item: 'm1' })], ['an item to replace that is not there', 'NewAlternative', alt({ Step: 'nope' })],
      ['an amount below 0', 'NewAlternative', alt({ Amount: -1 })], ['a first alternative with no category name', 'NewAlternative', alt({}), w => { delete w.items.s.alts; }],
      ['an item to replace with no values', 'NewAlternative', alt({}), w => { delete w.items.s.values; }],
      ['preferring an item that is not one of the choices', 'PreferChoice', { Cat: 's', Member: 'm2' }], ['preferring on an item with no choices', 'PreferChoice', { Cat: 'm1', Member: 'm1' }],
      ['preferring a choice marked unavailable', 'PreferChoice', { Cat: 's', Member: 'm1' }, w => { w.items.s.alts.unavail = ['item:m1']; }],
      ['marking unavailable an item that is not one of the choices', 'ChoiceUnavailable', { Cat: 's', Member: 'm2' }],
      ['a mark on choices whose preferred was saved as null', 'PreferChoice', { Cat: 's', Member: 'm1' }, w => { w.items.s.alts.pref = null; }]];
    altBad.forEach(([why, ev, a, f]) => { const w = w0(); if (f) f(w); F.clear(); const r = JB.budgetChange(w, ev, a), rr = F.records();
      C.ok('B7: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === F.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
  }
  {
    const c = SCREEN_CASES.find(x => x.name === 'new alternative, time picker'), H = await homeOn(load, 'base', c, 390), HW = H.W, h = H.h, got = [];
    h.context = { id: 'b7test' }; HW.__exp7ViewsPropose = { b7test: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve(null); } };
    HW.__budgetUi.picking = ''; HW.__budgetUi.draft.amount = '4.00'; HW.Exp7Fail.clear(); await h.saveJournal();
    const sv = got[0], it = sv ? sv.ops.find(o => /^items\/n/.test(o.path)) : null;
    C.ok('B7: saving a new alternative on Budget\'s screen saves the change Budget\'s circuit made, through the views host',
      got.length === 1 && sv.src === 'journal:save' && !!it && it.op === 'set' && it.value.name === 'Bike' && it.value.values.time === '07:15' && it.value.values.amount === -4
      && sv.ops.some(o => o.path === 'items/drive/alts/members' && o.op === 'add' && o.value === 'item:' + it.value.id)
      && sv.ops.some(o => o.path === 'items/drive/alts/pref' && o.value === 'item:' + it.value.id) && HW.Exp7Fail.records().length === 0,
      JSON.stringify(got).slice(0, 800) + JSON.stringify(HW.Exp7Fail.records()).slice(0, 400));
  }
  /* phase B8 (Exp7 1.8.148, language 14): requirements. Adding one in the alternatives panel (NewRequirement,
   * Budget.AddRequirement), removing one (RemoveRequirement, Budget.DropRequirement) and reusing one for another choice
   * (ReuseRequirement, Budget.CopyRequirement). Each is compared with the panel's old ops put through syncCalPlanOps, which
   * is what the old save did. 1.8.148 also puts right what B2, B3 and B7 left out: a new item the circuit adds to the
   * calendar joins its type's board and the plan, as syncCalPlanOps did. Made-up data only. */
  C.ok('B8: Budget\'s circuit shares Budget.AddRequirement, DropRequirement and CopyRequirement and handles NewRequirement, RemoveRequirement and ReuseRequirement',
    ['AddRequirement', 'DropRequirement', 'CopyRequirement'].every(f => new RegExp('Budget\\.' + f + '!').test(pub)) && !!bud
    && ['NewRequirement', 'RemoveRequirement', 'ReuseRequirement'].every(e => bud.circuit.decls.some(d => d.kind === 'subscribe' && new RegExp(e).test(d.name + (d.event || '')))), pub);
  {
    /* the panel's old ops are gone from the lean since 1.8.149; fixtures/budget-1.8.148-saves.js keeps them to compare with */
    const Wq = await load({ patch: s => s.replace('  var PENDING = null;\n', '  var PENDING = null;\n' + OLD148 + '  root.__req = { reqAddOps: reqAddOps, reqDropOps: reqDropOps, copyReq: copyReq, schedFrom: schedFrom };\n') });
    const Q = Wq.__req, JQ = Wq.Exp7Journal, FQ = Wq.Exp7Fail; await Wq.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JQ.journalApplyOps(ops, x); return x; }, sync = (w, ops) => Wq.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w });
    const norm = w => { w = cl(w); for (const it of Object.values(w.items)) for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; return w; };
    const r2 = x => Math.round(x * 100) / 100, ch = (w, ev, a) => { FQ.clear(); return JQ.budgetChange(w, ev, a); };
    const base = (xv, extra) => ({ meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be' } }, joys: {},
      components: { cal: { items: ['item:x', 'item:s'] }, be: { items: ['item:x', 'item:s'] }, reqs: { items: ['item:s'] } },
      items: Object.assign({ x: { id: 'x', name: 'Train', values: xv }, s: { id: 's', name: 'Gas', values: { type: 'expense', flow: 'out', amount: -40, date: '2026-11-01', forAlt: 'item:car' } } }, extra || {}) });
    const tally = { add: [0, 0], drop: [0, 0], copy: [0, 0] }, bad8 = [], mark = (k, ok, why) => { tally[k][ok ? 0 : 1]++; if (!ok && bad8.length < 4) bad8.push(why); };
    for (const xv of [{ flow: 'out', amount: -3 }, { flow: 'out', amount: -3, category: 'Commute' }]) for (const rep of [['once'], ['monthdays', '1, 15'], ['monthdays', '31'], ['every', '', '1'], ['every', '', '7']])
    for (const until of ['', '2027-01-31']) for (const amt of ['', '0', '12.345', '5']) for (const replaces of ['', 's']) for (const start of ['2026-12-01', '2026-12-20']) {
      const w = base(cl(xv)), RS = Q.schedFrom({ rep: rep[0], rdays: rep[1], revery: rep[2], runtil: until }, start, null); if (!RS.ok) { mark('add', false, ['sched', RS.error]); continue; }
      const ra = amt === '' ? NaN : +amt, P = RS.patch;
      const rv = Object.assign({ type: 'expense', flow: 'out', consume: true, allDay: true, charge: 'per', forAlt: 'item:x', amount: ra > 0 ? -r2(ra) : 0 }, P);
      if (xv.category != null) rv.category = xv.category; if (replaces) rv.replaces = 'item:' + replaces;
      const old = on(w, sync(w, Q.reqAddOps(w, 'rq', 'Pass', rv)));
      const got = ch(w, 'NewRequirement', { Item: 'rq', For: 'x', Name: 'Pass', Amount: ra > 0 ? r2(ra) : 0, When: P.date, Repeat: P.repeat, Every: P.repeat === 'every' ? P.every : 0, Days: P.repeat === 'monthdays' ? P.on : [], Until: P.until || '', Replaces: replaces });
      mark('add', got !== FQ.FAIL && canon(norm(old)) === canon(norm(on(w, got))), ['add', rep, until, amt, replaces, got === FQ.FAIL ? FQ.records() : got]); }
    for (const where of [[], ['cal'], ['cal', 'be'], ['cal', 'be', 'reqs'], ['reqs']]) for (const shape of ['plain', 'factors']) {
      const rq = { id: 'rq', name: 'Pass', values: { type: 'expense', forAlt: 'item:x', amount: -5 } }; if (shape === 'factors') { rq.factors = {}; rq.state = {}; }
      const w = base({ flow: 'out' }, { rq }); for (const k of where) w.components[k].items.push('item:rq');
      const got = ch(w, 'RemoveRequirement', { Item: 'rq' });
      mark('drop', got !== FQ.FAIL && canon(on(w, sync(w, Q.reqDropOps(w, 'rq')))) === canon(on(w, got)), ['drop', where, shape]); }
    for (const repeat of [undefined, 'once', 'every', 'monthdays', 'monthly']) for (const date of [undefined, '2026-10-03', '2027-02-01']) for (const until of [undefined, '2026-12-10', '2027-06-30'])
    for (const extra of [{}, { ex: { '2026-10-03': { skip: true } }, then: { date: '2027-03-01', amount: -9 }, replaces: 'item:s', category: 'Fun' }, { copyOf: 'item:s' }]) for (const dropOld of [false, true]) {
      const v = Object.assign({ type: 'expense', flow: 'out', consume: true, allDay: true, charge: 'per', forAlt: 'item:car', amount: -12 }, cl(extra));
      if (repeat) v.repeat = repeat; if (repeat === 'every') v.every = 14; if (repeat === 'monthdays') v.on = [5, 20]; if (date) v.date = date; if (until) v.until = until;
      const ex = { r: { id: 'r', name: 'Helmet', values: v }, t: { id: 't', name: 'Bike', values: { flow: 'out', amount: -1, date: '2026-12-15' } } };
      if (dropOld) ex.old = { id: 'old', name: 'Helmet (Bike)', values: { forAlt: 'item:t', copyOf: 'item:r', amount: -12 } };
      const w = base({ flow: 'out' }, ex); if (dropOld) w.components.cal.items.push('item:old');
      const cr = Q.copyReq(w, null, 'r', 't', []), old = on(w, sync(w, (dropOld ? Q.reqDropOps(w, 'old') : []).concat(cr.ops))), ov = old.items[cr.id].values;
      const got = ch(w, 'ReuseRequirement', { Item: cr.id, From: 'r', To: 't', Name: old.items[cr.id].name, When: ov.date && ov.date !== v.date ? ov.date : '', KeepUntil: 'until' in ov, Drop: dropOld ? 'old' : '' });
      mark('copy', got !== FQ.FAIL && canon(norm(old)) === canon(norm(on(w, got))), ['copy', canon(v), dropOld, got === FQ.FAIL ? FQ.records() : '']); }
    C.ok('B8: every new requirement (with or without a category or a choice it replaces; each repeat, end date and cost), every removal (on any of the boards) and every reuse for another choice (with or without an earlier copy to take away) from Budget\'s circuit leaves the atlas as the panel\'s old save did',
      canon(tally) === canon({ add: [320, 0], drop: [10, 0], copy: [270, 0] }) && bad8.length === 0, canon(tally) + ' ' + JSON.stringify(bad8).slice(0, 900));
    /* the plan and the type boards: syncCalPlanOps adds nothing to what the circuit saved; with the plan named but not
       there, the circuit leaves the item off the plan where the old save made the plan up */
    let nj = 0, sameJ = 0, madeUp = 0; const badJ = [];
    for (const plan of ['reqs', 'none', 'missing']) for (const own of [false, true]) for (const type of [undefined, 'expense', 'income', '', 'asset', 'debt']) {
      const A = { meta: { budget: 1, calId: 'cal', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
        components: { cal: { items: ['item:s'] }, be: { items: ['item:s'] }, bi: { items: [] }, ba: { items: [] }, bd: { items: [] }, reqs: { items: [] } },
        items: { s: { id: 's', name: 'Gas', values: { flow: type === 'income' ? 'in' : 'out', amount: -40, date: '2026-11-01' } } } };
      if (plan !== 'none') A.meta.planId = 'reqs'; if (plan === 'missing') delete A.components.reqs; if (own) A.meta.planOwn = true; if (type !== undefined) A.items.s.values.type = type;
      for (const [ev, a] of [['NewCost', { Item: 'n1', Name: 'Swim', Amount: 5, When: '2026-12-02', Repeat: 'once', Every: 0, Days: [], Time: '' }],
        ['NewPay', { Item: 'n2', Name: 'Job', Gross: 100, Net: 100, Lines: [], When: '2026-12-02', Repeat: '', Every: 0, Days: [], Time: '' }],
        ['NewAlternative', { Item: 'n4', Step: 's', Name: 'Bike', Category: 'Ways', Preferred: false, Amount: 5, When: '2026-12-02', Repeat: 'once', Every: 0, Days: [], Time: '' }],
        ['NewRequirement', { Item: 'n5', For: 's', Name: 'Helmet', Amount: 5, When: '2026-12-02', Repeat: 'once', Every: 0, Days: [], Until: '', Replaces: '' }],
        ['NewAsset', { Item: 'n3', Name: 'Cash', Kind: 'cash', Amount: 5, When: '2026-12-02' }]]) {
        const got = ch(A, ev, a); nj++; if (got === FQ.FAIL) { badJ.push([ev, plan, own, type, FQ.records()]); continue; }
        const was = on(A, sync(A, got)), now = on(A, got);
        if (canon(was) === canon(now)) sameJ++; else if (plan === 'missing' && canon(Object.assign({}, was.components, { reqs: undefined })) === canon(Object.assign({}, now.components, { reqs: undefined })) && canon(was.items) === canon(now.items)) madeUp++;
        else if (badJ.length < 4) badJ.push([ev, plan, own, type, canon(was.components), canon(now.components)]); } }
    C.ok('B8: a new activity, pay, alternative, requirement or asset from Budget\'s circuit is on its type\'s board and the plan as the old save put it (the plan left out when it is its own, the item is an asset or a debt, or no plan is named); a plan named but not there is not made up',
      nj === 180 && badJ.length === 0 && sameJ + madeUp === 180 && madeUp > 0, nj + ' ' + sameJ + ' ' + madeUp + ' ' + JSON.stringify(badJ).slice(0, 900));
    { const w = base({ flow: 'out', amount: -3 }), got = ch(w, 'NewRequirement', { Item: 'rq', For: 'x', Name: 'Pass', Amount: 5, When: '2026-12-01', Repeat: 'once', Every: 0, Days: [], Until: '', Replaces: '' }), w2 = got === FQ.FAIL ? null : on(w, got);
      C.ok('B8: a new requirement is an expense for its choice, all day, charged each time, on the expense board, the calendar and the plan, with no board named null',
        !!w2 && canon(w2.items.rq.values) === canon({ type: 'expense', flow: 'out', consume: true, charge: 'per', allDay: true, amount: -5, date: '2026-12-01', repeat: 'once', forAlt: 'item:x' })
        && ['be', 'cal', 'reqs'].every(k => w2.components[k].items.includes('item:rq')) && !('null' in w2.components) && !('alts' in w2.items.rq) && !('jreq' in w2.items.rq), JSON.stringify(got).slice(0, 600)); }
    const rqa = o => Object.assign({ Item: 'rq', For: 'x', Name: 'Pass', Amount: 5, When: '2026-12-01', Repeat: 'once', Every: 0, Days: [], Until: '', Replaces: '' }, o);
    const cpa = o => Object.assign({ Item: 'cp', From: 's', To: 'x', Name: 'Gas (Train)', When: '', KeepUntil: false, Drop: '' }, o);
    const reqBad = [['a requirement with no name', 'NewRequirement', rqa({ Name: '' })], ['a cost below 0', 'NewRequirement', rqa({ Amount: -1 })], ['a first date that is not a date', 'NewRequirement', rqa({ When: '12/1' })],
      ['no repeat', 'NewRequirement', rqa({ Repeat: '' })], ['an end date on a requirement that happens once', 'NewRequirement', rqa({ Until: '2027-01-01' })], ['an id that is taken', 'NewRequirement', rqa({ Item: 's' })],
      ['a choice that is not there', 'NewRequirement', rqa({ For: 'nope' })], ['a requirement to replace that is not there', 'NewRequirement', rqa({ Replaces: 'nope' })],
      ['removing an item that is not a requirement', 'RemoveRequirement', { Item: 'x' }], ['removing an item that is not there', 'RemoveRequirement', { Item: 'nope' }],
      ['reusing a requirement that is not there', 'ReuseRequirement', cpa({ From: 'nope' })], ['reusing for a choice that is not there', 'ReuseRequirement', cpa({ To: 'nope' })],
      ['reusing with an id that is taken', 'ReuseRequirement', cpa({ Item: 'x' })], ['taking away an earlier copy that is not a requirement', 'ReuseRequirement', cpa({ Drop: 'x' })]];
    reqBad.forEach(([why, ev, a]) => { const w = base({ flow: 'out', amount: -3 }), r = ch(w, ev, a), rr = FQ.records();
      C.ok('B8: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FQ.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
  }
  {
    const cm = L0.load('mapdrop', 'it := struct{name:string}\natlas := struct{items:[string]it}\nGo(K:[]string)<transacts><decides>:void = { set Atlas.items -= K }\nDrop.Subscribe(Go)\n', [], ['items'], []);
    const A = { items: { a: { name: 'A' }, b: { name: 'B' } } }, p = cm === F.FAIL ? F.FAIL : L0.propose(cm, 'Drop', { K: ['a'] }, A), q = cm === F.FAIL ? F.FAIL : L0.propose(cm, 'Drop', { K: ['a', 'zz'] }, A);
    C.ok('language 14: set Atlas.<map> -= keys takes entries out as drop ops; a key that is not there fails the handler and nothing is taken out',
      p !== F.FAIL && p.done === 1 && p.ops.length === 1 && p.ops[0].op === 'drop' && p.ops[0].path === 'items/a' && q !== F.FAIL && q.done === 0 && q.failed === 1 && !(q.ops || []).length,
      JSON.stringify([p, q]).slice(0, 600));
  }
  {
    /* B8 on the alternatives panel: its own actions, saved through a views host, on a made-up activity. A first alternative
       (the panel's own ops, which threw before 1.8.148: a local rd hid rd() in alt2Save), then a requirement added, removed,
       added for the choice in use, reused for the other choice and taken back */
    const Wp = await load(); await Wp.Exp7Lang.ready; const BF = Wp.BudgetFlows, JP = Wp.Exp7Journal, FP = Wp.Exp7Fail, got = [];
    const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
      components: { cal: { items: ['item:swim'] }, be: { items: ['item:swim'] }, bi: { items: [] }, ba: { items: [] }, bd: { items: [] }, reqs: { items: ['item:swim'] } },
      items: { swim: { id: 'swim', name: 'Swim class', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -6, date: '2026-12-01', repeat: 'every', every: 14, allDay: true } } } };
    Wp.__exp7ViewsPropose = { b8p: (ops, proc, src) => { got.push(src); JP.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
    const V = { id: 'b8p', atlasW: A, open: {} }, on = id => Object.keys(A.components).filter(k => A.components[k].items.includes('item:' + id)).sort().join(), find = n => Object.keys(A.items).find(k => A.items[k].name === n);
    FP.clear(); let threw = '';
    try { await BF.act(V, 'alt2:addalt:swim'); V.form.cname = 'Exercise'; await BF.act(V, 'alt2:ok'); Object.assign(V.form, { aname: 'Running club', aamount: '4', adate: '2026-12-01', rep: 'same' }); await BF.act(V, 'alt2:ok'); } catch (x) { threw = String(x); }
    const run = find('Running club'), cat = V.alt2 && V.alt2.item;
    C.ok('B8: the alternatives panel adds a first alternative (its own save), under the category named', !threw && !!run && !!cat && A.items[cat].alts.members.join() === 'item:swim,item:' + run && !('pref' in A.items[cat].alts), threw + JSON.stringify(A.items[cat]));
    await BF.act(V, 'alt2:addreq:' + run); Object.assign(V.form, { rname: 'Running shoes', ramount: '80', rdate: '2026-12-05', rep: 'once' }); await BF.act(V, 'alt2:ok');
    const sh = find('Running shoes'), shv = sh && A.items[sh].values;
    C.ok('B8: the panel adds a requirement through Budget\'s circuit: an expense for the choice on the expense board, the calendar and the plan',
      !!sh && got.includes('alt2:req') && shv.forAlt === 'item:' + run && shv.amount === -80 && shv.repeat === 'once' && on(sh) === 'be,cal,reqs' && FP.records().length === 0, JSON.stringify([got, A.items[sh], on(sh), FP.records()]));
    await BF.act(V, 'alt2:rmreq:' + sh);
    C.ok('B8: the panel removes the requirement through Budget\'s circuit: off every board and out of the items', got.includes('alt2:rmreq') && !(sh in A.items) && on(sh) === '' && FP.records().length === 0, JSON.stringify(got));
    await BF.act(V, 'alt2:addreq:swim'); Object.assign(V.form, { rname: 'Swim cap', ramount: '12', rdate: '2026-12-01', rep: 'once' }); await BF.act(V, 'alt2:ok');
    const cap = find('Swim cap'); await BF.act(V, 'prop:new:' + cat + '/' + run); const pid = (BF.proposals(A)[0] || {}).id;
    await BF.act(V, 'prop:rv:' + pid + '/' + cap + '/reuse'); const cp = Object.keys(A.items).find(k => A.items[k].values && A.items[k].values.copyOf === 'item:' + cap);
    C.ok('B8: answering reuse on the requirements review copies the requirement for the other choice through Budget\'s circuit, on the expense board, the calendar and the plan',
      !!pid && !!cp && got.includes('prop:review') && A.items[cp].values.forAlt === 'item:' + run && A.items[cp].values.amount === -12 && on(cp) === 'be,cal,reqs' && A.items[cap].values.forAlt === 'item:swim' && FP.records().length === 0, JSON.stringify([pid, A.items[cp], FP.records()]));
    await BF.act(V, 'prop:rv:' + pid + '/' + cap + '/own');
    C.ok('B8: changing that answer to own takes the copy away through Budget\'s circuit; the requirement it copied stays', !(cp in A.items) && on(cp) === '' && cap in A.items && FP.records().length === 0, JSON.stringify(got));
  }
  /* phase B9 (Exp7 1.8.149, language 14): the plan switch. Accept on the alternatives panel's proposal (AcceptProposal,
   * Budget.Switch) and on the journal's requirements review (AcceptSwitch, Budget.SwitchReviewed: the copies for Reuse, the
   * requirements written on the review, then the switch). Each is compared with the old save (acceptOps, and acceptChoice's
   * ops) put through syncCalPlanOps, as submitViews saved them. Made-up data only. */
  C.ok('B9: Budget\'s circuit shares Budget.Switch and SwitchReviewed and handles AcceptProposal and AcceptSwitch',
    ['Switch', 'SwitchReviewed'].every(f => new RegExp('Budget\\.' + f + '!').test(pub)) && !!bud
    && ['AcceptProposal', 'AcceptSwitch'].every(e => bud.circuit.decls.some(d => d.kind === 'subscribe' && new RegExp(e).test(d.name + (d.event || '')))), pub);
  {
    const Ws = await load({ patch: s => s.replace('  var PENDING = null;\n', '  var PENDING = null;\n' + OLD148 + '  root.__sw = { oldAcceptOps: oldAcceptOps, oldAcceptChoice: oldAcceptChoice, switchOps: switchOps, acceptChoice: acceptChoice, selectedRef: selectedRef };\n') });
    const Q = Ws.__sw, JS = Ws.Exp7Journal, FS = Ws.Exp7Fail; await Ws.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JS.journalApplyOps(ops, x); return x; }, sync = (w, ops) => Ws.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w });
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; return w; };
    const ch = (w, ev, a) => { FS.clear(); return JS.budgetChange(w, ev, a); };
    const ex9 = (o) => { const ev = (amount, date, more) => Object.assign({ type: 'expense', flow: 'out', consume: true, charge: 'per', amount, date, allDay: true }, more);
      const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi' } }, joys: {},
        components: { cal: { items: ['item:cat', 'item:r1', 'item:r2'] }, be: { items: ['item:cat', 'item:r1', 'item:r2'] }, bi: { items: [] }, reqs: { items: ['item:cat', 'item:r1', 'item:r2'] } },
        items: { cat: { id: 'cat', name: 'Getting there', values: { isCategory: true, type: 'expense', flow: 'out' }, alts: { name: 'Getting there', members: ['item:a', 'item:b', 'item:c'] } },
          a: { id: 'a', name: 'Car', values: ev(-40, '2026-11-01', { repeat: 'every', every: 7 }) }, b: { id: 'b', name: 'Bike', values: ev(-2, o.bdate || '2026-12-10', { repeat: 'once' }) },
          c: { id: 'c', name: 'Bus', values: ev(-3, '2026-11-15', { repeat: 'once' }) }, r1: { id: 'r1', name: 'Gas', values: ev(-30, '2026-11-03', { repeat: 'every', every: 10, forAlt: 'item:a' }) },
          r2: { id: 'r2', name: 'Parking', values: ev(-5, '2026-12-20', { repeat: 'monthdays', on: [1, 15], forAlt: 'item:a' }) } } };
      if (o.until) A.items.r1.values.until = o.until; if (o.state) A.items.cat.state = cl(o.state); if (o.pref) A.items.cat.alts.pref = o.pref; if (o.unavail) A.items.cat.alts.unavail = cl(o.unavail);
      if (o.bcat) A.items.b.values.category = o.bcat; if (o.oldReview) A.items.b.values.reqReview = { r9: { d: 'none' } }; return A; };
    const tally = { panel: [0, 0], journal: [0, 0] }, bad9 = [], mark = (k, ok, why) => { tally[k][ok ? 0 : 1]++; if (!ok && bad9.length < 4) bad9.push(why); };
    let prevNull = 0;
    for (const state of [null, { userPick: 'item:a' }, { userPick: 'item:a', prev: 'item:c' }, { userPick: 'item:c' }]) for (const pref of [undefined, 'item:a', 'item:b']) for (const unavail of [undefined, [], ['item:c']])
    for (const reviews of [{}, { r1: { d: 'own' } }, { r1: { d: 'own', ref: 'item:r2' } }, { r1: { d: 'reuse', ref: 'item:r2' }, r2: { d: 'none' } }, { r2: { d: 'none' } }]) for (const oldReview of [false, true]) {
      const w = ex9({ state, pref, unavail, oldReview }), cur = Q.selectedRef(w, 'cat'), p = { cat: 'cat', to: 'item:b', from: cur, reviews: cl(reviews) };
      const old = on(w, sync(w, Q.oldAcceptOps(w, p))); if (old.items.cat.state.prev === null) { delete old.items.cat.state.prev; prevNull++; }
      FS.clear(); const got = Q.switchOps(w, p);
      mark('panel', got !== FS.FAIL && canon(norm(old)) === canon(norm(on(w, got))), ['panel', state, pref, unavail, reviews, got === FS.FAIL ? FS.records() : '']); }
    const extras = [{ name: 'Helmet', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -25, date: '2026-12-10', repeat: 'once', allDay: true } },
      { name: 'Lock', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -0, date: '2026-12-12', allDay: true } },
      { name: 'Tune-up', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -12.5, date: '2026-12-15', repeat: 'every', every: 30, time: '08:30', allDay: false } },
      { name: 'Lights', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -4, date: '2026-12-11', repeat: 'monthdays', on: [11, 25], allDay: true } }];
    for (const a1 of [null, 'reuse', 'own', 'none']) for (const a2 of [null, 'reuse', 'none']) for (const ex of [[], [0], [1, 2], [3]]) for (const bdate of ['2026-12-10', '2026-10-01'])
    for (const until of [undefined, '2026-12-05', '2027-03-01']) for (const bcat of [undefined, 'Commute']) for (const state of [null, { userPick: 'item:a' }]) {
      const w = ex9({ bdate, until, bcat, state }), answers = [], extra = ex.map(i => cl(extras[i]));
      if (a1) answers.push({ id: 'r1', d: a1 }); if (a2) answers.push({ id: 'r2', d: a2 });
      const o = Q.oldAcceptChoice(w, { atlasW: w }, 'cat', 'item:b', cl(answers), cl(extra)), old = on(w, sync(w, o.ops));
      if (old.items.cat.state.prev === null) { delete old.items.cat.state.prev; prevNull++; }
      /* a requirement written on the review takes the new choice's category, as one from the panel does */
      if (bcat) for (const k of Object.keys(old.items)) if (!(k in w.items) && old.items[k].values.forAlt === 'item:b' && !old.items[k].values.copyOf) old.items[k].values.category = bcat;
      FS.clear(); const r = Q.acceptChoice(w, { atlasW: w }, 'cat', 'item:b', cl(answers), cl(extra));
      mark('journal', r.ok && canon(norm(old)) === canon(norm(on(w, r.ops))), ['journal', a1, a2, ex, bdate, until, bcat, state, r.ok ? '' : FS.records()]); }
    C.ok('B9: every Accept on the panel (each pick, mark preferred, unavailable mark and set of answers) and on the journal (each answer, the requirements written on the review, start dates and end dates) from Budget\'s circuit leaves the atlas as the old save did, except that nothing in use is now left out of the switch where the old save wrote null, and a requirement written on the review takes the new choice\'s category',
      canon(tally) === canon({ panel: [360, 0], journal: [1152, 0] }) && bad9.length === 0 && prevNull === 696, canon(tally) + ' ' + prevNull + ' ' + JSON.stringify(bad9).slice(0, 900));
    const sw = o => Object.assign({ Cat: 'cat', To: 'b', From: 'a', Answers: [] }, o), sr = o => Object.assign({ Cat: 'cat', To: 'b', From: 'a', Answers: [], Copies: [], Needs: [] }, o);
    const need = o => Object.assign({ item: 'nd', name: 'Helmet', amount: 25, when: '2026-12-10', repeat: 'once', every: 0, days: [], time: '' }, o);
    const swBad = [['a category that is not there', 'AcceptProposal', sw({ Cat: 'nope' })], ['an item with no choices', 'AcceptProposal', sw({ Cat: 'a' })],
      ['a choice that is not one of the category\'s', 'AcceptProposal', sw({ To: 'r1' })], ['a choice marked unavailable', 'AcceptProposal', sw({ To: 'c' })],
      ['a switch to the choice it takes over from', 'AcceptProposal', sw({ From: 'b' })], ['taking over from an item that is not one of the choices', 'AcceptProposal', sw({ From: 'r1' })],
      ['an answer that is not reuse, own or none', 'AcceptProposal', sw({ Answers: [{ req: 'r1', d: 'maybe', ref: '' }] })], ['reuse that names no copy', 'AcceptProposal', sw({ Answers: [{ req: 'r1', d: 'reuse', ref: '' }] })],
      ['none that names an item', 'AcceptProposal', sw({ Answers: [{ req: 'r1', d: 'none', ref: 'item:r2' }] })], ['an answer that names no requirement', 'AcceptProposal', sw({ Answers: [{ req: '', d: 'own', ref: '' }] })],
      ['a requirement written on the review with no name', 'AcceptSwitch', sr({ Needs: [need({ name: '' })] })], ['a requirement written on the review whose date is not a date', 'AcceptSwitch', sr({ Needs: [need({ when: '12/10' })] })],
      ['a reuse of a requirement that is not there', 'AcceptSwitch', sr({ Copies: [{ item: 'cp', from: 'nope', name: 'Gas (Bike)', when: '', keepUntil: false }] })]];
    swBad.forEach(([why, ev, a]) => { const w = ex9({ state: { userPick: 'item:a' }, unavail: ['item:c'] }), r = ch(w, ev, a), rr = FS.records();
      C.ok('B9: Budget\'s circuit refuses ' + why + ': the switch fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FS.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
    { const w = ex9({ state: { userPick: 'item:a' } }), r = ch(w, 'AcceptSwitch', sr({ Copies: [{ item: 'cp', from: 'r1', name: 'Gas (Bike)', when: '', keepUntil: false }], Needs: [need(), need({ item: 'n2', repeat: 'every', every: 0 })], Answers: [{ req: 'r1', d: 'reuse', ref: 'item:cp' }] }));
      C.ok('B9: a journal Accept whose last requirement Budget refuses saves nothing: not the copy, not the first requirement, not the switch', r === FS.FAIL && FS.records().length >= 1, JSON.stringify(r).slice(0, 300)); }
    { const w = ex9({ state: { userPick: 'item:a' } }), r = ch(w, 'AcceptSwitch', sr({ Copies: [{ item: 'cp', from: 'r1', name: 'Gas (Bike)', when: '2026-12-13', keepUntil: false }], Needs: [need({ time: '07:45', repeat: '' })], Answers: [{ req: 'r1', d: 'reuse', ref: 'item:cp' }, { req: 'r2', d: 'none', ref: '' }] })), w2 = r === FS.FAIL ? null : on(w, r);
      C.ok('B9: a journal Accept saves the copy, the requirement written on the review (its time kept, no repeat picked left out) and the switch: the new choice in use, the old one kept as the one it took over from, the answers on the new choice',
        !!w2 && w2.items.cat.state.userPick === 'item:b' && w2.items.cat.state.prev === 'item:a' && canon(w2.items.b.values.reqReview) === canon({ r1: { d: 'reuse', ref: 'item:cp' }, r2: { d: 'none' } })
        && w2.items.cp.values.copyOf === 'item:r1' && w2.items.cp.values.date === '2026-12-13' && w2.items.nd.values.time === '07:45' && w2.items.nd.values.allDay === false && !('repeat' in w2.items.nd.values)
        && ['be', 'cal', 'reqs'].every(k => w2.components[k].items.includes('item:nd') && w2.components[k].items.includes('item:cp')), JSON.stringify(r).slice(0, 900)); }
  }
  {
    /* B9 on the alternatives panel: a proposal accepted through a views host, on a made-up activity with a requirement */
    const Wp = await load(); await Wp.Exp7Lang.ready; const BF = Wp.BudgetFlows, JP = Wp.Exp7Journal, FP = Wp.Exp7Fail, got = [];
    const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
      components: { cal: { items: ['item:swim'] }, be: { items: ['item:swim'] }, bi: { items: [] }, ba: { items: [] }, bd: { items: [] }, reqs: { items: ['item:swim'] } },
      items: { swim: { id: 'swim', name: 'Swim class', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -6, date: '2026-12-01', repeat: 'every', every: 14, allDay: true } } } };
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    Wp.__exp7ViewsPropose = { b9p: (ops, proc, src) => { got.push(src); JP.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
    const V = { id: 'b9p', atlasW: A, open: {} }, find = n => Object.keys(A.items).find(k => A.items[k].name === n);
    FP.clear();
    await BF.act(V, 'alt2:addalt:swim'); V.form.cname = 'Exercise'; await BF.act(V, 'alt2:ok'); Object.assign(V.form, { aname: 'Running club', aamount: '4', adate: '2026-12-01', rep: 'same' }); await BF.act(V, 'alt2:ok');
    const run = find('Running club'), cat = V.alt2 && V.alt2.item;
    await BF.act(V, 'alt2:addreq:swim'); Object.assign(V.form, { rname: 'Swim cap', ramount: '12', rdate: '2026-12-01', rep: 'once' }); await BF.act(V, 'alt2:ok');
    const cap = find('Swim cap'); await BF.act(V, 'prop:new:' + cat + '/' + run); const pid = (BF.proposals(A)[0] || {}).id;
    await BF.act(V, 'prop:rv:' + pid + '/' + cap + '/none'); await BF.act(V, 'prop:accept:' + pid);
    C.ok('B9: the panel accepts a proposal through Budget\'s circuit: the choice in use, the one it took over from, the answer kept on the new choice, and the proposal gone',
      !!run && !!cap && got.includes('prop:accept') && A.items[cat].state.userPick === 'item:' + run && A.items[cat].state.prev === 'item:swim'
      && canon(A.items[run].values.reqReview) === canon({ [cap]: { d: 'none' } }) && BF.proposals(A).length === 0 && FP.records().length === 0, JSON.stringify([got, A.items[cat], A.items[run], FP.records()]).slice(0, 900));
  }
  /* phase B10 (Exp7 1.8.150, language 14): a new alternative from the alternatives panel (NewChoice, Budget.AddChoice): the
   * new choice, and when the item had no choices a new category in its place. Compared with 1.8.149's save
   * (fixtures/budget-1.8.149-saves.js) put through syncCalPlanOps, as submitViews saved it. Made-up data only. */
  C.ok('B10: Budget\'s circuit shares Budget.AddChoice and handles NewChoice',
    /Budget\.AddChoice!/.test(pub) && !!bud && bud.circuit.decls.some(d => d.kind === 'subscribe' && /NewChoice/.test(d.name + (d.event || ''))), pub);
  {
    const Wc = await load({ patch: s => s.replace('  var PENDING = null;\n', '  var PENDING = null;\n' + OLD149 + '  root.__ch = { oldChoiceOps: oldChoiceOps, choiceOps: choiceOps, selectedRef: selectedRef, schedFrom: schedFrom };\n') });
    const Q = Wc.__ch, JC = Wc.Exp7Journal, FC = Wc.Exp7Fail; await Wc.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JC.journalApplyOps(ops, x); return x; }, sync = (w, ops) => Wc.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w });
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; return w; };
    const VALS = { out: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -40, date: '2026-11-01', repeat: 'every', every: 7, allDay: true },
      outcat: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -40, date: '2026-11-01', repeat: 'monthdays', on: [1, 15], allDay: true, category: 'Commute' },
      inc: { type: 'income', flow: 'in', charge: 'per', amount: 900, date: '2026-11-05', repeat: 'every', every: 14, allDay: true },
      bare: { amount: -5, date: '2026-11-03', repeat: 'once', allDay: true },
      until: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -12, date: '2026-11-01', repeat: 'every', every: 30, until: '2027-06-01', allDay: true } };
    const ex10 = (kind, sv, cv, where) => {
      const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi' } }, joys: {},
        components: { cal: { items: ['item:x', 'item:s'] }, be: { items: ['item:s', 'item:x'] }, bi: { items: [] }, reqs: { items: ['item:s'] }, other: { items: ['item:x'] } },
        items: { x: { id: 'x', name: 'Other', values: cl(VALS.out) }, s: { id: 's', name: 'Gym', values: cl(VALS[sv]) } } };
      if (kind === 'cat') {
        A.items.s = { id: 's', name: 'Fitness', values: { isCategory: true, type: 'expense', flow: 'out' }, alts: { name: 'Fitness', members: ['item:m1', 'item:m2'], unavail: [], method: 'best' }, state: { userPick: 'item:m2' } };
        A.items.m1 = { id: 'm1', name: 'Pool', values: cl(VALS.out) }; A.items.m2 = { id: 'm2', name: 'Climbing' }; if (cv) A.items.m2.values = cl(VALS[cv]);
        A.components.be.items.push('item:m1', 'item:m2'); }
      if (where === 'other') { for (const k of ['cal', 'be', 'reqs']) A.components[k].items = A.components[k].items.filter(r => r !== 'item:s'); A.components.other.items.push('item:s'); }
      if (where === 'nocal') A.components.cal.items = A.components.cal.items.filter(r => r !== 'item:s');
      if (where === 'calonly') { A.components.be.items = A.components.be.items.filter(r => r !== 'item:s'); A.components.reqs.items = A.components.reqs.items.filter(r => r !== 'item:s'); }
      return A; };
    const forms = [];
    for (const rep of ['same', 'once', 'every', 'every-until', 'monthdays', 'monthdays-until']) for (const preferred of [false, true]) for (const aamount of ['', '0', '12.5', '3']) {
      const F = { kind: 'alt2', step: 'alt', item: 's', aname: 'Running club', aamount, adate: '2026-12-03', preferred, cname: 'Exercise', rep: rep.split('-')[0] };
      if (F.rep === 'every') F.revery = '10'; if (F.rep === 'monthdays') F.rdays = '5, 20'; if (rep.endsWith('until')) F.runtil = '2027-03-01'; forms.push(F); }
    const tally = { item: [0, 0], cat: [0, 0] }, bad10 = [];
    for (const where of ['all', 'other', 'nocal', 'calonly']) for (const [kind, sv, cv] of [...Object.keys(VALS).map(v => ['item', v, null]), ...[...Object.keys(VALS), null].map(v => ['cat', 'out', v])]) for (const F of forms) {
      const w = ex10(kind, sv, cv, where), isCat = kind === 'cat', curRef = isCat ? Q.selectedRef(w, 's') : 'item:s', cur = curRef && w.items[curRef.slice(5)], S = Q.schedFrom(F, F.adate, cur);
      const a = F.aamount.trim() === '' ? NaN : +F.aamount, old = on(w, sync(w, Q.oldChoiceOps(w, F, 'running_club', 'exercise', F.adate, a, F.aname).ops));
      FC.clear(); const got = Q.choiceOps(w, F, 'running_club', 'exercise', isCat, cur && cur.values ? curRef.slice(5) : 's', F.aname, a, S.patch);
      const ok = got !== FC.FAIL && canon(norm(old)) === canon(norm(on(w, got))); tally[kind][ok ? 0 : 1]++; if (!ok && bad10.length < 4) bad10.push([kind, sv, cv, where, F.rep, F.aamount, got === FC.FAIL ? FC.records() : '']); }
    C.ok('B10: every new alternative from the panel (on an item with no choices and on a category, each type, repeat, end date, cost and mark preferred, wherever the item sits) from Budget\'s circuit leaves the atlas as the old save did',
      canon(tally) === canon({ item: [960, 0], cat: [1152, 0] }) && bad10.length === 0, canon(tally) + ' ' + JSON.stringify(bad10).slice(0, 900));
    const ac = o => Object.assign({ Item: 'nc', Step: 's', Like: 's', Name: 'Running club', Cat: 'exercise', CatName: 'Exercise', Preferred: false, Amount: 4, When: '2026-12-03', Repeat: 'once', Every: 0, Days: [], Until: '' }, o);
    const long = 'x'.repeat(61), bad = [['no name', ac({ Name: '' })], ['a name over 60 characters', ac({ Name: long })], ['a cost below 0', ac({ Amount: -1 })], ['a start that is not a day', ac({ When: '12/03' })],
      ['a repeat every 0 days', ac({ Repeat: 'every', Every: 0 })], ['a repeat it does not know', ac({ Repeat: 'weekly' })], ['an end that is not a day', ac({ Until: '2027' })], ['an item that is already there', ac({ Item: 'x' })],
      ['an item to add to that is not there', ac({ Step: 'nope' })], ['a choice in use that is not there', ac({ Like: 'nope' })], ['a new category with no name', ac({ CatName: '' })], ['a new category that is already there', ac({ Cat: 'x' })]];
    bad.forEach(([why, a]) => { const w = ex10('item', 'out', null, 'all'); FC.clear(); const r = JC.budgetChange(w, 'NewChoice', a), rr = FC.records();
      C.ok('B10: Budget\'s circuit refuses a new alternative with ' + why + ': it fails alone, recorded in budget:NewChoice, nothing saved',
        r === FC.FAIL && rr.length >= 1 && rr.every(x => /(^|:)budget:NewChoice(:|$)/.test(x.context)), JSON.stringify(r).slice(0, 200) + JSON.stringify(rr)); });
    { const w = ex10('cat', 'out', 'out', 'all'); w.items.s.alts.members = Array.from({ length: 1000 }, (_, i) => 'item:m' + i); FC.clear(); const r = JC.budgetChange(w, 'NewChoice', ac({ Like: 'm1', Cat: '', CatName: '' }));
      C.ok('B10: a category already holding 1000 choices takes no more: the new alternative fails alone, nothing saved', r === FC.FAIL && FC.records().length >= 1, JSON.stringify(r).slice(0, 200)); }
  }
  {
    /* B10 on the alternatives panel through a views host: a first alternative (a new category in the activity's place) and a second one */
    const Wp = await load(); await Wp.Exp7Lang.ready; const BF = Wp.BudgetFlows, JP = Wp.Exp7Journal, FP = Wp.Exp7Fail, got = [];
    const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
      components: { cal: { items: ['item:swim'] }, be: { items: ['item:swim'] }, bi: { items: [] }, ba: { items: [] }, bd: { items: [] }, reqs: { items: ['item:swim'] } },
      items: { swim: { id: 'swim', name: 'Swim class', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -6, date: '2026-12-01', repeat: 'every', every: 14, allDay: true } } } };
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    Wp.__exp7ViewsPropose = { b10p: (ops, proc, src) => { got.push(src); JP.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
    const V = { id: 'b10p', atlasW: A, open: {} }, find = n => Object.keys(A.items).find(k => A.items[k].name === n);
    FP.clear();
    await BF.act(V, 'alt2:addalt:swim'); V.form.cname = 'Exercise'; await BF.act(V, 'alt2:ok'); Object.assign(V.form, { aname: 'Running club', aamount: '4', adate: '2026-12-01', rep: 'same', preferred: true }); await BF.act(V, 'alt2:ok');
    const run = find('Running club'), cat = V.alt2 && V.alt2.item, C1 = cat && A.items[cat];
    C.ok('B10: the panel\'s first alternative goes through Budget\'s circuit: the new choice, a category in the activity\'s place on the board, calendar and plan, the activity picked, the new one preferred and proposed',
      !!run && !!C1 && got.includes('alt2:alt') && canon(C1.alts) === canon({ members: ['item:swim', 'item:' + run], pref: 'item:' + run, unavail: [], method: 'best' }) && C1.state.userPick === 'item:swim' && C1.values.isCategory === true
      && ['be', 'cal', 'reqs'].every(k => A.components[k].items.includes('item:' + cat) && !A.components[k].items.includes('item:swim')) && A.items[run].values.amount === -4 && A.items[run].values.every === 14
      && BF.proposals(A).some(p => p.cat === cat && p.to === 'item:' + run) && FP.records().length === 0, JSON.stringify([got, C1, A.items[run], A.components, FP.records()]).slice(0, 900));
    const before = JSON.stringify(A); await BF.act(V, 'alt2:addalt:' + cat);
    Object.assign(V.form, { aname: 'y'.repeat(61), aamount: '2', adate: '2026-12-02', rep: 'once' }); await BF.act(V, 'alt2:ok');
    C.ok('B10: an alternative Budget\'s circuit refuses saves nothing, and the form stays open saying so', JSON.stringify(A) === before && !!V.form && V.form.error === 'The alternative was not accepted.', JSON.stringify([V.form && V.form.error, V.note]));
    Object.assign(V.form, { aname: 'Yoga', error: '' }); await BF.act(V, 'alt2:ok'); const yoga = find('Yoga');
    C.ok('B10: a second alternative joins the category\'s choices through Budget\'s circuit', !!yoga && A.items[cat].alts.members.includes('item:' + yoga) && A.items[yoga].values.repeat === 'once' && A.items[yoga].values.amount === -2, JSON.stringify([A.items[cat], yoga && A.items[yoga]]).slice(0, 600));
  }
  /* phase B11 (Exp7 1.8.151, language 14): an activity or cost added from a day in the views (BudgetFlows's add:save) goes
   * through Budget's circuit (NewCost, Budget.AddCost, as the journal's). Compared with 1.8.150's save
   * (fixtures/budget-1.8.150-saves.js) put through syncCalPlanOps, as submitViews saved it. Made-up data only. */
  {
    const Wa = await load({ patch: s => s.replace('  var PENDING = null;\n', '  var PENDING = null;\n' + OLD150 + '  root.__ac = { oldActivityOps: oldActivityOps };\n') });
    const Q = Wa.__ac, BFa = Wa.BudgetFlows, JA = Wa.Exp7Journal, FA = Wa.Exp7Fail; await Wa.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JA.journalApplyOps(ops, x); return x; }, sync = (w, ops) => Wa.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w });
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) { for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; if (it.values) delete it.values.consume; } return w; };
    const ex11 = where => { const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
        components: { cal: { items: ['item:x'] }, be: { items: ['item:x'] }, bi: { items: [] }, ba: { items: [] }, bd: { items: [] }, reqs: { items: ['item:x'] } },
        items: { x: { id: 'x', name: 'Rent', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -900, date: '2026-12-01', repeat: 'monthdays', on: [1], allDay: true } } } };
      if (where === 'own') A.meta.planOwn = true; if (where === 'noplan') { delete A.meta.planId; delete A.components.reqs; } return A; };
    const tally = [0, 0], bad11 = [];
    for (const where of ['all', 'own', 'noplan']) for (const [rep, every, onDays] of [['once', '', ''], ['every', '14', ''], ['every', '3.7', ''], ['monthdays', '', '15, 1, 15'], ['monthdays', '', '31']])
      for (const time of ['', '07:30']) for (const amount of ['', '0', '12.345', '-8', 'abc']) for (const date of ['2026-12-03', '']) {
        const F = { kind: 'activity', name: 'Swim class', date, time, rep, amount, on: onDays, every }, w = ex11(where), day = '2026-12-05';
        const o = Q.oldActivityOps(w, F, day, 'swim_class'), old = on(w, sync(w, o.ops));
        const a = Wa.BudgetRules.num(F.amount), rp = rep === 'monthdays' ? { repeat: rep, every: 0, on: Wa.BudgetRules.monthDayList(onDays) } : rep === 'every' ? { repeat: rep, every: Math.floor(Wa.BudgetRules.num(every)), on: [] } : { repeat: rep, every: 0, on: [] };
        FA.clear(); const got = JA.budgetChange(w, 'NewCost', { Item: 'swim_class', Name: 'Swim class', Amount: isFinite(a) && a ? Math.abs(Wa.BudgetRules.r2(a)) : 0, When: date || day, Repeat: rp.repeat, Every: rp.every, Days: rp.on, Time: time });
        const now = got === FA.FAIL ? null : on(w, got), ok = !!now && canon(norm(old)) === canon(norm(now)) && now.items.swim_class.values.consume === true;
        tally[ok ? 0 : 1]++; if (!ok && bad11.length < 4) bad11.push([where, rep, time, amount, date, got === FA.FAIL ? FA.records() : canon(norm(now)).slice(0, 300), canon(norm(old)).slice(0, 300)]); }
    C.ok('B11: every activity or cost added from a day in the views (each repeat, time, cost, start, and plan the atlas keeps or names) from Budget\'s circuit leaves the atlas as the old save did, consumed',
      canon(tally) === canon([300, 0]) && bad11.length === 0, canon(tally) + ' ' + JSON.stringify(bad11).slice(0, 1200));

    /* the views' own form through a views host */
    const A = ex11('all'), got = [];
    Wa.__exp7ViewsPropose = { b11v: (ops, proc, src) => { got.push(src); JA.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
    const V = { id: 'b11v', atlasW: A, open: {} };
    Wa.__budgetUi = { month: '2026-12', day: '2026-12-05' };
    FA.clear(); await BFa.act(V, 'add:kind:activity'); Object.assign(V.form, { name: 'Swim class', amount: '6', date: '2026-12-03', time: '07:30', rep: 'every', every: '14' }); await BFa.act(V, 'add:save');
    const sw = A.items.swim_class;
    C.ok('B11: the views\' Add activity goes through Budget\'s circuit: the item, at its time, on the expense board, the calendar and the plan',
      !!sw && sw.values.amount === -6 && sw.values.time === '07:30' && sw.values.allDay === false && sw.values.consume === true && ['be', 'cal', 'reqs'].every(k => A.components[k].items.includes('item:swim_class')) && got.join() === 'add:activity' && V.form === null && FA.records().length === 0,
      JSON.stringify([sw, got, V.form, FA.records()]).slice(0, 600));
    for (const [why, patch] of [['a name over 60 characters', { name: 'x'.repeat(61) }], ['a time that isn\'t HH:MM', { name: 'Yoga', time: '7:30' }]]) {
      const before = JSON.stringify(A); await BFa.act(V, 'add:kind:activity'); Object.assign(V.form, { amount: '3', date: '2026-12-04', rep: 'once' }, patch); await BFa.act(V, 'add:save');
      C.ok('B11: an activity with ' + why + ' is refused by Budget\'s circuit: nothing saved, and the form stays open saying so',
        JSON.stringify(A) === before && !!V.form && V.form.error === 'The activity was not accepted.' && got.length === 1, JSON.stringify([V.form && V.form.error, got]));
      V.form = null; }
    delete Wa.__exp7ViewsPropose; delete Wa.__budgetUi;
  }
  /* phase B12 (Exp7 1.8.152, language 14): the views' occurrence form (BudgetFlows's occSave) goes through Budget's
   * circuit: a change to one occurrence (EditOccurrence) or this and every later one (EditFuture), skipping one, and what
   * happened to one (RecordDay) or a different cost from it on (RecordFuture), as the schedule editor and the day record
   * screen fire them. The circuit's change grew the time an occurrence ends and skipping, and a record its note. Compared
   * with 1.8.151's ops (fixtures/budget-1.8.151-saves.js) put through syncCalPlanOps, as submitViews saved them, with a
   * record that replaced no planned amount marked unplanned (null, the old was, fits no option). Made-up data only. */
  {
    const Q = Wocc.__occ, BFo = Wocc.BudgetFlows, JO = Wocc.Exp7Journal, FO = Wocc.Exp7Fail; await Wocc.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JO.journalApplyOps(ops, x); return x; }, sync = (w, ops) => Wocc.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w });
    const norm = w => { w = cl(w); delete w.rev; return JSON.parse(JSON.stringify(w).replace(/"was":null/g, '"unplanned":true')); };
    const sa = () => ({ meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
      components: { cal: { items: ['item:r1', 'item:r2', 'item:r6', 'item:r7'] }, be: { items: ['item:r1', 'item:r6'] }, bi: { items: ['item:r2'] }, ba: { items: [] }, bd: { items: [] }, reqs: { items: ['item:r1'] } },
      items: {
        r1: { id: 'r1', name: 'Gym', values: { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -20, date: '2026-11-02', repeat: 'every', every: 7, time: '08:00', endTime: '09:00', allDay: false,
          ex: { '2026-11-09': { amount: -25 }, '2026-11-23': { time: '09:00', endTime: '10:00' }, '2026-11-16': { moved: '2026-11-17' } },
          then: { delta: true, cut: '2026-11-30', date: '2026-11-30', amount: -30, ex: { '2026-12-07': { amount: -31 }, '2026-12-21': { amount: -33, skip: true } },
            then: { delta: true, cut: '2026-12-14', date: '2026-12-14', amount: -40 } } } },
        r2: { id: 'r2', name: 'Pay', values: { type: 'income', flow: 'in', charge: 'per', amount: 1000, date: '2026-11-06', repeat: 'every', every: 14, allDay: true } },
        r6: { id: 'r6', name: 'Dentist', values: { type: 'expense', flow: 'out', charge: 'per', amount: -80, date: '2026-11-12', repeat: 'once', time: '10:00', allDay: false } },
        r7: { id: 'r7', name: 'Walk', values: { type: 'routine', date: '2026-11-03', repeat: 'every', every: 7, time: '18:00', endTime: '18:30', allDay: false } } } });
    const got = [];
    Wocc.__exp7ViewsPropose = { b12v: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve({ ok: true }); } };
    /* the form as a person fills it: open it on the day, change its fields, then save one or this and later */
    const run = async (id, day, mode, fill, scope) => { const w = sa(), V = { id: 'b12v', atlasW: w, open: {}, calNav: { level: 'day', day, year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } };
      Wocc.__budgetUi = { month: day.slice(0, 7), day }; got.length = 0; FO.clear();
      await BFo.act(V, 'occ:' + (mode === 'actual' ? 'actual' : 'edit') + ':' + id); const F = V.form; if (!F) return null; Object.assign(F, fill.f);
      if (fill.skip) F.oskip = true; const e = BFo.entryOn(w, id, day), c = Q.occChanges(F, e);
      const old = c.error ? null : Q.oldOccOps(w, e, c, fill.skip ? 'once' : scope, day);
      await BFo.act(V, fill.skip ? 'occ:skip' : 'occ:ok:' + scope);
      return { w, V, c, e, old, sent: got.slice(), recs: FO.records() }; };
    const edits = [{ f: {} }, { f: { oamount: '50' } }, { f: { otime: '10:30' } }, { f: { oend: '11:15' } }, { f: { oallDay: true } }, { f: { odate: '2026-12-31' } },
      { f: { oamount: '7', otime: '06:15', oend: '07:00', odate: '2026-12-30' } }, { f: { otime: '7:3x' } }, { skip: true }];
    const records = [];
    for (const outcome of ['done', 'changed', 'skipped']) for (const onote of ['', 'Rained out']) for (const oamount of outcome === 'changed' ? ['12.5', '0', 'x'] : ['']) records.push({ f: { outcome, onote, oamount } });
    const days = { r1: ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-17', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'], r2: ['2026-11-06', '2026-11-20'], r6: ['2026-11-12'], r7: ['2026-11-03', '2026-11-10'] };
    const tally = { same: 0, refusedAlike: 0, nothing: 0 }, bad12 = [];
    for (const id of Object.keys(days)) for (const day of days[id]) for (const [mode, list] of [['change', edits], ['actual', records]]) for (const fill of list) for (const scope of ['once', 'future']) {
      const r = await run(id, day, mode, fill, scope); if (!r) { bad12.push([id, day, mode, 'no form']); continue; }
      if (scope === 'future' && (!r.e.repeating || fill.skip || (mode === 'actual' && r.c.outcome !== 'changed'))) continue; /* the form offers no such button */
      if (r.c.error) { const ok = r.sent.length === 0 && !!r.V.form && r.V.form.error === r.c.error; if (ok) tally.refusedAlike++; else bad12.push([id, day, mode, fill, scope, 'error', r.c.error, r.V.form && r.V.form.error]); continue; }
      if (!r.old.length) { const ok = r.sent.length === 0 && r.V.form === null && r.V.note === 'nothing changed'; if (ok) tally.nothing++; else bad12.push([id, day, mode, fill, scope, 'nothing', r.sent]); continue; }
      const want = norm(on(r.w, sync(r.w, r.old))), have = r.sent.length === 1 ? norm(on(r.w, r.sent[0].ops)) : null;
      const ok = !!have && canon(have) === canon(want) && r.sent[0].src === 'occ:' + mode + ':' + (fill.skip ? 'once' : scope) && r.sent[0].proc === 'ui:views' && r.recs.length === 0;
      if (ok) tally.same++; else if (bad12.length < 4) bad12.push([id, day, mode, fill, scope, r.recs, have ? canon(have.items[id]).slice(0, 500) : r.sent, canon(want.items[id]).slice(0, 500)]); }
    C.ok('B12: every change and record the views\' occurrence form saves (amount, day, time, end, all day, skip; as planned, a different cost or not at all, with a note; one occurrence or this and later; over overrides and phases two deep, an income, a one-off and a routine) from Budget\'s circuit leaves the atlas as the old ops did',
      canon(tally) === canon({ same: 337, refusedAlike: 51, nothing: 34 }) && bad12.length === 0, canon(tally) + ' ' + JSON.stringify(bad12).slice(0, 1500));
    /* the note and the end time are kept */
    { const r = await run('r1', '2026-11-09', 'actual', { f: { outcome: 'changed', oamount: '27.5', onote: 'Rained out' } }, 'once'), m = r.sent.length ? on(r.w, r.sent[0].ops).items.r1.values.ex['2026-11-09'] : null;
      C.ok('B12: a record from the views keeps its note, the cost and the planned amount it replaced', !!m && m.note === 'Rained out' && m.amount === -27.5 && m.was === -25 && m.outcome === 'changed' && m.actual === true, JSON.stringify([m, r.recs])); }
    { const r = await run('r1', '2026-12-07', 'change', { f: { oend: '09:45' } }, 'future'), w2 = r.sent.length ? on(r.w, r.sent[0].ops) : null, nx = w2 ? w2.items.r1.values.then.then : null;
      C.ok('B12: a new end time for this and later occurrences starts a phase from the occurrence with that end time',
        !!nx && nx.delta === true && nx.cut === '2026-12-07' && nx.date === '2026-12-07' && nx.endTime === '09:45' && nx.then && nx.then.date === '2026-12-14', JSON.stringify([nx, r.recs])); }
    { const r = await run('r1', '2026-11-17', 'change', { skip: true }, 'once'), m = r.sent.length ? on(r.w, r.sent[0].ops).items.r1.values.ex['2026-11-16'] : null;
      C.ok('B12: skipping a moved occurrence marks it skipped and it no longer moves', !!m && m.skip === true && m.moved === undefined && r.sent[0].src === 'occ:change:once', JSON.stringify([m, r.recs])); }
    /* refused: the form stays open saying so, nothing is sent */
    { const r = await run('r1', '2026-11-09', 'actual', { f: { outcome: 'done', onote: 'x'.repeat(501) } }, 'once');
      C.ok('B12: a note over 500 characters is refused by Budget\'s circuit: nothing saved, and the form stays open saying so',
        r.sent.length === 0 && !!r.V.form && r.V.form.error === 'The record was not accepted.' && r.recs.some(x => /budget:RecordDay/.test(x.context)), JSON.stringify([r.V.form && r.V.form.error, r.recs]).slice(0, 400)); }
    { const w = sa(); w.items.r1.values.ex['2026-11-09'] = { amount: -12, actual: true, outcome: 'changed', was: null };
      const V = { id: 'b12v', atlasW: w, open: {}, calNav: { level: 'day', day: '2026-11-09', year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } }; got.length = 0; FO.clear();
      Wocc.__budgetUi = { month: '2026-11', day: '2026-11-09' }; await BFo.act(V, 'occ:edit:r1'); V.form.oamount = '30'; await BFo.act(V, 'occ:ok:once');
      C.ok('B12: an occurrence whose override holds was: null (an old record) fails alone: nothing saved, and the form says the change was not accepted',
        got.length === 0 && !!V.form && V.form.error === 'The change was not accepted.' && FO.records().some(x => /budget:EditOccurrence/.test(x.context)), JSON.stringify([V.form && V.form.error, FO.records()]).slice(0, 400)); }
    const bad = [['an end time that is not HH:MM', 'EditOccurrence', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', C: { endTime: '9:30' } }],
      ['a skip that is false', 'EditOccurrence', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', C: { skip: false } }],
      ['a skip with a day to move to', 'EditOccurrence', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', C: { skip: true, moved: '2026-11-10' } }],
      ['a skip for this and later occurrences', 'EditFuture', { Entry: 'r1', Name: 'Gym', Target: 'r1', Depth: 0, Key: '2026-11-09', Day: '2026-11-09', First: false, Later: [], KeepNext: true, C: { skip: true } }],
      ['a note over 500 characters on this and later occurrences', 'RecordFuture', { Entry: 'r1', Target: 'r1', Depth: 0, Key: '2026-11-09', Day: '2026-11-09', First: false, Later: [], KeepNext: true, Amount: -9, At: '2026-11-30', Note: 'x'.repeat(501) }]];
    bad.forEach(([why, ev, a]) => { FO.clear(); const r = JO.budgetChange(sa(), ev, a), rr = FO.records();
      C.ok('B12: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FO.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
    delete Wocc.__exp7ViewsPropose; delete Wocc.__budgetUi;
  }
  /* phase B13 (Exp7 1.8.153, language 14): the views' pay, debt and cash form (BudgetFlows's finSave) goes through Budget's
   * circuit (AssetForm, DebtForm, PayForm: Budget.SetAsset, SetDebt, SetPay), new or edited, with a debt's payments on the
   * calendar or taken off it. Compared with 1.8.152's save (fixtures/budget-1.8.152-saves.js) put through syncCalPlanOps,
   * as submitViews saved it. Made-up data only. */
  {
    const Wf = await load({ patch: s => s.replace('  var PENDING = null;\n', '  var PENDING = null;\n' + OLD152 + '  root.__fin = { oldFinOps: oldFinOps };\n') });
    const Q = Wf.__fin, BFf = Wf.BudgetFlows, JF = Wf.Exp7Journal, FF = Wf.Exp7Fail; await Wf.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JF.journalApplyOps(ops, x); return x; }, sync = (w, ops) => Wf.syncCalPlanOps(ops.map(o => Object.assign({}, o)), { atlasW: w });
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; return w; };
    const ex13 = where => { const A = { meta: { budget: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'be', income: 'bi', asset: 'ba', debt: 'bd' } }, joys: {},
      components: { cal: { items: ['item:d1p', 'item:p1', 'item:p2', 'item:m2'] }, be: { items: ['item:d1p', 'item:m2'] }, bi: { items: ['item:p1', 'item:p2', 'item:p3'] }, ba: { items: ['item:a1'] }, bd: { items: ['item:d1', 'item:d2'] }, reqs: { items: ['item:d1p', 'item:p1', 'item:p2', 'item:m2', 'item:p3'] } },
      items: {
        a1: { id: 'a1', name: 'Checking', values: { type: 'asset', assetKind: 'cash', amount: 500, asOf: '2026-11-01' } },
        d1: { id: 'd1', name: 'Car (Acme Bank)', values: { type: 'debt', creditor: 'Acme Bank', purpose: 'Car', amount: 5000, asOf: '2026-11-01', apr: 6, terms: 24, every: 30, payment: 221.6 } },
        d1p: { id: 'd1p', name: 'Car payment', values: { type: 'expense', flow: 'out', consume: true, payTo: 'item:d1', autoFor: 'item:d1', date: '2026-12-01', repeat: 'every', every: 30, until: '2028-10-01', amount: -221.6, lastAmount: -221.5, charge: 'per', category: 'Debt payment', allDay: true } },
        d2: { id: 'd2', name: 'Sofa (Store)', values: { type: 'debt', creditor: 'Store', purpose: 'Sofa', amount: 900, asOf: '2026-11-01' } },
        m2: { id: 'm2', name: 'Sofa plan', values: { type: 'expense', flow: 'out', payTo: 'item:d2', amount: -75, date: '2026-12-05', repeat: 'monthdays', on: [5], charge: 'per', allDay: true } },
        p1: { id: 'p1', name: 'Paycheck', values: { type: 'income', flow: 'in', gross: 3000, deductions: [{ name: 'Tax', kind: 'percent', value: 20 }], amount: 2400, charge: 'per', date: '2026-11-01', repeat: 'monthdays', on: [1, 15], category: 'Pay', time: '09:00', allDay: false } },
        p2: { id: 'p2', name: 'Side job', values: { type: 'income', flow: 'in', amount: 400, charge: 'per', date: '2026-11-06', repeat: 'every', every: 14, allDay: true } },
        p3: { id: 'p3', name: 'Rent from room', values: { type: 'income', flow: 'in', amount: 600, charge: 'per', date: '2026-11-03', repeat: 'monthdays', on: [3] } } } };
      if (where === 'own') A.meta.planOwn = true; if (where === 'noplan') { delete A.meta.planId; delete A.components.reqs; } return A; };
    const got = [];
    Wf.__exp7ViewsPropose = { b13v: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve({ ok: true }); } };
    /* the form as a person fills it: open it new or on an entry, fill its fields, then save */
    const run = async (w, open, fill) => { const V = { id: 'b13v', atlasW: w, open: {}, calNav: { level: 'day', day: '2026-12-02', year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } };
      Wf.__budgetUi = { month: '2026-12', day: '2026-12-02' }; got.length = 0; FF.clear();
      await BFf.act(V, open); const F = V.form; if (!F) return null; Object.assign(F, fill);
      const old = Q.oldFinOps(V); await BFf.act(V, 'fin:ok');
      return { w, V, old, sent: got.slice(), recs: FF.records() }; };
    const cases = [];
    for (const open of ['fin:new:asset', 'fin:edit:a1']) for (const name of ['Savings', 'x'.repeat(61)]) for (const assetKind of ['cash', 'owned', '']) for (const amount of ['250', '12.345', '-1']) for (const asOf of ['', '2026-12-01', '2026-13-01'])
      cases.push([open, { name, assetKind, amount, asOf, asOfLocked: false }]);
    cases.push(['fin:edit:a1', { name: 'Checking', assetKind: 'cash', amount: '500', asOf: '2026-11-01', asOfLocked: false }], ['fin:edit:a1', { name: 'Checking', assetKind: 'cash', amount: '500.001', asOf: '', asOfLocked: false }]);
    for (const open of ['fin:new:debt', 'fin:edit:d1', 'fin:edit:d2']) for (const [creditor, purpose] of [['Bank', 'Boat'], ['', 'Boat'], ['Acme Bank', 'Car'], ['Bank', 'y'.repeat(55)]]) for (const balance of ['5000', '1234.567', '0']) for (const apr of ['0', '7.5', 'x']) for (const [terms, every] of [['24', '30'], ['1', '14'], ['36', '7.9']]) for (const schedule of [true, false])
      cases.push([open, { creditor, purpose, balance, asOf: '2026-12-01', apr, terms, every, schedule, asOfLocked: false }]);
    const deds = [[], [['Retirement', 'percent', '10'], ['Health', 'fixed', '50']], [['Bad', 'percent', '150']], [['', 'fixed', '5']], [['z'.repeat(61), 'fixed', '5']]];
    for (const open of ['fin:new:income', 'fin:edit:p1', 'fin:edit:p2', 'fin:edit:p3']) for (const name of ['Paycheck', '']) for (const D of deds) for (const [sched, days, every] of [['monthdays', '1, 15', ''], ['monthdays', '31', ''], ['monthdays', '', ''], ['every', '', '14'], ['every', '', '0']]) for (const start of ['2026-12-03', 'bad']) {
      const f = { name, gross: '2000', sched, days, every, start, dedN: D.length }; D.forEach((d, i) => { f['ded' + i + 'name'] = d[0]; f['ded' + i + 'kind'] = d[1]; f['ded' + i + 'value'] = d[2]; }); cases.push([open, f]); }
    const tally = { same: 0, refusedAlike: 0, nothing: 0, longName: 0 }, bad13 = [];
    for (const where of ['all', 'own', 'noplan']) for (const [open, fill] of cases) {
      const r = await run(ex13(where), open, fill); if (!r) { bad13.push([where, open, 'no form']); continue; }
      if (r.old.errors.length) { const ok = r.sent.length === 0 && !!r.V.form && canon(r.V.form.errors) === canon(r.old.errors); if (ok) tally.refusedAlike++; else bad13.push([where, open, fill, 'errors', r.old.errors, r.V.form && r.V.form.errors]); continue; }
      if (!r.old.ops.length) { const ok = r.sent.length === 0 && r.V.form === null; if (ok) tally.nothing++; else bad13.push([where, open, fill, 'nothing', r.sent.map(x => x.ops)]); continue; }
      /* a name over 60 characters (the asset's, "Purpose (Creditor)", "Purpose payment" or a deduction's) is now refused */
      const long = [fill.name, fill.purpose && fill.purpose + ' (' + fill.creditor + ')', fill.ded0name, fill.ded1name].some(x => typeof x === 'string' && x.length > 60);
      if (long) { const ok = r.sent.length === 0 && !!r.V.form && /was not accepted/.test(r.V.form.errors[0]) && r.recs.some(x => /budget:(AssetForm|DebtForm|PayForm)/.test(x.context)); if (ok) tally.longName++; else bad13.push([where, open, fill, 'long', r.recs]); continue; }
      const want = norm(on(r.w, sync(r.w, r.old.ops))), have = r.sent.length === 1 ? norm(on(r.w, r.sent[0].ops)) : null;
      const ok = !!have && canon(have) === canon(want) && r.sent[0].src === 'fin:' + r.V.note.slice(6) && r.sent[0].proc === 'ui:views' && r.recs.length === 0;
      if (ok) tally.same++; else if (bad13.length < 4) bad13.push([where, open, fill, r.recs, have ? canon(have).slice(0, 600) : r.sent, canon(want).slice(0, 600)]); }
    C.ok('B13: every asset, debt and pay the views\' form saves (new or edited; cash or owned, with an as-of date or none; a debt\'s payments put on the calendar, kept or taken off; each deduction and payday kind; and the plan the atlas keeps or names) from Budget\'s circuit leaves the atlas as the old save did',
      canon(tally) === canon({ same: 588, refusedAlike: 2580, nothing: 6, longName: 300 }) && bad13.length === 0, canon(tally) + ' ' + JSON.stringify(bad13).slice(0, 1500));

    /* the views' own form through a views host: a new debt with its payments, the same again (nothing), then taken off */
    { const A = ex13('all'), sent = []; Wf.__exp7ViewsPropose = { b13w: (ops, proc, src) => { sent.push(src); JF.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
      const V = { id: 'b13w', atlasW: A, open: {}, calNav: { level: 'day', day: '2026-12-02', year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } }; FF.clear();
      const fill = async (open, f) => { await BFf.act(V, open); Object.assign(V.form, f); await BFf.act(V, 'fin:ok'); };
      await fill('fin:new:debt', { creditor: 'Bank', purpose: 'Boat', balance: '5000', apr: '7.5', terms: '24', every: '30', schedule: true });
      const d = A.items.boat_bank, p = A.items.boat_payment;
      C.ok('B13: a new debt from the views goes through Budget\'s circuit: the debt on the debt board, its payments an expense made for it on the expense board, the calendar and the plan',
        !!d && d.values.payment === 224.76 && A.components.bd.items.includes('item:boat_bank') && !A.components.cal.items.includes('item:boat_bank') && !!p && p.values.autoFor === 'item:boat_bank' && p.values.payTo === 'item:boat_bank' && p.values.amount === -224.76 && p.values.repeat === 'every' && p.values.every === 30
          && ['be', 'cal', 'reqs'].every(k => A.components[k].items.includes('item:boat_payment')) && sent.join() === 'fin:debt' && V.form === null && FF.records().length === 0, JSON.stringify([d, p, sent, FF.records()]).slice(0, 700));
      await fill('fin:edit:boat_bank', {});
      C.ok('B13: saving the views\' form again with nothing changed saves nothing', sent.join() === 'fin:debt' && V.form === null && V.note === 'saved debt', JSON.stringify([sent, V.note]));
      await fill('fin:edit:boat_bank', { schedule: false });
      C.ok('B13: taking a debt\'s payments off the calendar takes the payment item off every board and the calendar, and it goes; the debt stays',
        !A.items.boat_payment && Object.values(A.components).every(c => !c.items.includes('item:boat_payment')) && !!A.items.boat_bank && sent.join() === 'fin:debt,fin:debt', JSON.stringify([sent, A.components]).slice(0, 600));
      await fill('fin:new:income', { name: 'Paycheck two', gross: '2000', sched: 'every', every: '14', start: '2026-12-04', dedN: 1, ded0name: 'Tax', ded0kind: 'percent', ded0value: '12.5' });
      const pc = A.items.paycheck_two;
      C.ok('B13: a new pay from the views goes through Budget\'s circuit: take-home, its deduction and payday, in Pay, on the income board, the calendar and the plan',
        !!pc && pc.values.amount === 1750 && pc.values.gross === 2000 && pc.values.deductions[0].value === 12.5 && pc.values.every === 14 && pc.values.category === 'Pay' && ['bi', 'cal', 'reqs'].every(k => A.components[k].items.includes('item:paycheck_two')), JSON.stringify(pc));
      const before = JSON.stringify(A); await fill('fin:new:asset', { name: 'x'.repeat(61), assetKind: 'cash', amount: '10' });
      C.ok('B13: an asset Budget\'s circuit refuses (a name over 60 characters) saves nothing, and the form stays open saying so',
        JSON.stringify(A) === before && !!V.form && V.form.errors[0] === 'The asset was not accepted.' && FF.records().some(x => /budget:AssetForm/.test(x.context)), JSON.stringify([V.form && V.form.errors, FF.records()]).slice(0, 400));
      /* 1.8.185: a change made to the atlas outside Budget's store bumps rev, as the store's own saves do (BudgetFlows.applyOpsTo);
         the atlas kept in circuit-wasm (Exp7Lang.keep) is sent again whole when rev moves without budgetSynced */
      V.form = null; delete A.meta.boardIds.asset; A.rev++; FF.clear(); const before2 = JSON.stringify(A); await fill('fin:new:asset', { name: 'Savings', assetKind: 'cash', amount: '10' });
      C.ok('B13: with no asset board in the atlas, a new asset is refused: nothing saved, and the form says the asset was not accepted',
        JSON.stringify(A) === before2 && !!V.form && V.form.errors[0] === 'The asset was not accepted.', JSON.stringify([V.form && V.form.errors]));
      V.form = null; }
    const badF = [['a payment off the level payment Budget\'s debt rule gives', 'DebtForm', { Item: 'd1', New: false, Creditor: 'Acme Bank', Purpose: 'Car', Balance: 5000, AsOf: '2026-12-01', Apr: 6, Terms: 24, Every: 30, Payment: 200, Schedule: false, Pay: '', First: '', Until: '', Last: 0 }],
      ['payments put on an expense that isn\'t made for the debt', 'DebtForm', { Item: 'd2', New: false, Creditor: 'Store', Purpose: 'Sofa', Balance: 900, AsOf: '2026-12-01', Apr: 0, Terms: 12, Every: 30, Payment: 75, Schedule: true, Pay: 'm2', First: '2026-12-31', Until: '2027-11-26', Last: 75 }],
      ['taking off payments of an expense that isn\'t made for the debt', 'DebtForm', { Item: 'd2', New: false, Creditor: 'Store', Purpose: 'Sofa', Balance: 900, AsOf: '2026-12-01', Apr: 0, Terms: 12, Every: 30, Payment: 75, Schedule: false, Pay: 'm2', First: '', Until: '', Last: 0 }],
      ['a pay that repeats once', 'PayForm', { Item: 'p2', New: false, Name: 'Side job', Gross: 400, Net: 400, Lines: [], First: '2026-12-04', Repeat: 'once', Every: 0, Days: [] }],
      ['a take-home that isn\'t gross less the deductions', 'PayForm', { Item: 'p2', New: false, Name: 'Side job', Gross: 400, Net: 390, Lines: [], First: '2026-12-04', Repeat: 'every', Every: 14, Days: [] }],
      ['an edit of an asset that is a debt', 'AssetForm', { Item: 'd1', New: false, Name: 'Car', Kind: 'owned', Amount: 9000, AsOf: '' }],
      ['a new asset over one that is there', 'AssetForm', { Item: 'a1', New: true, Name: 'Checking', Kind: 'cash', Amount: 1, AsOf: '' }]];
    badF.forEach(([why, ev, a]) => { FF.clear(); const r = JF.budgetChange(ex13('all'), ev, a), rr = FF.records();
      C.ok('B13: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FF.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
    delete Wf.__exp7ViewsPropose; delete Wf.__budgetUi;
  }
  /* phase B14 (Exp7 1.8.154, language 14): on a Budget atlas the boards' own saves go through Budget's circuit: a rename
   * (RenameItem: Budget.Rename), Remove (RemoveItem: Budget.Remove), the debt an expense pays and none (PaysDebt,
   * PaysNoDebt: Budget.PayFor, NotPaying), a new resource and one taken away (NewResource, ResourceRemoved:
   * Budget.AddResource, RemoveResource). Compared with 1.8.153's saves (fixtures/budget-1.8.153-saves.js) put through
   * syncCalPlanOps, as submitViews saved them. Made-up data only. */
  {
    const Wb = await load({ patch: s => s.replace('function submitViews(ops,src,V){', OLD153 + 'window.__brdOld=oldBoardOps;\nfunction submitViews(ops,src,V){') });
    const JB = Wb.Exp7Journal, FB = Wb.Exp7Fail; await Wb.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); JB.journalApplyOps(ops, x); return x; };
    /* known changes: an item that goes leaves every list (not only its board, the calendar and the plan), and a payment that
       stops paying a debt loses its payTo (rather than keeping an empty one) */
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) { for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; if (it.values && it.values.payTo === '') delete it.values.payTo; }
      for (const c of Object.values(w.components)) if (Array.isArray(c.items)) c.items = c.items.filter(r => !/^item:/.test(r) || w.items[r.slice(5)]); return w; };
    const ex14 = where => { const A = { meta: { budget: 1, budgetBoards: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'board_expense', income: 'board_income', asset: 'board_asset', debt: 'board_debt' } }, joys: {},
      components: { cal: { items: ['item:food', 'item:m1', 'item:d1p', 'item:rent'] }, board_expense: { items: ['item:food', 'item:d1p', 'item:rent', 'item:fun'] }, board_income: { items: ['item:p1'] }, board_asset: { items: ['item:a1'] }, board_debt: { items: ['item:d1', 'item:d2'] }, reqs: { items: ['item:food', 'item:rent', 'item:m1'] }, resources: { items: ['item:r1', 'item:r2'] } },
      items: {
        food: { id: 'food', name: 'Food', alts: { members: ['item:m1', 'item:m2', 'item:m3'] }, values: { type: 'expense', uses: ['item:r1'], date: '2026-12-01' } },
        m1: { id: 'm1', name: 'Market', values: { type: 'expense', amount: -50, date: '2026-12-02' } }, m2: { id: 'm2', name: 'Diner', values: { type: 'expense', amount: -20 } }, m3: { id: 'm3', name: 'Shared', values: { type: 'expense' } },
        fun: { id: 'fun', name: 'Fun', alts: { members: ['item:m3', 'item:m4'] }, values: { type: 'expense', payTo: 'item:d2' } }, m4: { id: 'm4', name: 'Movies', values: { type: 'expense', uses: ['item:r1', 'item:r2'] } },
        rent: { id: 'rent', name: 'Rent', values: { type: 'expense', amount: -900, date: '2026-12-01', repeat: 'monthdays', on: [1] } },
        p1: { id: 'p1', name: 'Paycheck', values: { type: 'income', amount: 2000 } }, a1: { id: 'a1', name: 'Checking', values: { type: 'asset', assetKind: 'cash', amount: 500 } },
        d1: { id: 'd1', name: 'Car (Bank)', values: { type: 'debt', amount: 5000 } }, d2: { id: 'd2', name: 'Sofa (Store)', values: { type: 'debt', amount: 900 } },
        d1p: { id: 'd1p', name: 'Car payment', values: { type: 'expense', payTo: 'item:d1', autoFor: 'item:d1', amount: -220, date: '2026-12-01' } },
        r1: { id: 'r1', name: 'Flour', values: { kind: 'resource', unit: 'kg', stock: 3 } }, r2: { id: 'r2', name: 'Sugar', values: { kind: 'resource' } } } };
      if (where === 'nores') delete A.components.resources; if (where === 'own') A.meta.planOwn = true; return A; };
    const got = [];
    Wb.__exp7ViewsPropose = { b14v: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve({ ok: true }); } };
    const view = w => ({ id: 'b14v', atlasW: w, open: {}, ren: {}, calNav: { level: 'day', day: '2026-12-02', year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } });
    const act = (V, a, x) => { if (a.startsWith('rename:')) { V.ren[a.slice(7)] = x; return Wb.commitRename(V, a.slice(7)); }
      if (a === 'res:add') { V.form = { kind: 'resource', name: x.name, unit: x.unit, stock: x.stock }; return Wb.hostFormAct(V, 'form:ok'); } return Wb.hostBoardAct(V, a); };
    const ids = ['food', 'm1', 'm2', 'm3', 'fun', 'm4', 'rent', 'p1', 'a1', 'd1', 'd2', 'd1p', 'r1', 'r2', 'nope'];
    const cases = [];
    for (const id of ids) for (const n of ['Groceries', '  Two   words ', '', 'Food', 'x'.repeat(60), 'y'.repeat(61)]) cases.push(['rename:' + id, n]);
    for (const id of ids) cases.push(['brd:remove:' + id]);
    for (const id of ids) for (const d of ['d1', 'd2', 'food', 'r1', 'gone']) cases.push(['brd:payto:' + id + '/' + d]);
    for (const id of ids) cases.push(['brd:payclear:' + id]);
    for (const name of ['Salt', 'Flour', '', 'z'.repeat(61)]) for (const unit of ['', 'kg', 'u'.repeat(61)]) for (const stock of ['', '2.5', '0', '-1', 'abc']) cases.push(['res:add', { name, unit, stock }]);
    for (const id of ids) cases.push(['res:remove:' + id]);
    /* why Budget's circuit refuses a save the old one made */
    const whyNot = (w, a, x) => { let m;
      if (a.startsWith('rename:')) return String(x).replace(/\s+/g, ' ').trim().length > 60 ? 'longName' : null;
      if (a.startsWith('brd:remove:')) return w.items[a.slice(11)] ? null : 'gone';
      if ((m = /^brd:payto:(.+)\/(.+)$/.exec(a))) return m[1] === m[2] ? 'paysItself' : (w.items[m[2]] && w.items[m[2]].values.type === 'debt' ? null : 'notDebt');
      if (a === 'res:add') return x.name.length > 60 ? 'longName' : x.unit.length > 60 ? 'longUnit' : !w.components.resources ? 'noResources' : null;
      if (a.startsWith('res:remove:')) return w.items[a.slice(11)].values.kind === 'resource' ? null : 'notResource';
      return null; };
    const tally = { same: 0, nothing: 0, longName: 0, gone: 0, paysItself: 0, notDebt: 0, longUnit: 0, noResources: 0, notResource: 0 }, bad14 = [];
    for (const where of ['all', 'nores', 'own']) for (const [a, x] of cases) {
      const w = ex14(where), V = view(w); got.length = 0; FB.clear(); const old = Wb.__brdOld(V, a, x); act(V, a, x); const recs = FB.records();
      if (!old || !old.length) { if (got.length === 0) tally.nothing++; else bad14.push([where, a, x, 'nothing', got.map(g => g.ops)]); continue; }
      const no = whyNot(w, a, x);
      if (no) { const ok = got.length === 0 && (no === 'gone' || recs.some(r => /(^|:)budget:(RenameItem|RemoveItem|PaysDebt|NewResource|ResourceRemoved)(:|$)/.test(r.context))); if (ok) tally[no]++; else bad14.push([where, a, x, no, got.length, recs]); continue; }
      const want = norm(on(w, Wb.syncCalPlanOps(old.map(o => Object.assign({}, o)), V))), have = got.length === 1 ? norm(on(w, got[0].ops)) : null;
      if (have && canon(have) === canon(want) && got[0].proc === 'ui:views' && recs.length === 0) tally.same++; else if (bad14.length < 4) bad14.push([where, a, x, recs, have ? canon(have).slice(0, 600) : got, canon(want).slice(0, 600)]); else bad14.push(0); }
    C.ok('B14: every rename, Remove, debt a payment pays (or none), new resource and resource taken away on Budget\'s boards (with the Resources list or none, and the plan the atlas keeps or names) from Budget\'s circuit leaves the atlas as the old save did, or is refused for a known reason',
      canon(tally) === canon({ same: 337, nothing: 165, longName: 87, gone: 3, paysItself: 12, notDebt: 120, longUnit: 30, noResources: 20, notResource: 36 }) && bad14.length === 0, canon(tally) + ' ' + JSON.stringify(bad14).slice(0, 1500));

    /* the boards through a views host: each save lands in the atlas */
    { const A = ex14('all'), sent = []; Wb.__exp7ViewsPropose = { b14w: (ops, proc, src) => { sent.push(src); JB.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
      const V = Object.assign(view(A), { id: 'b14w' }); FB.clear();
      act(V, 'brd:remove:food');
      C.ok('B14: Remove on a category takes it off every board, the calendar and the plan, with the choice under it that nothing else uses; the ones on the calendar or under another category stay',
        !A.items.food && !A.items.m2 && !!A.items.m1 && !!A.items.m3 && Object.values(A.components).every(c => !c.items.includes('item:food')) && sent.join() === 'board:remove' && FB.records().length === 0, JSON.stringify([sent, Object.keys(A.items), FB.records()]).slice(0, 600));
      act(V, 'brd:remove:d2');
      C.ok('B14: Remove on a debt: the expense that paid it stops paying it (its payTo goes)', !A.items.d2 && !('payTo' in A.items.fun.values) && !A.components.board_debt.items.includes('item:d2'), JSON.stringify(A.items.fun));
      act(V, 'rename:rent', '  Rent   and water ');
      C.ok('B14: a rename from a board goes through Budget\'s circuit, its spaces tidied', A.items.rent.name === 'Rent and water' && sent[sent.length - 1] === 'board:rename', JSON.stringify([A.items.rent, sent]));
      FB.clear(); const b0 = JSON.stringify(A); act(V, 'rename:rent', 'w'.repeat(61));
      C.ok('B14: a name over 60 characters is refused: nothing saved, the row keeps the name it has, and the refusal is recorded in budget:RenameItem',
        JSON.stringify(A) === b0 && !(V.ren && 'rent' in V.ren) && FB.records().some(r => /budget:RenameItem/.test(r.context)), JSON.stringify(FB.records()).slice(0, 300));
      act(V, 'brd:payto:rent/d1');
      C.ok('B14: picking the debt an expense pays goes through Budget\'s circuit', A.items.rent.values.payTo === 'item:d1' && V.note === 'pays d1' && V.form === null, JSON.stringify([A.items.rent, V.note]));
      act(V, 'brd:payclear:rent'); const n1 = sent.length; act(V, 'brd:payclear:rent');
      C.ok('B14: Not a debt payment takes the link off (payTo goes); on one that pays none it saves nothing', !('payTo' in A.items.rent.values) && sent.length === n1 && V.note === 'not a debt payment', JSON.stringify([A.items.rent, sent]));
      act(V, 'res:add', { name: 'Salt', unit: 'g', stock: '250' });
      C.ok('B14: a new resource goes through Budget\'s circuit: its unit and stock, on the Resources list', A.items.salt && A.items.salt.values.kind === 'resource' && A.items.salt.values.unit === 'g' && A.items.salt.values.stock === 250 && A.components.resources.items.includes('item:salt') && V.form === null,
        JSON.stringify([A.items.salt, A.components.resources]));
      act(V, 'res:remove:r1');
      C.ok('B14: a resource taken away leaves the Resources list and every item that used it, and goes', !A.items.r1 && !A.components.resources.items.includes('item:r1') && A.items.m4.values.uses.join() === 'item:r2', JSON.stringify([A.items.m4, A.components.resources]));
      delete A.components.resources; FB.clear(); const b1 = JSON.stringify(A); act(V, 'res:add', { name: 'Pepper', unit: '', stock: '' });
      C.ok('B14: with no Resources list in the atlas, a new resource is refused: nothing saved, and the form stays open saying so',
        JSON.stringify(A) === b1 && !!V.form && V.note === 'the resource was not added' && FB.records().some(r => /budget:NewResource/.test(r.context)), JSON.stringify([V.note, FB.records()]).slice(0, 300));
      V.form = null; }
    /* another app's board still saves its own ops */
    { const sent = []; Wb.__exp7ViewsPropose = { b14o: (ops, proc, src) => { sent.push([src, ops]); return Promise.resolve({ ok: true }); } };
      const A = { meta: { calId: 'trip_calendar', boardId: 'trip_calendar_board' }, components: { trip_calendar: { items: ['item:t1'] }, trip_calendar_board: { items: ['item:t1'] } }, items: { t1: { id: 't1', name: 'Tent', values: {} } } };
      const V = Object.assign(view(A), { id: 'b14o' }); FB.clear(); act(V, 'rename:t1', 'Big tent');
      C.ok('B14: a board of an atlas that isn\'t Budget\'s renames as it did, without Budget\'s circuit', sent.length === 1 && sent[0][0] === 'board:rename' && canon(sent[0][1]) === canon([{ path: 'items/t1/name', op: 'set', value: 'Big tent' }]) && FB.records().length === 0, JSON.stringify(sent)); }
    const badB = [['a rename of an item that isn\'t there', 'RenameItem', { Item: 'nope', Name: 'X' }],
      ['Remove of an item that isn\'t there', 'RemoveItem', { Item: 'nope' }],
      ['a payment for an item that isn\'t a debt', 'PaysDebt', { Item: 'rent', Debt: 'p1' }],
      ['a debt paying itself', 'PaysDebt', { Item: 'd1', Debt: 'd1' }],
      ['a new resource over an item that is there', 'NewResource', { Item: 'r1', Name: 'Flour', Unit: '', HasStock: false, Stock: 0 }],
      ['a unit over 60 characters', 'NewResource', { Item: 'r9', Name: 'Oats', Unit: 'u'.repeat(61), HasStock: false, Stock: 0 }],
      ['taking away an item that isn\'t a resource as one', 'ResourceRemoved', { Item: 'rent' }]];
    badB.forEach(([why, ev, a]) => { FB.clear(); const r = JB.budgetChange(ex14('all'), ev, a), rr = FB.records();
      C.ok('B14: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FB.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
    delete Wb.__exp7ViewsPropose;
  }
  /* phase B15 (Exp7 1.8.155, language 14): on a Budget atlas the boards' remaining saves go through Budget's circuit: the
   * sign on a values form (AmountSign: Budget.SetAmount), Set values (ItemValues: Budget.SetValues), a new item category
   * (NewCategory: Budget.AddCategory) and a choice taken off its category (ChoiceRemoved: Budget.RemoveChoice); Budget's
   * flows claim only form:cancel, so the host forms' own Save, Create and sign buttons reach the host. Compared with
   * 1.8.154's saves (fixtures/budget-1.8.154-saves.js) put through syncCalPlanOps, as submitViews saved them. A board's
   * sort and filter stay outside the circuit. Made-up data only. */
  {
    const W = await load({ patch: s => s.replace('function submitViews(ops,src,V){', OLD154 + 'window.__brdOld=oldBoardOps154;\nfunction submitViews(ops,src,V){') });
    const J = W.Exp7Journal, FL = W.Exp7Fail; await W.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); J.journalApplyOps(ops, x); return x; };
    /* known change: Set values with no day takes the day off (1.8.154 kept an empty one) */
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) { for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k]; if (it.values && it.values.date === '') delete it.values.date; }
      for (const c of Object.values(w.components)) if (Array.isArray(c.items)) c.items = c.items.filter(r => !/^item:/.test(r) || w.items[r.slice(5)]); return w; };
    const BV = { layout: 'board' };
    const ex = where => { const A = { meta: { budget: 1, budgetBoards: 1, calId: 'cal', planId: 'reqs', boardIds: { expense: 'board_expense', income: 'board_income', asset: 'board_asset', debt: 'board_debt' } }, joys: {},
      components: { cal: { items: ['item:food', 'item:m1', 'item:rent'] }, board_expense: { view: BV, items: ['item:food', 'item:rent', 'item:fun'], state: { sort: 'date' } }, board_income: { view: { layout: 'board', sort: 'category' }, items: ['item:p1'], state: null },
        board_asset: { view: BV, items: ['item:a1'], state: { sort: 'name', filter: 'scheduled' } }, board_debt: { view: BV, items: ['item:d1'] }, reqs: { items: ['item:food', 'item:rent', 'item:m1'] }, resources: { view: BV, items: ['item:r1'], state: {} } },
      items: {
        food: { id: 'food', name: 'Food', alts: { members: ['item:m1', 'item:m2', 'item:m3'], unavail: ['item:m2'], pref: 'item:m3', method: 'best' }, state: { userPick: 'item:m1' }, values: { type: 'expense', date: '2026-12-01' } },
        m1: { id: 'm1', name: 'Market', values: { type: 'expense', amount: -50, date: '2026-12-02' } }, m2: { id: 'm2', name: 'Diner', values: { type: 'expense', amount: -20 } }, m3: { id: 'm3', name: 'Shared', values: { type: 'expense' } },
        fun: { id: 'fun', name: 'Fun', alts: { members: ['item:m3', 'item:m4', 'item:gone'] }, values: { type: 'expense', every: 7, repeat: 'every' } }, m4: { id: 'm4', name: 'Movies', values: { type: 'expense' } },
        rent: { id: 'rent', name: 'Rent', values: { type: 'expense', amount: -900, date: '2026-12-01', repeat: 'monthdays', on: [1] } },
        p1: { id: 'p1', name: 'Paycheck', values: { type: 'income', amount: 2000 } }, a1: { id: 'a1', name: 'Checking', values: { type: 'asset', assetKind: 'cash', amount: 500 } },
        d1: { id: 'd1', name: 'Car (Bank)', values: { type: 'debt', amount: 5000 } }, bare: { id: 'bare', name: 'Bare' },
        r1: { id: 'r1', name: 'Flour', values: { kind: 'resource', unit: 'kg', stock: 3 } } } };
      if (where === 'own') A.meta.planOwn = true; return A; };
    const got = [];
    W.__exp7ViewsPropose = { b15v: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve({ ok: true }); } };
    const view = (w, root) => ({ id: 'b15v', atlasW: w, open: {}, ren: {}, root: root ? ['comp:' + root] : null, calNav: { level: 'day', day: '2026-12-02', year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } });
    const ids = ['food', 'm1', 'm2', 'm3', 'fun', 'm4', 'rent', 'p1', 'a1', 'd1', 'bare', 'r1', 'nope'];
    const boards = ['board_expense', 'board_income', 'board_asset', 'board_debt', 'resources'];
    const cases = [];
    for (const id of ids) for (const amt of ['-5', '5', '0', '', 'abc', '1e3']) cases.push(['form:sign', { item: id, amount: amt }]);
    for (const id of ids) for (const date of ['2026-12-05', '', 'Dec 5', null]) for (const rep of ['', 'once', 'every', 'monthdays', 'weekly']) for (const amt of ['', '-12.5', 'x']) cases.push(['values', { item: id, date, repeat: rep, amount: amt }]);
    for (const b of boards) for (const name of ['Snacks', '  Snacks ', '', 'Food', 'z'.repeat(60), 'z'.repeat(61)]) for (const [usesIds, jreq] of [[{}, ''], [{ r1: true, m4: true, nope: true, d1: false }, 'rent'], [{}, 'gone']]) cases.push(['newitem', { board: b, name, usesIds, jreq }]);
    for (const id of ids) for (const mid of ['m1', 'm2', 'm3', 'm4', 'gone', 'rent', 'item:m1']) cases.push(['alt:remove:' + id + '/' + mid]);
    const act = (V, a, x) => { got.length = 0;
      if (a === 'form:sign') { V.form = { kind: 'values', item: x.item, amount: x.amount }; return W.hostFormAct(V, 'form:sign'); }
      if (a === 'values') { V.form = Object.assign({ kind: 'values' }, x); return W.hostFormAct(V, 'form:ok'); }
      if (a === 'newitem') { V.root = ['comp:' + x.board]; V.form = { kind: 'newitem', name: x.name, usesIds: x.usesIds, jreq: x.jreq }; return W.hostFormAct(V, 'form:ok'); }
      return W.hostBoardAct(V, a); };
    const whyNot = (w, a, x) => {
      if (a === 'form:sign') return w.items[x.item] && !w.items[x.item].values ? 'noValues' : null;
      if (a === 'values') { const it = w.items[x.item]; if (!it) return null; const v = it.values;
        if (x.amount !== '' && !isFinite(+x.amount)) return 'notNumber'; if (!v) return 'noValues';
        if (x.date && x.date.trim().length !== 10) return 'badDate';
        if (x.repeat && !['once', 'every', 'monthdays'].includes(x.repeat)) return 'badRepeat';
        if (x.repeat === 'every' && !(v.every >= 1)) return 'noEvery'; if (x.repeat === 'monthdays' && !(v.on && v.on.length)) return 'noDays'; return null; }
      if (a === 'newitem') return x.name.trim().length > 60 ? 'longName' : null;
      return null; };
    const tally = {}, bad = []; const T = k => tally[k] = (tally[k] || 0) + 1;
    for (const where of ['all', 'own']) for (const [a, x] of cases) {
      const w = ex(where), root = a === 'newitem' ? x.board : 'board_expense', V = view(w, root); FL.clear(); const old = W.__brdOld(V, a, x); act(V, a, x); const recs = FL.records().filter(r => r.code !== 'CIRCUIT_INVALID');
      if (!old || !old.length) { if (got.length === 0) T('nothing'); else bad.push([where, a, x, 'nothing', got.map(g => g.ops)]); continue; }
      const no = whyNot(w, a, x);
      if (no) { const ok = got.length === 0 && (no === 'notNumber' ? recs.length === 0 : recs.some(r => /budget:(ItemValues|NewCategory|AmountSign|ChoiceRemoved)/.test(r.context))); if (ok) T(no); else bad.push([where, a, x, no, got.length, recs]); continue; }
      const want = norm(on(w, W.syncCalPlanOps(old.map(o => Object.assign({}, o)), V))), have = got.length === 1 ? norm(on(w, got[0].ops)) : got.length === 0 ? norm(w) : null;
      if (have && canon(have) === canon(want) && (!got.length || got[0].proc === 'ui:views') && recs.length === 0) { T('same'); continue; }
      /* a choice shared by two categories puts each dated category on a board on the calendar (1.8.154: only the first) */
      if (have && recs.length === 0) { const w2 = cl(want); for (const c of Object.values(w2.items)) if (c.alts && c.id !== undefined && (c.alts.members || []).includes('item:' + (x && x.item)) && !w2.components.cal.items.includes('item:' + c.id)) w2.components.cal.items.push('item:' + c.id);
        if (canon(have) === canon(w2)) { T('otherOwner'); continue; } }
      if (false) T('same'); else bad.push([where, a, x, recs, have ? canon(have).slice(0, 700) : got, canon(want).slice(0, 700)]); }
    C.ok('B15: every sign, Set values, new item category and choice taken off its category on Budget\'s boards (with the plan the atlas names or keeps) from Budget\'s circuit leaves the atlas as the old save did, puts each dated category holding a choice on the calendar, or is refused for a known reason',
      canon(tally) === canon({ badDate: 220, badRepeat: 132, longName: 30, noDays: 120, noEvery: 120, noValues: 88, notNumber: 480, nothing: 378, otherOwner: 8, same: 502 }) && bad.length === 0, canon(tally) + ' ' + JSON.stringify(bad).slice(0, 1500));

    /* the boards through a views host: each save lands in the atlas */
    { const A = ex('all'), sent = []; W.__exp7ViewsPropose = { b15w: (ops, proc, src) => { sent.push(src); J.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
      const V = Object.assign(view(A, 'board_expense'), { id: 'b15w' }); FL.clear();
      C.ok('B15: Budget\'s flows claim only Cancel among the form buttons, so the host forms\' Save, Create and sign buttons reach the host',
        W.BudgetFlows.handles('form:cancel') && !W.BudgetFlows.handles('form:ok') && !W.BudgetFlows.handles('form:sign') && !W.BudgetFlows.handles('form:reqpick:rent'), '');
      V.form = { kind: 'values', item: 'm1', amount: '-50' }; W.hostFormAct(V, 'form:sign');
      C.ok('B15: the sign on a values form saves the amount through Budget\'s circuit', A.items.m1.values.amount === 50 && sent.join() === 'board:sign' && V.note === 'not consuming m1', JSON.stringify([A.items.m1, sent, V.note]));
      V.form = { kind: 'values', item: 'rent', date: ' 2026-12-10 ', repeat: 'monthdays', amount: '-950' }; W.hostFormAct(V, 'form:ok');
      C.ok('B15: Set values saves the day, repeat and amount through Budget\'s circuit and closes the form', A.items.rent.values.date === '2026-12-10' && A.items.rent.values.amount === -950 && V.form === null && V.note === 'values saved' && sent[sent.length - 1] === 'board:values', JSON.stringify([A.items.rent, V.note]));
      const n0 = sent.length, b0 = JSON.stringify(A); V.form = { kind: 'values', item: 'rent', date: '2026-12-10', repeat: '', amount: 'ten' }; W.hostFormAct(V, 'form:ok');
      C.ok('B15: an amount that isn\'t a number is not saved: the form stays open saying so', sent.length === n0 && JSON.stringify(A) === b0 && !!V.form && V.note === 'the amount is not a number', JSON.stringify([V.note]));
      FL.clear(); V.form = { kind: 'values', item: 'rent', date: '2026-12-10', repeat: 'weekly', amount: '' }; W.hostFormAct(V, 'form:ok');
      C.ok('B15: a repeat Budget doesn\'t have is refused: nothing saved, the form stays open, and the refusal is recorded in budget:ItemValues',
        sent.length === n0 && JSON.stringify(A) === b0 && !!V.form && V.note === 'the values were not saved' && FL.records().some(r => /budget:ItemValues/.test(r.context)), JSON.stringify([V.note, FL.records()]).slice(0, 400));
      V.form = { kind: 'values', item: 'm4', date: '2026-12-20', repeat: '', amount: '' }; W.hostFormAct(V, 'form:ok');
      C.ok('B15: a day on a choice puts the category holding it on the calendar when the category is on a board', A.items.m4.values.date === '2026-12-20' && A.components.cal.items.includes('item:fun'), JSON.stringify(A.components.cal));
      V.form = { kind: 'newitem', name: ' Snacks ', usesIds: { r1: true }, jreq: 'rent' }; W.hostFormAct(V, 'form:ok'); const sn = A.items.snacks;
      C.ok('B15: a new item category on the expense board goes through Budget\'s circuit: an expense, outgoing and consumed, with what it uses and requires, on the board and the plan',
        sn && sn.name === 'Snacks' && sn.values.type === 'expense' && sn.values.flow === 'out' && sn.values.consume === true && sn.values.uses.join() === 'item:r1' && sn.jreq === 'item:rent'
        && A.components.board_expense.items.includes('item:snacks') && A.components.reqs.items.includes('item:snacks') && !A.components.cal.items.includes('item:snacks') && V.form === null && V.note === 'added item category Snacks', JSON.stringify([sn, V.note]));
      FL.clear(); const b1 = JSON.stringify(A); V.form = { kind: 'newitem', name: 'n'.repeat(61), usesIds: {}, jreq: '' }; W.hostFormAct(V, 'form:ok');
      C.ok('B15: a category name over 60 characters is refused: nothing saved, the form stays open saying so, recorded in budget:NewCategory',
        JSON.stringify(A) === b1 && !!V.form && V.note === 'the item category was not added' && FL.records().some(r => /budget:NewCategory/.test(r.context)), JSON.stringify([V.note, FL.records()]).slice(0, 400));
      V.form = null; W.hostBoardAct(V, 'alt:remove:food/m2');
      C.ok('B15: a choice marked unavailable taken off its category leaves the list and the mark, and goes when nothing else uses it',
        !A.items.m2 && !A.items.food.alts.members.includes('item:m2') && !A.items.food.alts.unavail.includes('item:m2') && V.note === 'removed item Diner' && sent[sent.length - 1] === 'board:alt-remove', JSON.stringify([A.items.food, V.note]));
      W.hostBoardAct(V, 'alt:remove:food/m1');
      C.ok('B15: the picked choice taken off its category loses the pick and stays when the calendar still lists it',
        !!A.items.m1 && !A.items.food.alts.members.includes('item:m1') && !('userPick' in (A.items.food.state || {})) && A.items.food.alts.pref === 'item:m3', JSON.stringify(A.items.food));
      const n2 = sent.length; FL.clear(); W.hostBoardAct(V, 'alt:remove:food/rent');
      C.ok('B15: an item that isn\'t one of the category\'s choices is not taken off: nothing sent, nothing recorded', sent.length === n2 && FL.records().length === 0, JSON.stringify(FL.records()));
      V.form = null; }
    /* another app's board still saves its own ops */
    { const sent = []; W.__exp7ViewsPropose = { b15o: (ops, proc, src) => { sent.push([src, ops]); return Promise.resolve({ ok: true }); } };
      const A = { meta: { calId: 'trip_calendar', boardId: 'trip_calendar_board' }, components: { trip_calendar: { items: ['item:t1'] }, trip_calendar_board: { view: { layout: 'board' }, items: ['item:t1'] } }, items: { t1: { id: 't1', name: 'Tent', values: { amount: 5 } } } };
      const V = Object.assign(view(A, 'trip_calendar_board'), { id: 'b15o' }); FL.clear(); V.form = { kind: 'values', item: 't1', amount: '5' }; W.hostFormAct(V, 'form:sign');
      C.ok('B15: a board of an atlas that isn\'t Budget\'s saves the sign as it did, without Budget\'s circuit', sent.length === 1 && sent[0][0] === 'board:sign' && canon(sent[0][1]) === canon([{ path: 'items/t1/values/amount', op: 'set', value: -5 }]) && FL.records().length === 0, JSON.stringify(sent)); }
    const badB = [['a sign on an item with no values', 'AmountSign', { Item: 'bare', Amount: -1 }],
      ['a day that isn\'t YYYY-MM-DD', 'ItemValues', { Item: 'rent', When: 'Dec 5', Repeat: '', HasAmount: false, Amount: 0 }],
      ['every on an item with no days apart', 'ItemValues', { Item: 'rent', When: '', Repeat: 'every', HasAmount: false, Amount: 0 }],
      ['monthdays on an item with no days of the month', 'ItemValues', { Item: 'fun', When: '', Repeat: 'monthdays', HasAmount: false, Amount: 0 }],
      ['a new category over an item that is there', 'NewCategory', { Item: 'food', Board: 'board_expense', Name: 'Food', Uses: [], Requires: '' }],
      ['a new category that uses an item that isn\'t there', 'NewCategory', { Item: 'tea', Board: 'board_expense', Name: 'Tea', Uses: ['gone'], Requires: '' }],
      ['a new category on a board that isn\'t there', 'NewCategory', { Item: 'tea', Board: 'nowhere', Name: 'Tea', Uses: [], Requires: '' }],
      ['taking off a choice the category doesn\'t have', 'ChoiceRemoved', { Cat: 'food', Member: 'rent' }]];
    badB.forEach(([why, ev, a]) => { FL.clear(); const r = J.budgetChange(ex('all'), ev, a), rr = FL.records();
      C.ok('B15: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FL.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
    delete W.__exp7ViewsPropose;
  }

  /* phase B16 (Exp7 1.8.156, language 14): on a Budget atlas the calendar's saves go through Budget's circuit: a new
   * spending or income item put on the selected days (CalendarNew: Budget.AddDated), an item or step put on them
   * (CalendarPlace: Budget.PlaceDated), with a day, a span or a repeat (every, days of the month, until), and Remove on the
   * selected days (CalendarRemoved: Budget.Unschedule). Compared with 1.8.155's saves (fixtures/budget-1.8.155-calendar.js)
   * put through syncCalPlanOps, as submitViews saved them. Days picked one by one (repeat dates), an item that repeats on
   * them and a new routine keep their own ops; month navigation is view state. Known changes: a time or end time that is
   * "" (all day) is left out; a name or category over 60 characters is refused; an item with no values isn't placed; an
   * item with no type isn't put on a board (1.8.155 put it on the board the atlas opens on). Made-up data only. */
  {
    const W = await load({ patch: s => s.replace('function submitViews(ops,src,V){', OLD155C + 'window.__calOld=oldCalOps155;\nfunction submitViews(ops,src,V){') });
    const J = W.Exp7Journal, FL = W.Exp7Fail; await W.Exp7Lang.ready;
    const cl = x => JSON.parse(JSON.stringify(x)), canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, q) => (o[q] = v[q], o), {}) : v);
    const on = (w, ops) => { const x = cl(w); J.journalApplyOps(ops, x); return x; };
    const norm = w => { w = cl(w); delete w.rev; for (const it of Object.values(w.items)) { for (const k of ['factors', 'state']) if (it[k] && !Object.keys(it[k]).length) delete it[k];
      if (it.values) for (const k of ['time', 'endTime']) if (it.values[k] === '') delete it.values[k]; } return w; };
    const BV = { layout: 'board' };
    const ex = where => { const A = { meta: { budget: 1, budgetBoards: 1, calId: 'cal', planId: 'reqs', boardId: 'board_expense', boardIds: { expense: 'board_expense', income: 'board_income', asset: 'board_asset', debt: 'board_debt' } }, joys: {},
      components: { cal: { view: { layout: 'calendar', month: '2026-12' }, items: ['item:food', 'item:rent', 'item:pick', 'item:span'] }, board_expense: { view: BV, items: ['item:food', 'item:rent', 'item:fun', 'item:span', 'item:dates'] }, board_income: { view: BV, items: ['item:p1'] },
        board_asset: { view: BV, items: ['item:a1'] }, board_debt: { view: BV, items: [] }, reqs: { items: ['item:food', 'item:rent', 'item:span'] } },
      items: {
        food: { id: 'food', name: 'Food', alts: { members: ['item:m1', 'item:m2'], pref: 'item:m1', method: 'best' }, values: { type: 'expense', date: '2026-12-01' } },
        m1: { id: 'm1', name: 'Market', values: { type: 'expense', amount: -50, date: '2026-12-02', time: '08:00' } }, m2: { id: 'm2', name: 'Diner', values: { type: 'expense', amount: -20 } },
        fun: { id: 'fun', name: 'Fun', alts: { members: ['item:m3'] }, values: { type: 'expense' } }, m3: { id: 'm3', name: 'Movies', values: { type: 'expense', amount: -12 } },
        rent: { id: 'rent', name: 'Rent', values: { type: 'expense', amount: -900, date: '2026-12-01', repeat: 'monthdays', on: [1], until: '2027-06-30', allDay: true } },
        span: { id: 'span', name: 'Trip', values: { type: 'expense', amount: -300, date: '2026-12-20', days: 3, repeat: 'once' } },
        pick: { id: 'pick', name: 'Gym', values: { type: 'expense', amount: -10, date: '2026-12-04', repeat: 'every', every: 7, time: '18:00', endTime: '19:00', allDay: false } },
        dates: { id: 'dates', name: 'Classes', values: { type: 'expense', amount: -15, date: '2026-12-03', repeat: 'dates', on: ['2026-12-03', '2026-12-10'] } },
        p1: { id: 'p1', name: 'Paycheck', values: { type: 'income', amount: 2000 } }, a1: { id: 'a1', name: 'Checking', values: { type: 'asset', assetKind: 'cash', amount: 500 } },
        loose: { id: 'loose', name: 'Loose', values: { amount: -5 } }, bare: { id: 'bare', name: 'Bare' } } };
      if (where === 'own') A.meta.planOwn = true; return A; };
    const got = [];
    W.__exp7ViewsPropose = { b16v: (ops, proc, src) => { got.push({ ops, proc, src }); return Promise.resolve({ ok: true }); } };
    const sel = ds => { const o = Object.create(null); ds.forEach(d => o[d] = true); return o; };
    const view = (w, ds, id) => ({ id: id || 'b16v', atlasW: w, open: {}, ren: {}, root: null, calSel: { selected: sel(ds), anchor: null, repeatAllYears: false }, calNav: { level: 'month', day: null, year: null, saved: { scroll: 0, selected: null, anchor: null, month: null } } });
    const SELS = [['2026-12-05'], ['2026-12-05', '2026-12-06', '2026-12-07'], ['2026-12-03', '2026-12-09']];
    const REPS = [{ rep: 'days' }, { rep: 'every', revery: '3' }, { rep: 'every', revery: '0' }, { rep: 'monthdays', rdays: '1, 15' }, { rep: 'monthdays', rdays: '' }, { rep: 'every', revery: '14', runtil: '2027-03-01' }, { rep: 'monthdays', rdays: '10', runtil: '2026-11-01' }];
    const TIMES = [{ allDay: true }, { allDay: false, time: '9', endTime: '17:30' }, { allDay: false, time: '25:99', endTime: '' }, { allDay: false, time: 'x' }];
    const NEWS = [['Lunch', 'expense', '12.5', ''], ['Lunch', 'income', '-40', 'Work'], ['Lunch', 'expense', '', ''], ['Lunch', 'expense', 'x', ''], ['', 'expense', '5', ''], ['z'.repeat(61), 'expense', '5', ''], ['Lunch', 'expense', '5', 'c'.repeat(61)], ['Walk', 'routine', '', '']];
    const ITEMS = ['food', 'm1', 'm2', 'fun', 'rent', 'span', 'pick', 'dates', 'p1', 'a1', 'loose', 'bare'];
    const cases = [];
    for (const ds of SELS) for (const act of ['form:ok', 'form:span']) for (const R of REPS) for (const T of TIMES) {
      for (const [name, newType, amount, category] of NEWS) cases.push([ds, act, Object.assign({ kind: 'caladd', src: 'new', name, newType, amount, category }, R, T)]);
      for (const id of ITEMS) cases.push([ds, act, Object.assign({ kind: 'caladd', src: 'item', itemId: id }, R, T)]); }
    for (const ds of [['2026-12-01'], ['2026-12-04'], ['2026-12-21'], ['2026-12-15'], ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-22']]) cases.push([ds, 'cal:remove', null]);
    const tally = {}, bad = []; const T = k => tally[k] = (tally[k] || 0) + 1;
    for (const where of ['all', 'own']) for (const [ds, a, F] of cases) {
      const w = ex(where), Vo = view(cl(w), ds); Vo.atlasW = w; if (F) Vo.form = cl(F);
      const old = W.__calOld(Vo, a);
      const V = view(w, ds); if (F) V.form = cl(F); got.length = 0; FL.clear();
      if (a === 'cal:remove') W.hostCalAct(V, a); else W.hostFormAct(V, a);
      const recs = FL.records().filter(r => r.code !== 'CIRCUIT_INVALID');
      if (!old || !old.length) { if (got.length === 0) T('nothing'); else bad.push([where, a, F, 'nothing', got.map(g => g.ops)]); continue; }
      const want = norm(on(w, W.syncCalPlanOps(old.map(o => Object.assign({}, o)), V))), have = got.length === 1 ? norm(on(w, got[0].ops)) : null;
      if (have && canon(have) === canon(want) && recs.length === 0) { if (got[0].proc === 'ui:views' && /^cal:(add|remove)$/.test(got[0].src)) T('same'); else bad.push([where, a, F, got[0].proc, got[0].src]); continue; }
      if (!got.length && recs.length) { const why = F && F.src === 'new' ? (F.name.length > 60 ? 'longName' : F.category.length > 60 ? 'longCategory' : null) : F && !w.items[F.itemId].values ? 'noValues' : null;
        if (why && recs.every(r => /budget:Calendar(New|Place)/.test(r.context))) T(why); else bad.push([where, a, F, ds, recs.map(r => r.context + ' ' + r.detail)]); continue; }
      if (have && F && F.itemId && !(w.items[F.itemId].values || {}).type && recs.length === 0) { const u = cl(want); for (const k in u.components) if (/^board_/.test(k)) u.components[k].items = u.components[k].items.filter(r => r !== 'item:' + F.itemId);
        if (canon(have) === canon(u)) { T('untyped'); continue; } }
      bad.push([where, a, JSON.stringify(F), ds, have ? canon(have).slice(0, 700) : got.length, canon(want).slice(0, 700)]); }
    C.ok('B16: every day, span and repeat put on Budget\'s calendar (a new item, an item or a step, with the plan the atlas names or keeps) and every Remove on the selected days from Budget\'s circuit leaves the atlas as the old save did, or is refused or changed for a known reason',
      canon(tally) === canon({ longCategory: 224, longName: 224, noValues: 224, nothing: 2162, same: 3672, untyped: 224 }) && bad.length === 0, canon(tally) + ' ' + JSON.stringify(bad).slice(0, 1500));

    /* the calendar through a views host: each save lands in the atlas */
    { const A = ex('all'), sent = [], evs = []; W.__exp7ViewsPropose = { b16w: (ops, proc, src) => { sent.push(src); J.journalApplyOps(ops, A); return Promise.resolve({ ok: true }); } };
      const bc = J.budgetChange; J.budgetChange = (w, ev, a) => { evs.push(ev); return bc(w, ev, a); };
      const go = (ds, F, a) => { const V = view(A, ds, 'b16w'); V.form = F; FL.clear(); W.hostFormAct(V, a || 'form:ok'); return V; };
      let V = go(['2026-12-05'], { kind: 'caladd', src: 'new', name: ' Lunch ', newType: 'expense', amount: '12.5', category: 'Meals', rep: 'days', allDay: false, time: '12', endTime: '13:30' });
      const lu = A.items.lunch;
      C.ok('B16: a new spending item on a day goes through Budget\'s circuit: an expense, outgoing and consumed, at its time, on its board, the calendar and the plan, and the form closes',
        lu && lu.name === 'Lunch' && lu.values.type === 'expense' && lu.values.amount === -12.5 && lu.values.date === '2026-12-05' && lu.values.repeat === 'once' && lu.values.time === '12:00' && lu.values.endTime === '13:30' && lu.values.category === 'Meals'
        && ['board_expense', 'cal', 'reqs'].every(k => A.components[k].items.includes('item:lunch')) && V.form === null && V.note === 'added Lunch 1 day(s) at 12:00–13:30' && evs.join() === 'CalendarNew' && sent.join() === 'cal:add', JSON.stringify([lu, V.note, evs, sent]));
      V = go(['2026-12-10', '2026-12-11', '2026-12-12'], { kind: 'caladd', src: 'item', itemId: 'p1', rep: 'days', allDay: true }, 'form:span');
      C.ok('B16: an item spanned across the selected days gets the first day and the number of days, joins the calendar and the plan, all day',
        A.items.p1.values.date === '2026-12-10' && A.items.p1.values.days === 3 && A.items.p1.values.repeat === 'once' && A.components.cal.items.includes('item:p1') && A.components.reqs.items.includes('item:p1') && V.note === 'spanned Paycheck 2026-12-10…2026-12-12 all day' && evs[evs.length - 1] === 'CalendarPlace', JSON.stringify([A.items.p1, V.note]));
      V = go(['2026-12-08'], { kind: 'caladd', src: 'item', itemId: 'rent', rep: 'every', revery: '14', allDay: true });
      C.ok('B16: a repeat every 14 days on an item that repeated on days of the month takes the new repeat and drops the days', A.items.rent.values.repeat === 'every' && A.items.rent.values.every === 14 && !('on' in A.items.rent.values) && A.items.rent.values.date === '2026-12-08', JSON.stringify(A.items.rent));
      A.items.food.state = { userPick: 'item:m1' };
      V = go(['2026-12-09'], { kind: 'caladd', src: 'item', itemId: 'food', rep: 'days', allDay: true });
      C.ok('B16: a category whose picked choice has a day puts that choice on the new day, all day, and leaves the category\'s day', A.items.m1.values.date === '2026-12-09' && A.items.m1.values.allDay === true && !('time' in A.items.m1.values) && A.items.food.values.date === '2026-12-01', JSON.stringify([A.items.m1, A.items.food]));
      const n0 = sent.length, b0 = JSON.stringify(A); V = go(['2026-12-05'], { kind: 'caladd', src: 'new', name: 'n'.repeat(61), newType: 'expense', amount: '5', category: '', rep: 'days', allDay: true });
      C.ok('B16: a name over 60 characters is refused: nothing saved, the form stays open saying so, recorded in budget:CalendarNew',
        sent.length === n0 && JSON.stringify(A) === b0 && !!V.form && V.note === 'n'.repeat(61) + ' was not added to the calendar' && FL.records().some(r => /budget:CalendarNew/.test(r.context)), JSON.stringify([V.note, FL.records()]).slice(0, 400));
      evs.length = 0; V = go(['2026-12-17'], { kind: 'caladd', src: 'item', itemId: 'dates', rep: 'days', allDay: true });
      C.ok('B16: an item that repeats on days picked one by one keeps its own ops, without Budget\'s circuit', evs.length === 0 && sent[sent.length - 1] === 'cal:add' && A.components.cal.items.includes('item:dates'), JSON.stringify([evs, sent.slice(-1)]));
      evs.length = 0; V = go(['2026-12-18'], { kind: 'caladd', src: 'new', name: 'Walk', newType: 'routine', amount: '', category: '', rep: 'days', allDay: true });
      C.ok('B16: a new routine keeps its own ops, without Budget\'s circuit', evs.length === 0 && sent[sent.length - 1] === 'cal:add' && !!A.items.walk, JSON.stringify([evs, sent.slice(-1)]));
      evs.length = 0; const Vr = view(A, ['2026-12-10']); Vr.id = 'b16w'; FL.clear(); W.hostCalAct(Vr, 'cal:remove');
      C.ok('B16: Remove on the selected days takes the steps off the calendar and the plan through Budget\'s circuit and keeps them on their boards',
        !A.components.cal.items.includes('item:p1') && !A.components.reqs.items.includes('item:p1') && A.components.board_income.items.includes('item:p1') && evs.join() === 'CalendarRemoved' && sent[sent.length - 1] === 'cal:remove' && /^removed \d+ step\(s\) from calendar\+plan$/.test(Vr.note), JSON.stringify([A.components.cal, Vr.note, evs]));
      J.budgetChange = bc; }
    /* another app's calendar still saves its own ops */
    { const sent = []; W.__exp7ViewsPropose = { b16o: (ops, proc, src) => { sent.push([src, ops]); return Promise.resolve({ ok: true }); } };
      const A = { meta: { calId: 'trip_calendar', boardId: 'trip_calendar_board' }, components: { trip_calendar: { view: { layout: 'calendar' }, items: [] }, trip_calendar_board: { view: { layout: 'board' }, items: ['item:t1'] } }, items: { t1: { id: 't1', name: 'Tent', values: { amount: 5 } } } };
      const V = view(A, ['2026-12-05'], 'b16o'); V.form = { kind: 'caladd', src: 'item', itemId: 't1', rep: 'days', allDay: true }; FL.clear(); W.hostFormAct(V, 'form:ok');
      C.ok('B16: a calendar of an atlas that isn\'t Budget\'s saves its own ops, without Budget\'s circuit', sent.length === 1 && sent[0][0] === 'cal:add' && sent[0][1].some(o => o.path === 'items/t1/values/date' && o.value === '2026-12-05') && FL.records().length === 0, JSON.stringify(sent).slice(0, 400)); }
    const S0 = { Span: 0, Repeat: '', Every: 0, Days: [], Until: '', AllDay: true, Time: '', EndTime: '' };
    const badB = [['a new item of a kind Budget doesn\'t have', 'CalendarNew', Object.assign({ Item: 'tea', Name: 'Tea', Type: 'asset', Category: '', HasAmount: false, Amount: 0, When: '2026-12-05' }, S0)],
      ['a new item over an item that is there', 'CalendarNew', Object.assign({ Item: 'food', Name: 'Food', Type: 'expense', Category: '', HasAmount: false, Amount: 0, When: '2026-12-05' }, S0)],
      ['a day that isn\'t YYYY-MM-DD', 'CalendarPlace', Object.assign({ Item: 'm2', Target: 'm2', When: 'Dec 5' }, S0)],
      ['a span of one day', 'CalendarPlace', Object.assign({ Item: 'm2', Target: 'm2', When: '2026-12-05' }, S0, { Span: 1 })],
      ['a span that also repeats', 'CalendarPlace', Object.assign({ Item: 'm2', Target: 'm2', When: '2026-12-05' }, S0, { Span: 3, Repeat: 'every', Every: 7 })],
      ['a repeat Budget doesn\'t have', 'CalendarPlace', Object.assign({ Item: 'm2', Target: 'm2', When: '2026-12-05' }, S0, { Repeat: 'weekly' })],
      ['an end day on an item that happens once', 'CalendarPlace', Object.assign({ Item: 'm2', Target: 'm2', When: '2026-12-05' }, S0, { Until: '2027-01-01' })],
      ['a time that isn\'t HH:MM', 'CalendarPlace', Object.assign({ Item: 'm2', Target: 'm2', When: '2026-12-05' }, S0, { AllDay: false, Time: '9' })],
      ['a step that isn\'t one of the category\'s choices', 'CalendarPlace', Object.assign({ Item: 'food', Target: 'rent', When: '2026-12-05' }, S0)],
      ['an item that repeats on days picked one by one', 'CalendarPlace', Object.assign({ Item: 'dates', Target: 'dates', When: '2026-12-05' }, S0)],
      ['taking off the calendar an item that isn\'t on it', 'CalendarRemoved', { Items: ['m2'] }],
      ['taking nothing off the calendar', 'CalendarRemoved', { Items: [] }]];
    badB.forEach(([why, ev, a]) => { FL.clear(); const r = J.budgetChange(ex('all'), ev, a), rr = FL.records();
      C.ok('B16: Budget\'s circuit refuses ' + why + ': the change fails alone, recorded in budget:' + ev + ', nothing saved',
        r === FL.FAIL && rr.length >= 1 && rr.every(x => new RegExp('(^|:)budget:' + ev + '(:|$)').test(x.context)), JSON.stringify(r) + JSON.stringify(rr)); });
    delete W.__exp7ViewsPropose;
  }

  /* bound: a large atlas is still quick */
  const big = { items: {} }; for (let i = 0; i < 20000; i++) big.items['i' + i] = { amount: i, notes: [] };
  const c7 = L.load('big', 'Total()<reads><decides>:int = Sum(for (X : Keys(Atlas.items)) { Atlas.items[X].amount })\nPayOne(I:string)<transacts><decides>:void = { set Atlas.items[I].amount -= 2 }\nPay.Subscribe(PayOne)\nit := struct{amount:int, notes:[]string}\natlas := struct{items:[string]it}\n', []);
  let t0 = performance.now(); const tot = attempt(W, 'test:big', () => L.score(c7, 'Total', {}, big)).value, t1 = performance.now();
  n = L.fire(c7, 'Pay', { I: 'i5' }, big, L.apply(big)); const t2 = performance.now();
  C.ok('a 20,000-item atlas: a score over all of it and a handler on one item', tot === 199990000 && big.items.i5.amount === 3 && n.done === 1, tot);
  C.info('20,000-item atlas', 'score ' + Math.round(t1 - t0) + ' ms, fire ' + Math.round(t2 - t1) + ' ms (each includes passing the atlas in as JSON)');

  /* the module fails alone: a page with no circuit-wasm still loads; Exp7Lang fails each call */
  const Wn = await load({ patch: s => s.replace(/<script type="text\/plain" id="circuit-wasm"[^>]*>[\s\S]*?<\/script>\n/, '') }), Ln = Wn.Exp7Lang;
  C.ok('with no circuit-wasm, the rest of the page loads and Exp7Lang reports failed', (await Ln.ready) === false && Ln.status() === 'failed' && !!Wn.Exp7Fail && !!Wn.JRViews && Wn.Exp7Fail.records().some(r => r.code === 'CIRCUIT_FAILED'));
  const vn = attempt(Wn, 'test:none', () => Ln.load('x', 'S()<computes>:int = 1\n', [], [], []));
  C.ok('and each call fails alone, recorded in its context', vn.failed && vn.records[0].code === 'CIRCUIT_FAILED' && /failed/.test(vn.records[0].detail));

  /* a trap at the WebAssembly boundary fails that one call; a fresh instance serves the next */
  const Wt = await load({ patch: s => s.replace('var n = x.circuit_run();', 'var n = root.__trap ? x.circuit_trap() : x.circuit_run();') }), Lt = Wt.Exp7Lang;
  await Lt.ready; Wt.__trap = true;
  const vt = attempt(Wt, 'test:trap', () => Lt.check('S()<computes>:int = 1\n', [], [], []));
  C.ok('a trap fails its call, recorded, and nothing throws', vt.failed && /trapped/.test(vt.records[0].detail) && Lt.status() === 'loading');
  Wt.__trap = false; await new Promise(r => setTimeout(r, 50));
  C.ok('the next call is served by a fresh instance', Lt.status() === 'ready' && attempt(Wt, 'test:trap', () => Lt.check('S()<computes>:int = 1\n', [], [], [])).value.decls.length === 1);

  /* a request over the bound fails alone */
  const huge = 'x'.repeat(65 << 20), vh = attempt(W, 'test:huge', () => L.score(c, 'none', { s: huge }, {}));
  C.ok('a request over 64 MiB fails alone', vh.failed && /64 MiB/.test(vh.records[0].detail));
  return C;
}
