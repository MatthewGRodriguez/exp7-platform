/* Layer 1, static (docs/design-system.md 9.1): Node, no GPU. Components registered with bounds, slots, states and fixtures;
 * token sets complete and above the floors; no literal colours or sizes, no || defaults, no throw or try/catch in design
 * code; every failable result checked; every failure context has fail logic; failure contexts roll back; the measure
 * estimates and the journal's substitute font are gone; remaining fallbacks listed. */
import { Checks, attempt } from './lib/check.mjs';
import { fixtureAtlas } from './fixtures/budget.mjs';

const DESIGN = ['design-fail', 'design-tokens', 'design-bounds', 'design-art', 'design-components', 'design-app'];
const COMPONENTS = ['Page', 'Heading', 'DateHeading', 'DatePicker', 'MiniMonth', 'Legend', 'Note', 'Row', 'LinkRow',
  /* phase 2: the forms and the other screens */
  'BackBar', 'Title', 'Section', 'Divider', 'Field', 'Choice', 'Every', 'Toggle', 'Pair', 'PrimaryBand', 'TimePicker', 'FieldDatePicker', 'HourRow',
  'AmountRow', 'MonthHeading', 'BeforeAfter'];
/* code without comments, strings and regex bodies, for the lint checks */
export function codeOnly(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; out += ' '; continue; }
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); i = e < 0 ? n : e; continue; }
    if (c === "'" || c === '"' || c === '`') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } out += c + c; i = j + 1; continue; }
    if (c === '/' && /[=(,:!&|?{};]\s*$/.test(out.slice(-3))) { let j = i + 1, cls = false; while (j < n && (src[j] !== '/' || cls)) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; } out += '/r/'; i = j + 1; continue; }
    out += c; i++;
  }
  return out;
}
/* drop fixtures: [...] (test data, not sizes) */
function stripFixtures(code) { let out = code, i;
  while ((i = out.search(/fixtures\s*:\s*\[/)) >= 0) { let j = out.indexOf('[', i), d = 0; for (; j < out.length; j++) { if (out[j] === '[') d++; else if (out[j] === ']' && --d === 0) break; } out = out.slice(0, i) + out.slice(j + 1); }
  return out; }
/* every F.context( call and how many top-level arguments it has: fail logic is the third */
function contextArgs(code) { let calls = 0, withLogic = 0; const re = /\b(F|FL|Fail|Exp7Fail)\.context\(/g; let m;
  while ((m = re.exec(code))) { calls++; let d = 0, commas = 0; for (let j = m.index + m[0].length - 1; j < code.length; j++) { const c = code[j];
      if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { d--; if (d === 0) break; } else if (c === ',' && d === 1) commas++; }
    if (commas >= 2) withLogic++; }
  return { calls, withLogic }; }
export async function layer1(W) {
  const C = Checks(1), F = W.Exp7Fail, T = W.Exp7Tokens, D = W.Exp7Components, B = W.Exp7Bounds;
  const src = {}; W.__blocks.forEach(b => { if (DESIGN.includes(b.key)) src[b.key] = b.code; });
  DESIGN.forEach(k => C.ok('design script present: ' + k, !!src[k]));
  const homeSrc = W.Exp7Journal.homeLayout ? W.Exp7Journal.homeLayout.toString() : '';
  C.ok('Budget Home is laid out by homeLayout', !!homeSrc);
  const screenSrc = W.Exp7Journal.screenLayout ? W.Exp7Journal.screenLayout.toString() : '';
  C.ok('Budget\'s other screens are laid out by screenLayout', !!screenSrc && typeof W.Exp7Journal.screenModel === 'function');
  const jv = W.__blocks.find(b => b.key === 'journal-views').code;
  const renderSrc = (/Home\.prototype\.render=function\(\)\{[\s\S]*?\n  \};/.exec(jv) || [''])[0];

  /* components */
  C.ok('components registered', COMPONENTS.every(n => D.get(n)), 'missing: ' + COMPONENTS.filter(n => !D.get(n)).join(', '));
  D.names().forEach(n => { const d = D.get(n);
    C.ok(n + ' declares bounds, slots (each with its variants), states and fixtures', typeof d.bounds === 'function' && d.slots && typeof d.slots === 'object' && !Array.isArray(d.slots)
      && Object.values(d.slots).every(v => Array.isArray(v) && v.length > 0) && d.states.length > 0 && d.fixtures.length > 0); });
  F.clear(); D.register({ name: 'Broken', bounds: () => null, slots: { x: ['plain'] }, states: ['idle'] });
  C.ok('a component without fixtures is refused', !D.get('Broken') && F.records().some(r => r.code === 'COMPONENT_INVALID'));

  /* tokens */
  for (const name of ['BUDGET_JOURNAL', 'EXP7_LIGHT']) { const r = attempt(W, 'tokens', () => T.check(name, T[name])); C.ok(name + ' tokens are complete and above the floors', !r.failed, JSON.stringify(r.records)); }
  const broken = [
    ['a missing key', o => { delete o.inset; }, 'TOKEN_MISSING'], ['an unknown key', o => { o.shadow = 2; }, 'TOKEN_UNKNOWN'],
    ['body under 17', o => { o.body = 16; }, 'TOKEN_FLOOR'], ['a target under 44', o => { o.target = 40; }, 'TOKEN_FLOOR'],
    ['a colour that is not #rrggbb', o => { o.ink = 'black'; }, 'TOKEN_TYPE'], ['a line height missing a role', o => { o.lineHeight = { title: 28, body: 21, secondary: 19 }; }, 'TOKEN_TYPE']];
  for (const [what, edit, code] of broken) { const o = Object.assign({}, T.BUDGET_JOURNAL); edit(o); const r = attempt(W, 'tokens', () => T.check('broken', o));
    C.ok('a token set with ' + what + ' fails with ' + code, r.failed && r.records[0] && r.records[0].code === code, JSON.stringify(r.records)); }
  const budget = attempt(W, 'tokens', () => T.check('budget', T.BUDGET_JOURNAL)).value;

  /* Budget opened (once, in its own context) before anything of Budget's is laid out: its art pack loaded, passed the validator
     and covers every component (phase 5: the pack is a part of the app, layer app checks the rest) */
  { const r = attempt(W, 'art', () => W.Exp7Journal.budgetApp()); C.ok('Budget\'s art pack loads, passes the validator and covers every component', !r.failed && !!W.Exp7Art.pack('budget') && r.value.pack === W.Exp7Art.pack('budget'), JSON.stringify(r.records)); }
  /* every component Budget draws lays out its fixtures with no failure at phone widths (the platform chrome's components draw
     the platform's pack: layer4-chrome lays out theirs) */
  const core = W.JRViews.__core(), fonts = W.Exp7Journal.fonts(), fontIds = {}; fontIds[budget.font] = fonts[0]; fontIds[budget.fontStrong] = fonts[1];
  for (const n of W.Exp7Art.components('budget')) for (const [fi, fx] of D.get(n).fixtures.entries()) for (const w of [320, 390]) {
    const r = attempt(W, 'fixture', () => { const S = B.session({ core, tokens: budget, fonts: fontIds, app: 'budget', screen: 'fixture' }); return D.measure(n, S, fx, { maxW: w }); });
    C.ok(n + ' fixture ' + (fi + 1) + ' lays out at ' + w, !r.failed && r.records.length === 0, JSON.stringify(r.records)); }

  /* 1.8.176: every component lists the props it takes; a screens part with any other fails where it draws (takes); align sets
     where Note, Heading and Title text sits across its box, start when none, and any other value fails the part */
  C.ok('every component lists the props it takes (names, never c or key)', D.names().every(n => Array.isArray(D.get(n).props) && D.get(n).props.every(k => typeof k === 'string' && k !== 'c' && k !== 'key')));
  F.clear(); D.register({ name: 'NoProps', bounds: () => null, slots: { x: ['plain'] }, states: ['idle'], fixtures: [{ key: 'x' }], draw: () => 0 });
  C.ok('a component that does not list its props is refused', !D.get('NoProps') && F.records().some(r => r.code === 'COMPONENT_INVALID' && /missing props/.test(r.detail)));
  const tk = part => attempt(W, 'test.takes', () => D.takes(part.c, part, { app: 'budget', screen: 'test' }));
  const tOk = tk({ c: 'Note', key: 'n', text: 'x', role: 'body', ink: 'muted', drop: 'noteDrop', align: 'end' }), tBad = tk({ c: 'Note', key: 'n', text: 'x', colour: 'red' }), tNo = tk({ c: 'Nope', key: 'n' });
  C.ok('takes: c, key and the props a component lists pass; any other prop fails (COMPONENT_INVALID, which prop); so does a component that is not one',
    !tOk.failed && tOk.value === true && tBad.failed && tBad.records.length === 1 && tBad.records[0].code === 'COMPONENT_INVALID' && tBad.records[0].detail === 'takes no prop colour' && tBad.records[0].component === 'Note'
    && tNo.failed && tNo.records[0].code === 'COMPONENT_INVALID', JSON.stringify([tOk.records, tBad.records, tNo.records]));
  const BS = attempt(W, 'test.screens', () => W.Exp7Screens.read('budget', JSON.parse(W.document.getElementById('screens-budget').textContent))).value;
  C.ok('Budget\'s own screens file has only props its components take', W.Exp7Screens.propsWhy(BS) === '', W.Exp7Screens.propsWhy(BS));
  const sf = (pieces, screens) => ({ pieces, screens });
  C.ok('propsWhy finds a prop a component does not take in a piece, an each, an if and a view, and says where',
    W.Exp7Screens.propsWhy(sf({ p: { args: [], parts: [{ c: 'Heading', key: 'h', text: 'x', size: 3 }] } }, {})) === 'piece p: a Heading takes no prop size'
    && W.Exp7Screens.propsWhy(sf({}, { s: { parts: [{ each: 'xs', as: 'x', parts: [{ if: 'x', then: [{ c: 'Title', key: 't', text: 'x', wide: true }] }] }] } })) === 'screen s: a Title takes no prop wide'
    && W.Exp7Screens.propsWhy(sf({}, { h: { views: [{ name: 'v', key: 'v', parts: [{ c: 'Nope', key: 'n' }] }], place: [], height: 1, paper: 'v' } })) === 'screen h, view v: a Nope, which is not a component'
    && W.Exp7Screens.propsWhy(sf({}, { s: { parts: [{ c: 'Note', key: 'n', text: 'x', align: 'center' }] } })) === '');
  const drawText = (name, props, w) => attempt(W, 'test.align', () => { const S = B.session({ core, tokens: budget, fonts: fontIds, app: 'budget', screen: 'fixture' }), V = new B.View(S, 'test', w);
    const h = D.place(name, S, V, props, 0, 0, w); return h === F.FAIL ? h : V.texts.filter(t => !/:right$/.test(t.node)); });
  const LONG = 'A note long enough to wrap onto a second line in a phone column, and maybe a third';
  for (const [name, base] of [['Note', { key: 'n', text: LONG, role: 'body', ink: 'muted', drop: 'noteDrop' }], ['Heading', { key: 'h', text: 'Today' }], ['Title', { key: 't', text: 'Lunch out', right: '1,234.00', room: 'titleRightRoom' }]]) {
    const at = a => drawText(name, a === null ? base : Object.assign({ align: a }, base), 390), none = at(null), st = at('start'), ce = at('center'), en = at('end');
    const ok = r => !r.failed && r.records.length === 0 && r.value.length > 0;
    const close = (a, b) => Math.abs(a - b) < 0.6;
    C.ok(name + ': no align draws as align start, as before (1.8.176)', ok(none) && ok(st) && JSON.stringify(none.value) === JSON.stringify(st.value), JSON.stringify([none.records, st.records]));
    C.ok(name + ': align start, center and end put each line at the start, the centre and the end of the same box, with the same lines', ok(ce) && ok(en)
      && st.value.every((t, i) => { const b = t.box, c = ce.value[i], e = en.value[i];
        return JSON.stringify(b) === JSON.stringify(c.box) && JSON.stringify(b) === JSON.stringify(e.box) && t.text === c.text && t.text === e.text && t.y === c.y && t.y === e.y
          && close(t.x, b[0]) && close(c.x + c.width / 2, b[0] + b[2] / 2) && close(e.x + e.width, b[0] + b[2]); })
      && ce.value.length === st.value.length && en.value.length === st.value.length, JSON.stringify([st.value, ce.value, en.value].map(v => v && v.map(t => [t.x, t.width, t.box]))));
    const bad = at('middle');
    C.ok(name + ': align that is not start, center or end fails the part (COMPONENT_INVALID) and draws nothing', bad.failed && bad.records.length === 1 && bad.records[0].code === 'COMPONENT_INVALID' && bad.records[0].component === name && /^align is start, center or end, not "middle"$/.test(bad.records[0].detail), JSON.stringify(bad.records)); }
  { const n2 = drawText('Note', { key: 'n', text: LONG, role: 'body', ink: 'muted', drop: 'noteDrop', align: 'center' }, 390);
    C.ok('a centred Note wraps to more than one line, each centred on its own', !n2.failed && n2.value.length > 1 && new Set(n2.value.map(t => Math.round(t.x))).size > 1, JSON.stringify(n2.value && n2.value.map(t => [t.x, t.width]))); }

  /* lint: design code, and Home's layout and render */
  const region = (/\/\* -{10} Budget Home on design components[\s\S]*?(?=\n  function Home\(opts\))/.exec(jv) || [''])[0];
  C.ok('the Home layout section is found in journal-views', region.length > 0);
  const lintable = Object.assign({}, src, { homeLayout: region });
  for (const [k, s] of Object.entries(lintable)) { const code = codeOnly(s);
    C.ok(k + ': no throw, try or catch', !/\b(throw|try|catch)\b/.test(code), (code.match(/.{0,40}\b(throw|try|catch)\b.{0,40}/) || [''])[0]);
    const defaults = code.match(/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok(k + ': no || defaults', !defaults, defaults && defaults.join(' ')); }
  for (const k of ['design-components', 'homeLayout', 'design-bounds', 'design-art', 'design-app']) { const raw = lintable[k], code = codeOnly(raw);
    C.ok(k + ': no literal colours', !/#[0-9a-fA-F]{6}\b/.test(raw.replace(/\/\*[\s\S]*?\*\//g, ''))); }
  for (const k of ['design-components', 'homeLayout', 'screenLayout']) { const code = stripFixtures(codeOnly(k === 'homeLayout' ? homeSrc : k === 'screenLayout' ? screenSrc : lintable[k]))
      .replace(/var A = root\.Exp7Art, WEEK = 7, HALF = 2, NO_ROOM = 0, DAY_HOURS = 24, LEVELS = \{ L: 1, M: 1, C: 1 \};/, '').replace(/var DAY_HOURS=24, HOUR_MINUTES=60;/, '')
      .replace(/\[\d+\]/g, '[i]').replace(/\.slice\(\d+(,\s*\d+)?\)/g, '.slice(i)');
    const nums = (code.match(/(?<![\w$.])\d+(\.\d+)?(e-?\d+)?(?![\w$])/g) || []).filter(v => !['0', '1', '2', '1e-6'].includes(v));
    C.ok(k + ': no literal sizes (0, 1 and 2 aside)', nums.length === 0, nums.join(' ')); }
  /* every failable result is checked: a name bound to a failable call is compared with FAIL before it is used again */
  const SHARED = 'place|tokens|colours|field|art|glyph|chevron|rule|hit|control|A\\.draw|D\\.place|D\\.tokens|D\\.field|S\\.token|S\\.color|S\\.font|S\\.line|S\\.para|S\\.centred|S\\.fit|this\\.fit|this\\.font|this\\.token|this\\.color|homeLayout|TK\\.check|T\\.check|entryRow|choiceRow|bounds';
  const FAILABLE = { 'design-components': new RegExp('\\b(' + SHARED + ')\\('), 'design-bounds': new RegExp('\\b(' + SHARED + '|axis)\\('), homeLayout: new RegExp('\\b(' + SHARED + '|at)\\(') };
  for (const k of ['design-components', 'design-bounds', 'homeLayout']) { const code = codeOnly(lintable[k]), bad = [];
    const re = /\b(?:var\s+)?([A-Za-z_$][\w$]*)\s*(?<![=!<>])=(?!=)\s*([^;,]*?)[;,]/g; let m;
    while ((m = re.exec(code))) { if (!FAILABLE[k].test(m[2]) || /^\s*(function|\[|\{)/.test(m[2])) continue; const after = code.slice(m.index + m[0].length, m.index + m[0].length + 700);
      if (!new RegExp('\\b' + m[1].replace('$', '\\$') + '\\s*===\\s*(F\\.)?(FL\\.)?FAIL').test(after) && !/^\s*return\b/.test(after) && !new RegExp('return\\s+' + m[1] + '\\b').test(after.slice(0, 60))) bad.push(m[1] + ' = ' + m[2].slice(0, 50)); }
    C.ok(k + ': every failable result is checked', bad.length === 0, bad.join(' | ')); }
  /* every failure context declares its fail logic */
  for (const [k, s] of Object.entries(Object.assign({}, lintable, { 'Home.render': renderSrc }))) { const code = codeOnly(s);
    const { calls, withLogic } = contextArgs(code);
    if (calls) C.ok(k + ': every failure context has fail logic', calls === withLogic, calls + ' contexts, ' + withLogic + ' with fail logic'); }
  C.ok('Home.render lays Home out in a failure context', /context\('budget\.home\.layout'/.test(renderSrc));
  /* phase 2: every other screen too, every action rolls back, and the fixed-coordinate painter is gone */
  C.ok('Home.render lays the other screens out in a failure context', /context\('budget\.screen\.layout'/.test(renderSrc));
  const actSrc = (/Home\.prototype\.act=function[\s\S]*?\n  Home\.prototype\.transact=/.exec(jv) || [''])[0];
  C.ok('every action is a failure context that rolls back (Home.act runs in transact)', /this\.transact\(/.test(actSrc) && /Home\.prototype\.transact=/.test(jv) && /self\.restore\(snap\)/.test(jv));
  ['paintScreen', 'flowShift', 'liveFormScreen', 'routeModel', 'formPickerHeight', 'fillStr'].forEach(n =>
    C.ok('phase 2 deleted ' + n, !new RegExp('\\b' + n + '\\b').test(codeOnly(jv)), (codeOnly(jv).match(new RegExp('.{0,40}\\b' + n + '\\b.{0,40}')) || [''])[0]));

  /* phase 5 (1.8.89): the field being typed in is drawn on the canvas from Budget's tokens and art, not a page input */
  { const code = codeOnly(jv);
    C.ok('journal-views makes no page input for typing', !/createElement\(\s*['"](input|textarea)['"]\s*\)/.test(code));
    C.ok('journal-views sets no type, border or colour in page styles', !/font:\s*\d+px|border:\s*[\d.]+px\s+solid|#[0-9A-Fa-f]{6};/.test(code));
    ['overlayCorrection', 'overlayRect', 'placeFieldEl', 'fieldCanvasRect', '__budgetFieldOverlay'].forEach(n =>
      C.ok('phase 5 deleted ' + n, !new RegExp('\\b' + n + '\\b').test(code)));
    C.ok('the open field is a JRender TextField on the LiveField screenLayout lays out', /this\.r\.textField\(/.test(jv) && /D\.place\('LiveField'/.test(jv) && /D\.liveStyle\(S\)/.test(jv)); }

  /* phase 5 (1.8.90): every art state drawn live, from the art: the states input puts a node in, Home drawing each node's look
     for the state it is in (no hover-only swap of its own), and no state drawn by recolouring in code */
  { const code = codeOnly(jv), A = W.Exp7Art;
    C.ok('the states input draws live are hover, pressed and focus', JSON.stringify(A.live) === JSON.stringify(['hover', 'pressed', 'focus']) && typeof A.look === 'function' && typeof A.looks === 'function');
    C.ok('Home draws a node from its looks in the state it is in', /Home\.prototype\.pointer=/.test(jv) && /Home\.prototype\.drawState=/.test(jv) && /n\.looks\[st\]/.test(code));
    C.ok('Home no longer swaps hover items in on its own', !/hovItems/.test(code));
    C.ok('Home recolours nothing on press (no wash or pressed colour in code)', !/WASH|pressedFill|RING\.pressed/.test(code)); }

  /* phase 5 (1.8.91): pressed in the Calendar, Board and Plan views: JRViews draws every design node in the state it is in
     from its looks (hover, pressed), the runtime's state layer only moves a design node (scale, lift), and nothing keeps
     hover-only items or a press colour of its own */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '', jr = blk('jrviews'), all = W.__blocks.filter(b => !b.type).map(b => codeOnly(b.code)).join('\n');
    const dv = blk('design-views'), V = W.JRViews.View.prototype;
    C.ok('no script keeps hover-only items (hovItems) any more', !/hovItems/.test(all));
    C.ok('Exp7Art has no hover() of its own any more (looks() covers every state)', typeof W.Exp7Art.hover === 'undefined' && typeof W.Exp7Art.looks === 'function');
    C.ok('JRViews.View draws pressed from a node\'s looks (setDown, artState, itemsOf)', typeof V.setDown === 'function' && typeof V.artState === 'function' && typeof V.itemsOf === 'function' && /n\.looks\[st\]/.test(codeOnly(jr)));
    { const design = ['design-art', 'design-components', 'design-chrome', 'design-views', 'exp7-vm', 'jrviews'].map(k => codeOnly(blk(k))).join('\n');
      C.ok('the design scripts and JRViews keep no press colour or ring of their own (n.press, uxBorderAt, baseBorder)', !/\bn\.press\b|\.uxBorderAt\b|\.baseBorder\b/.test(design)); }
    C.ok('every view component declares hover and pressed', /var STATES = \['idle', 'hover', 'pressed'\];/.test(dv)); }

  /* phase 5 (1.8.92): Budget's own code stops swallowing errors. budget-flows has no try, catch or throw left, and the places
     in journal-views that hid a fault (the model's options, the texture limit, the screen density, preparing and saving a
     switch, the plan-step scroll) let it fail; the try sites left in journal-views guard the shape of saved records and go
     once that is decided */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '', bf = codeOnly(blk('budget-flows')), jc = jv; /* journal-views as written: codeOnly loses part of it */
    const fn = (re) => (re.exec(jc) || [''])[0];
    C.ok('budget-flows: no try, catch or throw', !/\btry\s*\{|\bcatch\s*\(|\bthrow\b/.test(bf), (bf.match(/.{0,40}\b(try|catch|throw)\b.{0,40}/) || [''])[0]);
    C.ok('budget-flows keeps the plan before a recording as a copy, not text parsed back', !/JSON\.parse\(V\.cmp\.before\)/.test(bf) && /before: clone\(w\)/.test(bf));
    const tries = { 'the model keeps no try around buildModel': fn(/function model\(V,S,kind\) \{[\s\S]*?\n  \}/),
      'maxTexPx reads the device limit, with no try or guessed limit': fn(/function maxTexPx\(gc\)\{[^\n]*\}/),
      'cssDpr has no try': fn(/function cssDpr\([\s\S]*?\n  \}/) };
    Object.keys(tries).forEach(n => C.ok(n, !!tries[n] && !/\btry\s*\{/.test(tries[n]) && !/8192/.test(tries[n])));
    C.ok('preparing a switch is not turned into a note on a fault', !/could not be prepared/.test(jv) && !/res=null;\s*try\{\s*res=BF\.acceptChoice/.test(jc));
    C.ok('saving a switch does not swallow a failed save', !/catch\(e\)\{\s*ent=null;\s*\}/.test(jc) && /throw err;/.test(jc));
    C.ok('the plan-step scroll is not wrapped in a try', !/try\{\s*if\(this\.host\.scrollTo\)/.test(jc));
    C.ok('journal-views has no try left (1.8.99 took out the last 8)', !/\btry\s*\{/.test(jc), (jc.match(/\btry\s*\{/g) || []).length + ' left'); }

  /* phase 5 (1.8.93): budget-rules leaves out what a record is missing (Matthew, 2026-11-16: a missing field stays missing,
     the part that needs it is left out, with no error). No || defaults or try in budget-rules, and the rules behave so */
  { const code = codeOnly((W.__blocks.find(b => b.key === 'budget-rules') || {}).code || ''), R = W.BudgetRules;
    C.ok('budget-rules is found', code.length > 0 && !!R);
    C.ok('budget-rules: no throw, try or catch', !/\b(throw|try|catch)\b/.test(code));
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('budget-rules: no || defaults', !d, d && d.join(' '));
    C.ok('budget-rules: no made-up names or "not scheduled" label', !/'Deduction '|not scheduled|'\?'/.test((W.__blocks.find(b => b.key === 'budget-rules') || {}).code));
    const T = R.takeHome({ gross: 1000, deductions: [{ name: 'Tax', kind: 'percent', value: 10 }, { kind: 'fixed', value: 50 }, { name: 'Dues', value: 20 }, { name: 'Gym', kind: 'fixed' }, null] });
    C.ok('a deduction missing its name, kind or amount is left out, with no error', T.ok && T.lines.length === 1 && T.lines[0].name === 'Tax' && T.net === 900, JSON.stringify(T));
    const T2 = R.takeHome({ gross: 1000, deductions: [{ name: 'Tax', kind: 'percent', value: 'abc' }] });
    C.ok('a deduction amount that is there but wrong is still reported', !T2.ok && T2.errors.length === 1, JSON.stringify(T2.errors));
    C.ok('pay with no deductions list has no lines', R.takeHome({ gross: 500 }).lines.length === 0 && R.takeHome({ gross: 500 }).net === 500);
    C.ok('pay missing its gross is not given a gross of 0', !R.takeHome({ deductions: [] }).ok && !(R.takeHome({ deductions: [] }).gross === 0));
    C.ok('a schedule missing its date or repeat has no label', R.repeatLabel({ repeat: 'once' }) === null && R.repeatLabel({ date: '2026-11-16' }) === null && R.repeatLabel(undefined) === null);
    C.ok('a schedule missing what its repeat needs has no label', R.repeatLabel({ date: '2026-11-16', repeat: 'every' }) === null && R.repeatLabel({ date: '2026-11-16', repeat: 'monthdays' }) === null && R.repeatLabel({ date: '2026-11-16', repeat: 'dates' }) === null && R.repeatLabel({ date: '2026-11-16', repeat: 'fortnightly' }) === null);
    C.ok('a complete schedule still reads as before', R.repeatLabel({ date: '2026-11-16', repeat: 'once' }) === 'once on 2026-11-16' && R.repeatLabel({ date: '2026-11-16', repeat: 'every', every: 14 }) === 'every 14 days from 2026-11-16' && R.repeatLabel({ date: '2026-11-16', repeat: 'monthdays', on: '1, 15' }) === 'on the 1st, 15th each month from 2026-11-16');
    C.ok('a missing number is not rounded to 0', Number.isNaN(R.r2(undefined)) && R.r2('12.345') === 12.35);
    C.ok('a missing date or month is not a date', R.pdate(undefined) === null && R.lastDay(undefined) === null && R.lastDay('2026-02') === '2026-02-28');
    C.ok('a debt missing its balance has no balance owed (not 0)', Number.isNaN(R.debtBalanceOn({}, '2026-11-16')));
    { const bfRaw = (W.__blocks.find(b => b.key === 'budget-flows') || {}).code || '', ra = (/function refreshAll\(\) \{[\s\S]*?\n/.exec(bfRaw) || [''])[0] + ((/function refreshAll\(\) \{[^\n]*\n([^\n]*)/.exec(bfRaw) || ['', ''])[1]);
      C.ok('each redraw after a save is its own fail point (one failing leaves the rest to redraw)', (ra.match(/Promise\.resolve\(\)\.then\(/g) || []).length === 2, ra.slice(0, 200));
      C.ok('the journal\'s model passes its options in, leaving the view\'s own options as they were', /return buildModel\(V,S,O\);/.test(jv) && !/V\.opts=O;/.test(jv)); }
    C.ok('an item with no values is neither cash nor owned', R.isCashAsset({}) === false && R.isOwnedAsset(null) === false && R.isCashAsset({ values: { assetKind: 'cash' } }) === true); }

  /* phase 5 (1.8.94): strict fail and carry on (Matthew, 2026-11-16): every part of an app fails alone, art and atlas included */
  { const raw = k => (W.__blocks.find(b => b.key === k) || {}).code || '', da = raw('design-app'), art = raw('design-art'), jvr = raw('journal-views');
    C.ok('design-app: each part is checked alone in its own context (tokens, pack, atlas, routes, aliases, components, layouts)', ["alone(id, 'tokens.' + g", "alone(id, 'pack'", "alone(id, 'atlas'", "alone(id, 'route.' + i", "alone(id, 'alias.' + k", "alone(id, 'component.' + i", "alone(id, 'layout.' + k"].every(x => da.includes(x)));
    C.ok('design-app: a token set is read through Exp7Apps.tokens, which fails with TOKEN_MISSING', /function tokens\(app, group\)/.test(da) && /'TOKEN_MISSING'/.test(da) && !!W.Exp7Apps.tokens);
    C.ok('journal-views reads its token sets through Exp7Apps.tokens (the paint after a layout aside)', (jvr.match(/\.tokens\.(screens|views)\b/g) || []).length === 1 && (jvr.match(/Exp7Apps\.tokens\(app,'(screens|views)'\)/g) || []).length === 5);
    C.ok('design-art: load checks each piece alone', /F\.context\('art\.load:' \+ json\.pack \+ ':' \+ i,/.test(art));
    C.ok('design-art: assign records each gap alone and assigns the pack', /F\.context\('art\.assign:' \+ app \+ ':' \+ name \+ '\/' \+ k\[0\]/.test(art) && /var drawn = complete\(app, pack\.pieces, components\);/.test(art));
    C.ok('design-art: draw is its own failure context and draws nothing when it fails', /F\.context\('art\.draw:' \+ S\.app \+ ':' \+ component \+ '\/' \+ slot,/.test(art) && /return rest === FAIL \? none : rest;/.test(art));
    C.ok('Budget\'s atlas check records each part alone and carries on', /function part\(name,check\)\{ F\.context\('budget\.atlas:'\+name,check,/.test(jvr) && !/if\(!w\|\|typeof w!=='object'\|\|!w\.meta\|\|w\.meta\.budget!==1\) return no/.test(jvr));
    C.ok('Budget\'s atlas load fills in nothing: no healing, no selection move, no Budget mark (Matthew: "Yes, stop both")', !/\bbudgetHeal\b|\bbudgetMigrateSelection\b/.test(jvr) && !/w\.meta\.budget=1/.test(jvr)); }

  /* phase 5 (1.8.95): budget-flows invents no values (Matthew, 2026-11-16: a missing field stays missing and the part that
     needs it is left out). A form's starting values are set where the form opens, not filled in where a field is read */
  { const raw = k => (W.__blocks.find(b => b.key === k) || {}).code || '', code = raw('budget-flows').replace(/\/\*[\s\S]*?\*\//g, ' '), BF = W.BudgetFlows;
    const d = code.match(/\|\|\s*('[^']+'|"[^"]+"|-?[1-9][\d.]*|true|undefined)(?![\w$.])/g);
    C.ok('budget-flows: no || default puts in a made-up name, id, repeat, category, outcome, label or number', !d, d && d.join(' '));
    C.ok('budget-flows: no calendar or plan id is made up (budget, reqs)', !/'budget'|'reqs'/.test(code));
    C.ok('budget-flows: a charge that is not a number is left out of a month\'s sum, not counted as 0', !/\+ch\[d\] \|\| 0/.test(code));
    C.ok('a repeat that is not picked gives no repeat values', JSON.stringify(BF.repeatValues({}, '2026-11-21')) === '{"ok":true,"patch":null}' && BF.repeatValues({ rep: 'days' }, '2026-11-21').patch === null);
    C.ok('a picked repeat still gives its values', (r => r.ok && r.patch.repeat === 'every' && r.patch.every === 7 && r.patch.date === '2026-11-21')(BF.repeatValues({ rep: 'every', revery: '7' }, '2026-11-21')));
    C.ok('a write without its op is left out and the rest apply', (w => w.a === 1 && !('b' in w))(BF.applyOpsTo({}, [{ path: 'a', op: 'set', value: 1 }, { path: 'b', value: 2 }])));
    C.ok('the day risk notes are left out when a threshold is missing (not given 500, 1500 or 3)', Object.keys(BF.resilience({ meta: { calId: 'cal' }, components: {}, items: {} }, {}, [{ k: '2026-11-21' }])).length === 0);
    C.ok('the Calendar\'s Add item opens with only the selected days picked', /newType:'expense', rep:'days'\}/.test(raw('views-host'))); }

  /* phase 5 (1.8.98): budget-flows has no || defaults at all. What may be missing is read through rd, ls, str and opt: a record,
     list or field that is not there reads as nothing, and the nothing is frozen, so a write into it fails first */
  { const raw = (W.__blocks.find(b => b.key === 'budget-flows') || {}).code || '', code = codeOnly(raw), BF = W.BudgetFlows;
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('budget-flows: no || defaults', !d, d && d.join(' '));
    C.ok('budget-flows reads a missing record or list as a frozen nothing', /var NONE = Object\.freeze\(\{\}\), NO_LIST = Object\.freeze\(\[\]\);/.test(raw) && /function rd\(o\)/.test(raw) && /function ls\(a\)/.test(raw));
    C.ok('budget-flows starts each list it collects into explicitly', !/\w+ = \w+(\[\w+\])? \|\| \[/.test(raw) && /\(by\[d\] \? by\[d\] : \(by\[d\] = \[\]\)\)\.push\(/.test(raw));
    C.ok('an item with no values is not an undated item, and a missing item is passed over', JSON.stringify(BF.undatedItems({ items: { a: { name: 'A' }, b: null } })) === '[]');
    C.ok('a copy with no revision count starts at 1', BF.applyOpsTo({}, [{ path: 'a', op: 'set', value: 1 }]).rev === 1); }

  /* phase 5 (1.8.99): journal-views makes up no values. A save with no name or amount asks for it; a missing repeat count leaves
     the repeat out; with no calendar named in the atlas, nothing is put on one; an amount that is not a number shows nothing */
  { const J = W.Exp7Journal;
    C.ok('journal-views gives no made-up names', !/\|\|\s*'(New item|Pay|Creditor|Debt|Scheduled item|New alternative|New requirement)'/.test(jv));
    C.ok('journal-views gives no made-up counts (36 payments, 30 or 14 days)', !/\|\|\s*'?(36|30|14)'?(?![\w.])/.test(jv));
    C.ok('a save with no name or amount asks for it', /'Enter a name\.'/.test(jv) && /'Enter an amount of 0 or more\.'/.test(jv) && /'Enter how many days apart it repeats\.'/.test(jv));
    C.ok('an amount that is not a number reads as not a number, and shows nothing', /return isFinite\(n\)\?n:NaN;/.test(jv) && /if\(!isFinite\(n\)\) return '';/.test(jv));
    C.ok('a repeat with no count is left out', !('repeat' in J.journalRepeat({ repeat: 'every', every: '' }, {})));
    C.ok('a repeat of every 7 days is kept', (v => v.repeat === 'every' && v.every === 7)(J.journalRepeat({ repeat: 'every', every: '7' }, {})));
    C.ok('no repeat picked reads as once', J.journalRepeat({ repeat: 'none' }, {}).repeat === 'once');
    C.ok('with no calendar named in the atlas, there is no calendar id', J.journalCalId({ meta: {}, components: {} }) === null && J.journalCalId({ meta: { calId: 'cal' }, components: {} }) === null);
    C.ok('the calendar the atlas names is used', J.journalCalId({ meta: { calId: 'cal' }, components: { cal: {} } }) === 'cal');
    C.ok('a copy with no revision count starts at 1', J.journalApplyOps([{ path: 'a', op: 'set', value: 1 }], {}).rev === 1);
    C.ok('a save\'s ask is kept for its form and cleared at the next step', /function ask\(msg\)\{ root\.__budgetUi=Object\.assign\(\{\},root\.__budgetUi,\{ask:\{route:route,text:msg\}\}\);/.test(jv) && /delete root\.__budgetUi\.ask;/.test(jv));
    C.ok('the unused pay draft is gone', typeof J.payDraft === 'undefined' && !/function payDraft\(/.test(jv)); }

  /* phase 5 (1.8.100): Budget's part of views-host makes up no values. Day risk limits come only from meta.riskHT (Matthew,
     2026-11-21: "Leave it out"; new Budgets get the four limits); boards, plan and calendar only as meta names them; no amount
     is no number; a category with no pick and no Best has no selected item */
  { const vh = (W.__blocks.find(b => b.key === 'views-host') || {}).code || '', ev = (W.__blocks.find(b => b.key === 'exp7-views') || {}).code || '',
      bf = (W.__blocks.find(b => b.key === 'budget-flows') || {}).code || '';
    const fn = name => (new RegExp('function ' + name + '\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}|function ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n(?=function |/\\*)').exec(vh) || [''])[0];
    C.ok('no built-in day risk limits: budgetRiskHT is gone and planRisk reads meta.riskHT', !/budgetRiskHT/.test(vh) && /ht=budget\?w0\.meta\.riskHT:RISK_HT/.test(vh) && !/hc:500, hm:1500/.test(vh));
    C.ok('a new Budget gets the four limits written in', /riskHT:\{hc:500,hm:1500,big:200,delay:3\}/.test((W.__blocks.find(b => b.key === 'journal-views') || {}).code || ''));
    const dr = fn('budgetDayRisk');
    C.ok('budgetDayRisk is found', dr.length > 200, dr.length);
    C.ok('day risk reads only the boards, plan and calendar meta names', !/'board_'\+|'reqs'|'budget'\)/.test(dr) && /ids\[t\]&&w\.components\[ids\[t\]\]/.test(dr));
    C.ok('day risk: an amount that is not a number moves no money, and there is no made-up next pay or label', !/ch\[d\]\|\|0|amount\)\)\|\|0|amount\|\|0|'—'|thenName\|\||\|\|'once'|\(it\.name\|\|r\)/.test(dr));
    C.ok('day risk always goes through resilience (the old colouring below it is gone)', /return window\.BudgetFlows\.resilience\(w,HT,flat\); \}/.test(dr) && !/near\.join/.test(dr));
    const fig = fn('budgetFigures');
    C.ok('budgetFigures reads only the boards meta names', fig.length > 100 && !/'board_'\+/.test(fig));
    C.ok('the old add form puts an item only on the board meta names', !/budgetBoardId\(t\):\('board_'\+t\)/.test(vh) && !/'board_asset'\)|'board_debt'\]/.test(vh));
    const w0 = { meta: { budget: 1, boardIds: { expense: 'bx', income: 'bi', debt: 'bd', asset: 'ba' }, calId: 'cal', planId: 'pl' },
      components: { bx: { id: 'bx', items: [] }, bi: { id: 'bi', items: [] }, bd: { id: 'bd', items: [] }, ba: { id: 'ba', items: ['item:c1'] }, cal: { id: 'cal', items: [], view: {} }, pl: { id: 'pl', items: [] } },
      items: { c1: { id: 'c1', name: 'Checking', values: { type: 'asset', assetKind: 'cash', amount: 3000 } } } };
    let r1 = null, r2 = null, e = null; const ui0 = W.__budgetUi; W.__budgetUi = { tab: 'home', month: '2026-11', day: '2026-11-14', pick: '' }; /* as the Budget app starts it (1.8.102) */
    try { r1 = W.riskOf(JSON.parse(JSON.stringify(w0))); const w1 = JSON.parse(JSON.stringify(w0)); w1.meta.riskHT = { hc: 500, hm: 1500, big: 200, delay: 3 }; r2 = W.riskOf(w1); } catch (x) { e = x; } W.__budgetUi = ui0;
    C.ok('a Budget without meta.riskHT shows no day risk', !e && r1 && Object.keys(r1.days).length === 0 && r1.rules.length === 0, e && e.message);
    C.ok('a Budget with meta.riskHT has its day risk', !e && r2 && Object.keys(r2.days).length > 0, e && e.message);
    C.ok('an item with no amount and no cost has no amount (not 0)', Number.isNaN(W.budgetAmount({ values: {} })) && Number.isNaN(W.budgetAmount({ values: { amount: '' } })) && W.budgetAmount({ values: { cost: 4 } }) === 4 && W.budgetAmount({ values: { amount: '-12.5' } }) === -12.5);
    C.ok('journal rows and balances with no amount are left out', /var ua=budgetAmount\(it\); if\(!isFinite\(ua\)\)return;/.test(jv) && /amt=budgetAmount\(it\); if\(!isFinite\(amt\)\)return;/.test(jv) && !/budgetAmount\(it\)\|\|0/.test(jv));
    C.ok('in Budget a category with no pick and no Best has no selected item (no first available item, no hidden Best failure)', /if\(!ref&&!budget\) ref=has\(A\.pref\)\|\|has\(st\.pick\)\|\|has\(st\.simPick\)\|\|avail\[0\];/.test(vh) && /if\(!ref\)\{ const B=bestRank\(w,id\); ref=has\(B&&B\.pick&&B\.pick\.pick\); \}/.test(vh) && !/catch\(e\)\{\} \} \}/.test(vh));
    C.ok('an item type that is not one of the four has no board', W.Exp7Views.budgetBoardId('foo') === null && W.Exp7Views.budgetBoardId('income') === 'board_income');
    C.ok('a Budget\'s membership ops use only the calendar and plan meta names', /const cid=budget\?AW\.meta\.calId:/.test(vh) && /function ensureMemOp\(ops,path,op,value\)\{\n  if\(!path\) return;/.test(vh));
    C.ok('budget-flows puts a new item only on the board meta names', /function finBoard\(w, type\) \{ var id = rd\(rd\(w\.meta\)\.boardIds\)\[type\];/.test(bf) && !/'board_' \+ type/.test(bf));
    C.ok('an existing asset, debt or pay shows its own kind, date and purpose, or none', /assetKind: it \? \(v\.assetKind === 'cash' \|\| v\.assetKind === 'owned' \? v\.assetKind : ''\) : 'cash'/.test(bf) && /purpose: str\(v\.purpose\),/.test(bf) && !/v\.asOf \|\| budgetTodayKey\(\)|v\.date \|\| budgetTodayKey\(\)/.test(bf));
    C.ok('an asset saved with no kind asks for it, and one with no as-of date is saved without one (since 1.8.153 Budget\'s circuit gets "" for none)', /'Choose cash balance or owned item\.'/.test(bf) && /AsOf: F\.asOf \? str\(F\.asOf\) : ''/.test(bf));
    C.ok('exp7-views: no type falls back to expense', !/type \|\| 'expense'/.test(ev));
    { /* 1.8.166: Home is data (the screens-budget block); its facts say whether there is day risk */
      const home = JSON.parse(W.document.getElementById('screens-budget').textContent).screens.home, cal = home && home.views.find(v => v.name === 'calendar');
      C.ok('Home leaves out the risk legend when there is no day risk', /hasRisk:Object\.keys\(o\.risk\)\.length>0/.test(jv)
        && !!cal && cal.parts.some(p => p.if === 'hasRisk' && p.then.length === 1 && p.then[0].c === 'Legend') && !JSON.stringify(cal.parts.filter(p => p.if !== 'hasRisk')).includes('"Legend"')); } }

  /* phase 5 (1.8.101): journal-views has no || defaults. What may be missing is read through rd, ls and str (a frozen nothing,
     as in budget-flows); the screen state is started by the Budget app and Home opens on its home route; a board added with no
     value, a requirement with no name, a kind for a deduction that is not there and a repeat nobody picked are left out */
  { const raw = (W.__blocks.find(b => b.key === 'journal-views') || {}).code || '', code = codeOnly(raw), J = W.Exp7Journal;
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('journal-views: no || defaults', !d, d && d.join(' '));
    const lit = raw.replace(/\/\*[\s\S]*?\*\//g, ' ').match(/\|\|\s*'[^']+'/g);
    C.ok('journal-views: no || text defaults (no made-up route, kind, type, repeat or name)', !lit, lit && lit.join(' '));
    C.ok('journal-views reads a missing record or list as a frozen nothing', /var NONE=Object\.freeze\(\{\}\), NO_LIST=Object\.freeze\(\[\]\);/.test(raw) && /function rd\(o\)/.test(raw) && /function ls\(a\)/.test(raw) && /function str\(v\)/.test(raw));
    C.ok('the screen state is read as it is (no || {} around window.__budgetUi)', !/__budgetUi\s*\|\|/.test(code));
    C.ok('Home opens on its home route, and a shown route is the one the caller names', /this\.route='home';this\.routeExtra=null; \}/.test(raw) && /this\.route=route; this\.routeExtra=extra\?extra:null; return this\.update\(\);/.test(raw));
    C.ok('a field with no key is not taken as the name', /return k;\n  \}\n  function fieldKind/.test(raw));
    C.ok('a requirement with no name is left out, and there is no made-up "this step"', /if\(!nm\) return;/.test(raw) && !/'this step'|'Requirement '/.test(raw));
    C.ok('a kind for a deduction that is not there changes nothing', /if\(!kind\|\|!d\.deductions\|\|!d\.deductions\[i\]\) return;/.test(raw) && !/name:'Deduction'/.test(raw));
    C.ok('an alternative copies the type of the item it replaces only when that has one (in Budget\'s circuit since 1.8.147)', ((W.__blocks.find(b => b.key === 'builtin-apps') || {}).code || '').includes('Ty := if (T := SV.type?, T.Length > 0) then option{T} else false') && !/sv\.type\|\|/.test(raw));
    C.ok('an added requirement with no repeat picked has none', /if\(draft\.repeat\) req\.repeat=draft\.repeat;/.test(raw));
    C.ok('the month list puts undated rows last with no made-up date', /function byDate\(a,b\)/.test(raw) && !/'9999'/.test(raw));
    C.ok('the date picker\'s anchor is named by its caller', /anchor:anchor,/.test(raw) && /datePicker\(pick,date,'budget\/figs\/facts\/date'\)/.test((W.__blocks.find(b => b.key === 'views-host') || {}).code || ''));
    C.ok('the view sizes are the browser\'s own (no made-up 390 wide, 1 tall or 8192 limit)', !/\|\|390|maxPx>0\?maxPx:8192/.test(code));
    const A1 = J.journalApplyOps([{ path: 'components/x', op: 'add' }, { path: 'components/y', op: 'add', value: { id: 'y', items: [] } }], { components: {} });
    C.ok('a board added with no value is left out; one with a value is added', !A1.components.x && A1.components.y && A1.components.y.id === 'y' && A1.rev === 1);
    const A2 = J.journalApplyOps([{ path: 'components/z', op: 'add', value: { id: 'z', items: [] } }], {});
    C.ok('a board added to an atlas with no components is left out', !A2.components);
    C.ok('a saved item with no values shows no repeat picked', J.journalRepeatDraft(undefined) === '' && J.journalRepeatDraft({}) === ''); }

  /* phase 5 (1.8.102): Budget's own code in views-host has no || defaults (budgetRd, budgetLs, budgetStr); the screen state is read
     as the Budget app started it; a charge that is not a number moves no money; the evaluator has no amount-only stand-in; and
     Dismiss under Home's date picker closes it */
  { const raw = (W.__blocks.find(b => b.key === 'views-host') || {}).code || '', code = codeOnly(raw);
    const body = name => { const i = code.search(new RegExp('function ' + name + '\\(')); if (i < 0) return ''; let k = code.indexOf('{', i), n = 0, j = k;
      for (; j < code.length; j++) { if (code[j] === '{') n++; else if (code[j] === '}' && --n === 0) break; } return code.slice(i, j + 1); };
    const BUDGET_FNS = ['budgetDayRisk', 'budgetMonthKey', 'budgetDateKey', 'budgetDateLabel', 'budgetPickMonth', 'budgetShiftMonth', 'budgetFigures',
      'budgetItemOnView', 'budgetAmount', 'budgetValueParts', 'budgetFactsInner', 'budgetChromeVM'];
    BUDGET_FNS.forEach(n => { const b = body(n); C.ok('views-host: ' + n + ' is found', b.length > 30, b.length);
      const d = b.match(/\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
      C.ok('views-host: ' + n + ' has no || defaults', !d, d && d.join(' ')); });
    const pr = body('planRisk');
    C.ok('planRisk: a Budget\'s calendar and plan are only the ones meta names, read as nothing when not there', /cal=budget\?budgetRd\(w\.meta\.calId&&w\.components\[w\.meta\.calId\]\):/.test(pr) && /req=budget\?budgetRd\(w\.meta\.planId&&w\.components\[w\.meta\.planId\]\):/.test(pr));
    C.ok('views-host reads a missing record or list as a frozen nothing', /const BUDGET_NONE=Object\.freeze\(\{\}\), BUDGET_NO_LIST=Object\.freeze\(\[\]\);/.test(raw) && /function budgetRd\(o\)/.test(raw) && /function budgetLs\(a\)/.test(raw) && /function budgetStr\(v\)/.test(raw));
    C.ok('views-host reads the screen state as it is (no || around window.__budgetUi)', !/__budgetUi\s*\|\|/.test(code) && !/__budgetUi\|\|\{tab:'cal'/.test(raw));
    C.ok('budgetFigures has no amount-only stand-in for the evaluator, and no charge that is not a number counts', !/typeof E\.charges==='function'/.test(raw) && !/typeof E\.occurrences!=='function'/.test(raw) && /const a=\+ch\[d\]; if\(isFinite\(a\)\) s\+=a;/.test(raw));
    C.ok('budgetShiftMonth takes the step its caller gives', !/\(delta\|\|0\)/.test(raw));
    C.ok('the Budget readers give nothing, not a made-up value', W.budgetRd(undefined) === W.budgetRd(null) && Object.isFrozen(W.budgetRd(undefined)) && W.budgetLs('x').length === 0 && Object.isFrozen(W.budgetLs(undefined)) && W.budgetStr(undefined) === '' && W.budgetStr(0) === '0');
    const jv2 = (W.__blocks.find(b => b.key === 'journal-views') || {}).code || '';
    C.ok('Home: Dismiss under the date picker closes it', /if\(a==='budget:date'\)\{ if\(!root\.__budgetUi\.pick\) return; root\.__budgetUi=Object\.assign\(\{\},root\.__budgetUi,\{pick:''\}\);/.test(jv2)); }

  /* phase 5 (1.8.103): the shared Calendar, Board and Plan code in views-host has no || defaults. What may be missing is read
     through hostRd, hostLs, hostStr and hostNum (a frozen nothing, '' or none); nothing is made up from an id, and the few
     starting values left are named (BOARD_START, RISK_IMPACT, VIEW_START_W) */
  { const raw = (W.__blocks.find(b => b.key === 'views-host') || {}).code || '', code = codeOnly(raw);
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('views-host has no || defaults anywhere', !d, d && d.slice(0, 6).join(' '));
    C.ok('the shared readers give nothing, not a made-up value', W.hostRd(undefined) === W.hostRd(null) && Object.isFrozen(W.hostRd(undefined)) && W.hostLs('x').length === 0 && Object.isFrozen(W.hostLs(undefined))
      && W.hostStr(undefined) === '' && W.hostStr(0) === '0' && W.hostNum('') === null && W.hostNum('x') === null && W.hostNum('-4.5') === -4.5 && W.hostNum(0) === 0);
    C.ok('the starting values left are named', /const BOARD_START=Object\.freeze\(\{sort:'name',filter:'all'\}\);/.test(raw) && /const RISK_IMPACT=Object\.freeze\(\{floor:8, unpriced:15\}\);/.test(raw) && /const VIEW_START_W=900;/.test(raw));
    C.ok('planRisk calls no rank() (it is not defined in views-host) and makes up no month', !/\brank\(w,id\)/.test(code) && !/'2027-04'/.test(code));
    C.ok('the calendar month is the one the calendar shows', /function calMonthOf\(V\)\{ return window\.JAtlasEval\.monthOf\(/.test(raw));
    C.ok('no board, view or plan name is made from an id', !/x7\(c\.name\|\|/.test(code) && !/\.name\|\|(id|mid|did|selId|aid|m\[2\]|F\.jreq|V\.form\.jreq|subj\.id)\b/.test(code) && !/'Resource '\+id|'Item '\+id/.test(code));
    C.ok('a new item, category or resource needs a name, and a missing unit, stock or amount is left out', /V\.note='name the resource'/.test(raw) && /V\.note='name the item category'/.test(raw) && /V\.note='name the item'/.test(raw) && !/\|\|'u'/.test(code) && !/Number\(F\.stock\)\|\|/.test(code));
    C.ok('a missing Resources list is added in the same write, not written into the atlas first', /if\(!W\.components\.resources\) ops\.push\(\{path:'components\/resources',op:'add'/.test(raw) && !/W\.components\.resources=\{id:'resources'/.test(code));
    C.ok('a new calendar item keeps the kind its form started with (no made-up expense)', !/newType\|\|'expense'/.test(code) && !/budgetBoardId\(t\|\|'expense'\)/.test(code));
    const X = W.Exp7VM, A = { items: { a: { id: 'a', name: '', values: { date: '2026-11-03', amount: -5 } }, b: { id: 'b', values: {} } }, components: { brd: { id: 'brd', items: ['item:a', 'item:b'], view: { layout: 'board' }, state: {} } }, meta: {} };
    C.ok('a board with no name has no title', !JSON.stringify(W.simpleBoardVM({}, A, A.components.brd)).includes('"title"'));
    C.ok('a plain view leaves out a reference to an item that is not there', (c => (W.genericVM({}, Object.assign({}, A, { components: { g: c } }), c).kids[0].kids || []).length === 1)({ id: 'g', items: ['item:a', 'item:zz'] }));
    C.ok('a category\'s plan line leaves out what is not there', W.catOverlay({ date: '2026-11-01', amount: -3 }, { id: 'q', values: { date: '2026-11-20' } }).thenName === undefined); }

  /* phase 5 (1.8.104): a view writes its atlas only through a proposal. When nothing takes the write (no proposer, or a refused
     proposal) the atlas stays as it was: no rename, sign, preference, unavailable mark, removal or sort is written into it directly */
  { const raw = (W.__blocks.find(b => b.key === 'views-host') || {}).code || '', code = codeOnly(raw);
    C.ok('views-host keeps no helper that wrote alternatives straight into an item', !/function ensureAlts\(|function applyAltOps\(/.test(code));
    C.ok('a board sort or filter is not set on the atlas before its proposal', !/c\.state\.(sort|filter)=/.test(code) && !/if\(!c\.state\) c\.state=\{\}/.test(code));
    C.ok('a resource is not taken out of the atlas before its proposal', !/delete W\.items\[id\]/.test(code) && !/comp\.items=L\.filter/.test(code) && !/W\.items\[oid\]\.values\.uses=/.test(code));
    C.ok('no write is made into the atlas when its proposal is not taken', !/ok===false\)\)\{/.test(code) && /function taken\(ent\)\{ return !!ent&&!\(ent\.r&&ent\.r\.ok===false\); \}/.test(raw));
    const mk = () => ({ rev: 1, meta: {}, items: {
        a: { id: 'a', name: 'Rent', values: { amount: 5 }, state: {}, alts: { members: ['item:m', 'item:n'], pref: null, unavail: [] } },
        m: { id: 'm', name: 'M', values: {} }, n: { id: 'n', name: 'N', values: {} },
        r: { id: 'r', name: 'Water', values: { unit: 'L' } }, u: { id: 'u', name: 'Uses', values: { uses: ['item:r'] } } },
      components: { resources: { id: 'resources', items: ['item:r'] }, brd: { id: 'brd', items: ['item:a', 'item:u'], view: { layout: 'board' } } } });
    const hooks = W.__exp7ViewsPropose || (W.__exp7ViewsPropose = Object.create(null)); let seen = [];
    const run = (refuse, act, form) => { const A = mk(), before = JSON.stringify(A), V = { id: 't104', atlasW: A, form: form || null, ren: null };
      hooks.t104 = (ops, proc, src) => { seen.push({ src, ops }); return refuse ? { r: { ok: false } } : { r: { ok: true } }; };
      if (act === 'rename') { V.ren = { a: 'New rent' }; W.commitRename(V, 'a'); } else if (act.startsWith('form:')) W.hostFormAct(V, act); else W.hostBoardAct(V, act);
      return { same: JSON.stringify(A) === before, V }; };
    const acts = [['rename'], ['form:sign', { kind: 'values', item: 'a', amount: '5' }], ['alt:pref:a/m'], ['alt:restrict:a/n'], ['alt:remove:a/m'], ['res:remove:r']];
    seen = []; const refused = acts.map(([x, f]) => run(true, x, f));
    C.ok('a refused rename, sign, preference, unavailable mark, item removal or resource removal leaves the atlas as it was', refused.every(r => r.same) && seen.length === acts.length, refused.map((r, i) => r.same ? '' : acts[i][0]).filter(Boolean).join(' '));
    C.ok('a refused write leaves no note that it happened', refused.every(r => !/renamed|consuming|preferred|unavailable|removed/.test(String(r.V.note || ''))));
    seen = []; const ok = run(false, 'res:remove:r'); const ops = (seen[0] || {}).ops || [];
    C.ok('a taken resource removal proposes dropping the item, and writes nothing itself', ok.same && ops.some(o => o.path === 'items/r' && o.op === 'drop') && ops.some(o => o.path === 'components/resources/items' && o.op === 'remove') && /removed resource Water/.test(ok.V.note));
    delete hooks.t104; }

  /* phase 5 (1.8.105): a view's next session keeps the state its last session gave each component (view-local), except each
     key the saved atlas changed since that session started: the saved value wins there. So a Board's sort and show, saved
     through a proposal, are what the Board draws next, and its buttons say so. */
  { const raw = (W.__blocks.find(b => b.key === 'views-host') || {}).code || '', cs = W.carryState;
    C.ok('a view carries its component state through carryState, against what the saved atlas changed', /carryState\(VA\.components\[c\]\.state,VB\[c\],hostRd\(WC\[c\]\)\.state\)/.test(raw) && /const S=\{s,base,/.test(raw));
    if (typeof cs !== 'function') C.ok('views-host has carryState', false); else {
    C.ok('a key the saved atlas changed takes the saved value, and the view-local keys stay', JSON.stringify(cs({ sort: 'name', filter: 'all', open: 1 }, { sort: 'name', filter: 'all' }, { sort: 'date', filter: 'all' })) === '{"sort":"date","filter":"all","open":1}');
    C.ok('state saved for the first time takes the saved values', JSON.stringify(cs({ sort: 'name', open: 1 }, undefined, { sort: 'date', filter: 'all' })) === '{"sort":"date","open":1,"filter":"all"}');
    C.ok('a key the saved atlas did not change keeps the session\'s value', JSON.stringify(cs({ sort: 'category', open: 1 }, { sort: 'name' }, { sort: 'name' })) === '{"sort":"category","open":1}');
    C.ok('a key the saved atlas took out is taken out, with no stand-in', JSON.stringify(cs({ sort: 'name', open: 1 }, { sort: 'name' }, undefined)) === '{"open":1}');
    C.ok('a state that is not a record is carried only while the saved one is unchanged', cs('x', 'x', 'x') === 'x' && cs('x', 'x', 'y') === undefined);
    const A = fixtureAtlas(W, 'ordinary'); A.meta = Object.assign({}, A.meta); delete A.meta.budget; const cid = 'board_expense';
    A.components[cid].state = { sort: 'name', filter: 'all' };
    const start = (w, carry) => { const S = W.startRuntime(w, ['comp:' + cid], carry, () => {}, null); S.dead = true; return S; };
    const S1 = start(A, null); S1.s.components[cid].state.seen = 1; /* the session's own, view-local */
    const A2 = JSON.parse(JSON.stringify(A)); A2.components[cid].state.sort = 'date'; A2.rev = 2; /* as a taken sort proposal leaves it */
    const carry = { [cid]: cs(S1.s.components[cid].state, S1.base[cid], A2.components[cid].state) }, S2 = start(A2, carry), st = S2.s.components[cid].state;
    C.ok('a session records the saved state it started from', S1.base[cid] && S1.base[cid].sort === 'name' && S1.base[cid].seen === undefined);
    C.ok('after a saved sort the next session draws the saved sort and keeps its own state', st.sort === 'date' && st.filter === 'all' && st.seen === 1, JSON.stringify(st));
    W.__budgetUi = { tab: 'cal', boardTab: 'expense', pick: '' };
    const V = { id: 'v105', root: ['comp:' + cid], atlasW: A2, open: {}, n: 0, sess: S2, queue: () => Promise.resolve(), view: {}, clicks: 0, cb: null };
    const txt = W.modelText(W.buildModel(V, S2));
    C.ok('the Board\'s sort button says the saved sort', /sort: date/.test(txt) && !/sort: name/.test(txt), txt.slice(0, 200)); } }

  /* phase 5 (1.8.106): the shared view model (exp7-vm) has no || defaults. What may be missing is read through vmRd, vmLs and
     vmStr (a frozen nothing, or ''); a size, minimum, indent or space not given is left out; the motion is read as its config
     gives it, and a motion it does not give is left out */
  { const raw = (W.__blocks.find(b => b.key === 'exp7-vm') || {}).code || '', code = codeOnly(raw);
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('exp7-vm has no || defaults anywhere', raw.length > 0 && !d, d && d.slice(0, 6).join(' '));
    C.ok('exp7-vm reads what may be missing through readers that give nothing', /var VM_NONE = Object\.freeze\(\{\}\), VM_NO_LIST = Object\.freeze\(\[\]\);/.test(raw) && /function vmStr\(v\) \{ return v == null \|\| v === false \? '' : String\(v\); \}/.test(raw));
    C.ok('a grid makes up no 7 columns or 80 high cells, and a space no 6 high', /if \(!\(nm\.cols > 0\) \|\| !\(nm\.cellH > 0\)\) return 0;/.test(raw) && !/nm\.h \|\| 6/.test(raw));
    C.ok('the hover lift and press scale come only from the motion config', !/\.lift \|\| 2|\.scale \|\| 0\.97/.test(raw) && /if \(typeof hl !== 'number' \|\| typeof ps !== 'number'\) return;/.test(raw));
    C.ok('a hover that sets other lifted nodes down gives each its own centre (a tween with none threw on every frame, 1.8.157)', !/this\.to\(down, \[0, 0, 1\], trMs\('hover', 'idle', 180\), 'soft'\);/.test(raw)
      && /down\.forEach\(function \(id\) \{ var d = self\.view\.byId && self\.view\.byId\.get\(id\); if \(d && d\.hit\) self\.to\(\[id\], \[0, 0, 1\], trMs\('hover', 'idle', 180\), 'soft', ctr\(d\)\); else self\.reset\(\[id\]\); \}\);/.test(raw));
    const vh = (W.__blocks.find(b => b.key === 'views-host') || {}).code || '';
    C.ok('a calendar day with no risk says none (not null)', /risk:rk\?rk\.c:'none',/.test(vh));
    const o = W.Exp7VM.options(undefined), o2 = W.Exp7VM.options({ board: { toolbar: ['new'] } });
    C.ok('view options with nothing given are the options as they are', JSON.stringify(o) === JSON.stringify(W.Exp7VM.OPTIONS) && JSON.stringify(o2.board.toolbar) === '["new"]' && JSON.stringify(o2.calendar) === JSON.stringify(W.Exp7VM.OPTIONS.calendar)); }

  /* phase 5 (1.8.107): the shared views script (exp7-views) makes up nothing. rootsFor gives the views the atlas names, and a
     view it does not name is left out (a null id and no roots); making a blank atlas acts only on the parts that are there,
     and makes no meta, joys, blueprints, item list or board title for a part that is missing */
  { const raw = (W.__blocks.find(b => b.key === 'exp7-views') || {}).code || '', code = codeOnly(raw);
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('exp7-views has no || defaults anywhere', raw.length > 0 && !d, d && d.slice(0, 6).join(' '));
    C.ok('exp7-views makes up no calendar, board, plan, label or view id', !/trip_calendar|_board'\)|_plan'\)|\|\| 'budget_atlas'|\|\| 'Calendar'|'view' \+ i|\|\| 'ui:views'|\|\| 'view'\)/.test(code));
    const EV = W.Exp7Views;
    const none = EV.rootsFor({ meta: {}, components: {} }), bare = EV.rootsFor(undefined);
    C.ok('a view the atlas does not name is left out', none.calId === null && none.boardId === null && none.planId === null && none.calendar.length === 0 && none.board.length === 0 && none.plan.length === 0 && bare.calId === null && bare.plan.length === 0);
    const named = EV.rootsFor({ meta: { calId: 'c', boardId: 'b', planId: 'p' }, components: {} }), withReqs = EV.rootsFor({ meta: { calId: 'c', planId: 'p' }, components: { reqs: {} } });
    C.ok('the views the atlas names are its roots, and the plan is comp:reqs when it has one', named.calendar[0] === 'comp:c' && named.board[0] === 'comp:b' && named.plan[0] === 'comp:p' && withReqs.planId === 'reqs' && withReqs.boardId === null);
    let threw = false; try { EV.blankMoneyAtlas(); } catch (e) { threw = /label required/.test(e.message); }
    C.ok('a blank atlas needs a label (none is made up)', threw);
    const bl = EV.blankMoneyAtlas('Budget');
    C.ok('a blank atlas is named by its label and its meta starts with the views it names', bl.id === 'Budget' && bl.meta.calId === 'budget' && bl.meta.boardId === 'budget_board' && bl.meta.planId === 'reqs' && bl.meta.exp7Views === EV.MODULE_ID);
    const thin = { components: { calendar: { id: 'calendar', view: { layout: 'calendar' }, items: [] }, resources: { id: 'resources', items: 'item:x' } } };
    EV.normalizeDemoViews(thin);
    C.ok('making acts only on the parts that are there: no meta, joys or blueprints are made', !('meta' in thin) && !('joys' in thin) && !('blueprints' in thin) && !('state' in thin.components.calendar));
    C.ok('a resources list that is not a list stays as it is (no upgrade)', thin.components.resources.items === 'item:x');
    C.ok('with no calendar named, no root is made up', Array.isArray(thin.root) && thin.root.length === 1 && thin.root[0] === 'comp:reqs');
    const thin2 = { meta: {}, components: {} }; EV.ensureBudgetBoards(thin2);
    C.ok('with no calendar named, no type board is made', !Object.keys(thin2.components).some(k => /^board_/.test(k)) && !('boardIds' in thin2.meta));
    const kept = EV.blankMoneyAtlas('Budget'); kept.components.board_income = { id: 'board_income', view: { layout: 'board' } }; EV.ensureBudgetBoards(kept);
    C.ok('a type board that is already there keeps its own item list, and none is made for it', !('items' in kept.components.board_income) && kept.components.board_income.view.title === 'Income board');
    const opened = W.Exp7Apps.open('budget'); F.clear();
    if (opened === F.FAIL) C.ok('Budget opens', false);
    else { const A = opened.atlas.make(); delete A.meta.calId; opened.atlas.check(A); const recs = F.records();
      C.ok('a Budget atlas whose meta names no calendar fails that part alone', recs.length === 1 && recs[0].code === 'APP_INVALID' && /no calendar/.test(recs[0].detail)); F.clear(); } }

  /* phase 5 (1.8.108): the shared atlas model (atlas) has no || defaults. A list, map or field that is missing stays missing:
     it is left out of references, walks and picks; get gives only a record the atlas holds; a new joy has a value only when
     one is given; the money preset's starting values are named and it acts only on a calendar that has its parts */
  { const raw = (W.__blocks.find(b => b.key === 'atlas') || {}).code || '', code = codeOnly(raw);
    const d = code.match(/\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('atlas has no || defaults anywhere', raw.length > 0 && !d, d && d.slice(0, 6).join(' '));
    const M = W.JAtlasModel, w = M.empty('t', 't');
    const thrown = f => { try { f(); return null; } catch (e) { return e.message; } };
    C.ok('an atlas, a name and a calendar need what they are named (no made-up atlas, x or Calendar)', /id and title required/.test(thrown(() => M.empty())) && /name required/.test(thrown(() => M.newItem(M.empty('n', 'n')))) && /name required/.test(thrown(() => M.calendarTemplate(M.empty('k', 'k')))) && /name required/.test(thrown(() => M.moneyCalendarTemplate(M.empty('q', 'q')))));
    w.items.a = { id: 'a', name: 'A' }; w.items.s = 'not a record';
    w.components.c = { id: 'c', name: 'C' }; w.blueprints.b = { id: 'b', name: 'B', nodes: [{ id: 'n1', type: 'item' }] }; delete w.root;
    let threw = null; try { M.refs(w); } catch (e) { threw = e.message; }
    C.ok('an atlas whose parts are missing lists no references for them', threw === null && M.refs(w).length === 0, threw);
    C.ok('get gives only a record the atlas holds', M.get(w, 'item:a') === w.items.a && M.get(w, 'item:s') === null && M.get(w, 'item:constructor') === null && M.get(w, 'item:zz') === null && M.get(w, undefined) === null);
    const j0 = M.newJoy(w, 'Mood'), j1 = M.newJoy(w, 'Pace', 3);
    C.ok('a new joy has a value only when one is given', !('value' in M.get(w, j0)) && M.get(w, j1).value === 3);
    const p = { format: M.FORMAT, version: 5, id: 'p', title: 'p', items: {}, joys: {}, blueprints: {}, components: {}, root: [] };
    p.items.x = { id: 'x', name: 'X', values: {}, state: { pick: 'item:m1' }, alts: { members: ['item:m1'] } };
    p.items.m1 = { id: 'm1', name: 'M1', values: { key: 5 } }; p.items.m2 = { id: 'm2', name: 'M2', values: { key: 'K7' } };
    p.items.y = { id: 'y', name: 'Y', values: { needs: ['item:x#5'] }, state: {}, alts: { members: ['item:y1'] } }; p.items.y1 = { id: 'y1', name: 'Y1', values: {} };
    p.items.z = { id: 'z', name: 'Z', values: {}, state: {}, alts: { pref: 'item:y1' } };
    p.items.v = { id: 'v', name: 'V', values: {}, state: {}, alts: { members: ['item:y1'], pref: 'item:y1' } };
    const one = () => 1;
    C.ok('a needed key that is not text is not met', M.pickAlt(p, 'y', one) === null);
    p.items.x.state.pick = 'item:m2'; p.items.y.values.needs = ['item:x#K'];
    const py = M.pickAlt(p, 'y', one);
    C.ok('a needed key that is text is met by its start', py && py.pick === 'item:y1');
    C.ok('alternatives with no members give no pick, and no unavailable list means none is unavailable', M.pickAlt(p, 'z', one) === null && M.pickAlt(p, 'v', one).pick === 'item:y1' && M.pickAlt(p, 'v', one).why === 'pref');
    const mw = M.empty('m', 'm'), T = M.moneyCalendarTemplate(mw, 'Money', '2026-11'), J = T.money.joys.map(r => M.get(mw, r).value);
    C.ok('the money preset starts from its named values', JSON.stringify(J) === JSON.stringify([0, 1000, 0.1, '']));
    const cw = M.empty('c2', 'c2'); M.calendarTemplate(cw, 'Cal', '2026-11'); const calId = Object.keys(cw.components).find(k => cw.components[k].view.layout === 'calendar');
    let mp = 'x', mt = null; try { mp = M.moneyPreset(cw, 'comp:' + calId); } catch (e) { mt = e.message; }
    C.ok('the money preset needs its options given (none are made up)', mt === null && mp === null, mt);
    delete cw.components[calId].view.states; let mq = 'x', mu = null; try { mq = M.moneyPreset(cw, 'comp:' + calId, {}); } catch (e) { mu = e.message; }
    C.ok('the money preset leaves a calendar with no states alone', mu === null && mq === null, mu);
    const fw = M.empty('f', 'f'); fw.items.i = { id: 'i', name: 'I', alts: { members: [], pref: 'item:gone' } };
    const br = M.broken(fw)[0], fx = M.fixRef(fw, br, null);
    C.ok('repairing a reference sets what is given', fx.ok && fw.items.i.alts.pref === null && M.broken(fw).length === 0); }

  /* phase 5 (1.8.109): the atlas evaluator (eval) has no || fill-ins. What is missing is left out: a number that is not there
     is no number (not 0), a repeat every N days without N stays on its start date, a ledger with no opening has no balance,
     a formula whose inputs are missing writes nothing for that item and drops its earlier result, a pass with no error says none */
  { const raw = (W.__blocks.find(b => b.key === 'eval') || {}).code || '';
    const d = raw.match(/\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/g);
    C.ok('eval has no || fill-ins (null, a number, an empty list, record or text)', raw.length > 0 && !d, d && d.slice(0, 6).join(' '));
    const E = W.JAtlasEval, M = W.JAtlasModel;
    const ev = E.occurrences({ values: { date: '2026-11-03', repeat: 'every' } }, '2026-11');
    C.ok('a repeat every N days without N stays on its start date', JSON.stringify(ev) === JSON.stringify(['2026-11-03']), JSON.stringify(ev));
    const e2 = E.occurrences({ values: { date: '2026-11-03', repeat: 'every', every: 10 } }, '2026-11');
    C.ok('a repeat every 10 days still repeats', JSON.stringify(e2) === JSON.stringify(['2026-11-03', '2026-11-13', '2026-11-23']), JSON.stringify(e2));
    const safe = f => { try { return f(); } catch (e) { return 'threw: ' + e.message; } };
    C.ok('an item with nothing to read has no occurrences or charges, and no month has no days', safe(() => E.occurrences(undefined, '2026-11').length === 0 && Object.keys(E.charges(null, '2026-11')).length === 0 && E.monthDays(undefined).length === 0) === true);
    const w = M.empty('e', 'e'); const T = M.calendarTemplate(w, 'Cal', '2026-11');
    const cal = Object.keys(w.components).find(k => w.components[k].view && w.components[k].view.layout === 'calendar');
    w.items.p = { id: 'p', name: 'Pay', values: { date: '2026-11-05', repeat: 'once', amount: 100, flow: 'in', charge: 'per' } }; w.components[cal].items = ['item:p'];
    const L0 = E.ledger(w, 'comp:' + cal), L1 = E.ledger(w, 'comp:' + cal, 50);
    C.ok('a ledger with no opening has its flows but no balance, minimum or end', L0.flows['2026-11-05'] === 100 && Object.keys(L0.values).length === 0 && !('min' in L0) && !('end' in L0), JSON.stringify([L0.min, L0.end]));
    C.ok('a ledger with an opening has its balances', L1.values['2026-11-05'] === 150 && L1.end === 150);
    C.ok('a blueprint that is missing, or run with no context, does nothing', E.evalBlueprint(w, 'nope', {}).error === 'missing' && E.evalBlueprint(w, Object.keys(w.blueprints)[0] || 'nope').writes.length === 0);
    const fw = M.empty('f', 'f'); fw.components.g = { id: 'g', name: 'G', items: ['item:a', 'item:b'] };
    fw.items.a = { id: 'a', name: 'A', values: { hours: 3 }, state: { calc: 99 } }; fw.items.b = { id: 'b', name: 'B', values: {}, state: { calc: 99 } };
    fw.blueprints.f = { id: 'f', name: 'F', nodes: [{ id: 'n1', type: 'formula', p: { comp: 'comp:g', expr: 'hours * 2', out: 'calc' } }], wires: [] };
    const c = E.computePass(fw, 'all', [], []), r = c.results.find(x => x.bp === 'f');
    C.ok('a pass with no error says none (no error: null)', r && !('error' in r));
    E.apply(fw, c);
    C.ok('a formula whose input is missing writes nothing for that item and drops its earlier result', fw.items.a.state.calc === 6 && !('calc' in fw.items.b.state), JSON.stringify([fw.items.a.state, fw.items.b.state]));
    const vw = M.empty('v', 'v'); vw.components.g = { id: 'g', name: 'G', items: ['item:s'] };
    vw.items.s = { id: 's', name: 'S', values: {}, state: { pick: 'item:o' } }; vw.items.o = { id: 'o', name: 'O', values: { hours: 4 } };
    vw.blueprints.v = { id: 'v', name: 'V', nodes: [{ id: 'f', type: 'formula', p: { comp: 'comp:g', expr: "via('pick','hours')+via('simPick','hours')", out: 'th' } }], wires: [] };
    const vc = E.computePass(vw, 'all', [], []); E.apply(vw, vc);
    C.ok('via of no link reads as 0, so a sum over pick and simPick has the one that is there', vw.items.s.state.th === 4, JSON.stringify(vw.items.s.state));
    const rw = M.empty('r', 'r'); rw.items.x = { id: 'x', name: 'X', values: {}, state: {} };
    rw.items.y = { id: 'y', name: 'Y', values: { n: 5 }, state: {} };
    rw.blueprints.k = { id: 'k', name: 'K', nodes: [{ id: 'i', type: 'item', p: { item: 'item:x', field: 'n' } }, { id: 'm', type: 'math', p: { op: 'add' } }, { id: 'c', type: 'math', p: { op: 'const', value: 1 } }, { id: 't', type: 'item', p: { item: 'item:y', field: 'n' } }],
      wires: [{ from: ['i', 'value'], to: ['m', 'a'] }, { from: ['c', 'out'], to: ['m', 'b'] }, { from: ['m', 'out'], to: ['t', 'add'] }] };
    const rr = E.evalBlueprint(rw, 'k', {});
    C.ok('math on a number that is not there gives no output, so nothing is added', !rr.error && rr.writes.length === 0, JSON.stringify(rr)); }

  /* phase 5 (1.8.110): the atlas evaluator has no || text fill-ins either. A name that is not given is not made up: an item with
     no charge (or another one) moves no money, math or a condition with no op gives nothing, a condition's missing then or else
     leaves the state out, a formula with no out or a sum with no field writes no total, a days node with no measure counts
     nothing, a walk or an item node with a field not named is left out */
  { const raw = (W.__blocks.find(b => b.key === 'eval') || {}).code || '';
    const d = raw.match(/(^|[^'"\s])\s*\|\|\s*('[^'\n]*'|"[^"\n]*")/gm); /* not the parser's own '||' token */
    C.ok('eval has no || text fill-ins', raw.length > 0 && !d, d && d.slice(0, 6).join(' '));
    const E = W.JAtlasEval, M = W.JAtlasModel;
    const ch = c => JSON.stringify(E.charges({ values: Object.assign({ date: '2026-11-05', repeat: 'once', amount: 100, flow: 'in' }, c === undefined ? {} : { charge: c }) }, '2026-11'));
    C.ok('an item with no charge, or one that is not per, each, first or last, moves no money', ch() === '{}' && ch('weekly') === '{}', ch() + ' ' + ch('weekly'));
    C.ok('an item charged per, each, first or last still moves its money', ['per', 'each', 'first', 'last'].every(c => ch(c) === '{"2026-11-05":100}'), ['per', 'each', 'first', 'last'].map(ch).join(' '));
    const bw = () => { const w = M.empty('b', 'b'); w.items.x = { id: 'x', name: 'X', values: { n: 5, initial: 1000, asOf: '2026-11-01', apr: 12, payDay: 1, cashPay: 100, terms0: 12 }, state: {} };
      w.items.y = { id: 'y', name: 'Y', values: { n: 1 }, state: {} }; w.components.g = { id: 'g', name: 'G', items: ['item:x'] }; return w; };
    const run = (nodes, wires) => { const w = bw(); w.blueprints.k = { id: 'k', name: 'K', nodes, wires }; return E.evalBlueprint(w, 'k', {}); };
    const sink = () => ({ id: 't', type: 'item', p: { item: 'item:y', field: 'n' } });
    const r1 = run([{ id: 'm', type: 'math', p: { value: 1 } }, sink()], [{ from: ['m', 'out'], to: ['t', 'add'] }]);
    C.ok('math with no op gives no output', !r1.error && r1.writes.length === 0, JSON.stringify(r1.writes));
    const r2 = run([{ id: 'i', type: 'item', p: { item: 'item:x', field: 'n' } }, { id: 'c', type: 'condition', p: { value: 1, then: 'busy' } }, sink()],
      [{ from: ['i', 'value'], to: ['c', 'a'] }, { from: ['c', 'state'], to: ['t', 'state'] }]);
    C.ok('a condition with no op is false, and with no else its state is left out', !r2.error && r2.writes.length === 0, JSON.stringify(r2.writes));
    const r3 = run([{ id: 'i', type: 'item', p: { item: 'item:x', field: 'n' } }, { id: 'c', type: 'condition', p: { op: '>', value: 9, then: 'busy' } }, sink()],
      [{ from: ['i', 'value'], to: ['c', 'a'] }, { from: ['c', 'state'], to: ['t', 'state'] }]);
    const r4 = run([{ id: 'i', type: 'item', p: { item: 'item:x', field: 'n' } }, { id: 'c', type: 'condition', p: { op: '>', value: 1, then: 'busy' } }, sink()],
      [{ from: ['i', 'value'], to: ['c', 'a'] }, { from: ['c', 'state'], to: ['t', 'state'] }]);
    C.ok('a false condition with no else writes no state, and a true one writes its then', r3.writes.length === 0 && r4.writes.length === 1 && r4.writes[0].v === 'busy', JSON.stringify([r3.writes, r4.writes.map(x => x.v)]));
    const r5 = run([{ id: 'f', type: 'formula', p: { comp: 'comp:g', expr: 'n * 2' } }], []);
    const r6 = run([{ id: 'f', type: 'formula', p: { comp: 'comp:g', out: 'calc' } }], []);
    C.ok('a formula with no out, or no expression, writes nothing', r5.writes.length === 0 && r6.writes.length === 0, JSON.stringify([r5.writes, r6.writes]));
    const r7 = run([{ id: 's', type: 'sum', p: { comp: 'comp:g' } }, sink()], [{ from: ['s', 'total'], to: ['t', 'set'] }]);
    const r8 = run([{ id: 's', type: 'sum', p: { comp: 'comp:g' } }, sink()], [{ from: ['s', 'count'], to: ['t', 'set'] }]);
    C.ok('a sum with no field has a count and no total', r7.writes.length === 0 && r8.writes.length === 1 && r8.writes[0].v === 1, JSON.stringify([r7.writes, r8.writes.map(x => x.v)]));
    const r9 = run([{ id: 'k', type: 'walk', p: { comp: 'comp:g' } }], []);
    const r10 = run([{ id: 'k', type: 'walk', p: { comp: 'comp:g', start: 'initial', from: 'asOf', rate: 'apr', day: 'payDay', pay: 'cashPay', count: 'terms0' } }], []);
    C.ok('a walk that does not name each field it reads is left out; one that names them still walks', r9.writes.length === 0 && r10.writes.length === 4, JSON.stringify([r9.writes.length, r10.writes.length]));
    const r11 = run([{ id: 'i', type: 'item', p: { item: 'item:x' } }, sink()], [{ from: ['i', 'value'], to: ['t', 'set'] }]);
    C.ok('an item node with no field reads nothing', r11.writes.length === 0, JSON.stringify(r11.writes));
    const dw = M.empty('dd', 'dd'); M.calendarTemplate(dw, 'Cal', '2026-11'); const dc = Object.keys(dw.components).find(k => dw.components[k].view && dw.components[k].view.layout === 'calendar');
    dw.items.p = { id: 'p', name: 'P', values: { date: '2026-11-05', repeat: 'once' } }; dw.components[dc].items = ['item:p'];
    const sumOf = m => Object.values(m).reduce((t, v) => t + v, 0);
    C.ok('a days node with no measure counts nothing; with count it counts', sumOf(E.dayMap(dw, 'comp:' + dc)) === 0 && sumOf(E.dayMap(dw, 'comp:' + dc, 'count')) === 1);
    dw.components.z = { id: 'z', name: 'Z', items: [] }; dw.blueprints.s = { id: 's', name: 'S', nodes: [{ id: 'c', type: 'condition', p: { op: '>', else: 'calm' } }, { id: 'v', type: 'view', p: { comp: 'comp:z' } }], wires: [{ from: ['c', 'state'], to: ['v', 'style'] }] };
    C.ok('the states a view can show leave out a then that is not given', JSON.stringify(E.stateNames(dw, 'comp:z')) === '["calm"]', JSON.stringify(E.stateNames(dw, 'comp:z'))); }

  /* phase 5 (1.8.111): the shared views code hides no fault. exp7-vm and exp7-views have no catch; views-host's only catches are
     the runtime's fail points (a timer, action or event step that throws fails alone and is recorded in views.runtime) and
     starting a view's runtime (recorded in views.draw, the view left out). try ... finally, which hides nothing, stays. */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '';
    const vm = blk('exp7-vm'), ev = blk('exp7-views'), vh = blk('views-host');
    C.ok('exp7-vm and exp7-views have no catch', vm.length > 0 && ev.length > 0 && !/\bcatch\s*\(/.test(vm) && !/\bcatch\s*\(/.test(ev), ((vm + ev).match(/.{0,50}\bcatch\s*\(.{0,40}/) || [''])[0]);
    const cs = [...vh.matchAll(/\bcatch\s*\(\s*\w+\s*\)\s*\{([^}]*)\}/g)].map(m => m[1].trim());
    C.ok('views-host catches only to record a fault (rerr or fail)', cs.length === 4 && cs.every(b => /^(rerr|fail)\(/.test(b)), JSON.stringify(cs));
    const EV = W.Exp7Views, J = W.JVS || (W.JVS = {}); let order = [];
    J.__t111 = { sess: { dispose() { order.push('sess'); } }, view: { dispose() { order.push('view'); throw new Error('view dispose broke'); } } };
    let threw = null; try { EV.dispose('__t111'); } catch (e) { threw = e.message; }
    C.ok('a view whose dispose throws is not hidden: the fault shows', threw === 'view dispose broke' && order.join() === 'sess,view', JSON.stringify([threw, order]));
    delete J.__t111;
    C.ok('the runtime records a step that throws (views.runtime)', /context:'views\.runtime'/.test(vh) && /const rerr=m=>\{ S\.errs\.push\(m\); window\.Exp7Fail\.record\(/.test(vh)); }

  /* phase 5 (1.8.112): the scoring path (jfactor's scoring part, jf-engine, exp7-rank) fills in no values, and jfactor's planner
     is out of Exp7 (nothing had run it since 1.8.33). A kernel row whose x, y, xMax or yMax isn't a number scores NaN, and
     rank() leaves that one alternative out; the rest rank as before. */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '';
    const fillNum = /\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/, fillText = /(^|[^'"\s])\s*\|\|\s*('[^'\n]*'|"[^"\n]*")/m;
    const sp = ['jfactor', 'jf-engine', 'exp7-rank'].map(k => [k, blk(k)]);
    C.ok('jfactor, jf-engine and exp7-rank fill in no values', sp.every(([, c]) => c.length > 0 && !fillNum.test(c) && !fillText.test(c)), sp.filter(([, c]) => fillNum.test(c) || fillText.test(c)).map(([k]) => k).join());
    const jf = blk('jfactor');
    C.ok('jfactor\'s planner is out (no Frame, workers, Joy, JGroup, JWorld or field kernel)', !/class (Joy|JAction|JGroup|JBlueprint|JWorld|Quota)\b/.test(jf) && !/JFExp6(Frame|Workers)/.test(jf) && !/fieldBest|allocFieldArena/.test(jf) && W.JFExp6Frame === undefined && W.JFExp6Workers === undefined);
    const SM = W.JFExp6SIMD, row = { methodId: 2, x: 3, y: 2, xMax: 10, yMax: 5, scale: 0, skip: false };
    C.ok('jfactor\'s scoring stays: a full row scores as the row function says', typeof SM.scoreSync === 'function' && SM.scoreSyncJs([row])[0] === SM.scoreRow(2, 3, 2, 10, 5, 0) && SM.fieldBest === undefined);
    const R = W.Exp7Rank, sc = R.jfactorRows([{ x: 3, y: 2, xMax: 10, yMax: 5 }, { y: 2, xMax: 10, yMax: 5 }]), rk = R.rank(['a', 'b'], sc);
    C.ok('a kernel row missing x scores NaN and rank leaves only that one out', Number.isFinite(sc[0]) && Number.isNaN(sc[1]) && rk.length === 1 && rk[0].ref === 'a', JSON.stringify([...sc]));
    C.ok('JFEngine takes no init options; the time limits are set in one place', /function init\(\) \{/.test(blk('jf-engine')) && /gpuTimeoutMs: 4000, probeTimeoutMs: 3000/.test(blk('jf-engine'))); }
  /* phase 5 (1.8.113): the view runtime (runtime-factory) fills in no values. It keeps only what the views reach (compAct month,
     new, sort, filter, tocal; event; tick); the HTML-era page listeners and actions are out. A step whose part is missing (a
     component's state, view or items, a joy's number) is left out and the atlas stays as it was; the rest carries on. */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '';
    const fillNum = /\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/, fillText = /(^|[^'"\s])\s*\|\|\s*('[^'\n]*'|"[^"\n]*")/m;
    const rf = blk('runtime-factory');
    C.ok('runtime-factory fills in no values', rf.length > 0 && !fillNum.test(rf) && !fillText.test(rf));
    const M = W.JAtlasModel, mk = atlas => { const app = { innerHTML: '' }, q = []; let ls = 0;
      const fd = { getElementById: id => id === 'ja-atlas' ? { textContent: JSON.stringify(atlas) } : id === 'app' ? app : null, addEventListener() { ls++; } };
      const fw = { JAtlasModel: M, JAtlasEval: W.JAtlasEval }; W.JA_RUNTIME_FACTORY(fw, fd, f => { q.push(f); return 0; }, () => 0, undefined);
      return { J: fw.JAtlas, A: fw.JAtlas.atlas, ls, flush: () => { let n = 0; while (q.length && n++ < 50) q.shift()(); } }; };
    /* a step that throws is a failed check here, not a crash of the layer */
    const act = (R, comp, a, v) => { const at = { 'data-comp': comp, 'data-ja-act': a, 'data-v': v == null ? null : String(v) }; try { R.J.compAct({ getAttribute: k => k in at ? at[k] : null }); return null; } catch (e) { return e; } };
    const w = M.empty('rt', 'RT'), cr = M.newComponent(w, 'Board'), cid = M.parse(cr).id, bare = M.newComponent(w, 'Bare'), bid = M.parse(bare).id;
    delete w.components[bid].state; delete w.components[bid].items; delete w.components[bid].view;
    const R = mk(w);
    C.ok('the runtime adds no page listeners and keeps only the views\' entry points', R.ls === 0 && typeof R.J.compAct === 'function' && typeof R.J.event === 'function' && R.J.dayClick === undefined && R.J.pickAlt === undefined && !/dragRows|padKey|altReq|data-ja-act'\)\)/.test(rf));
    act(R, cid, 'sort'); act(R, cid, 'filter');
    C.ok('sort and filter step from the Board\'s start (name, all)', R.A.components[cid].state.sort === 'date' && R.A.components[cid].state.filter === 'unscheduled');
    const n0 = Object.keys(R.A.items).length; const thrown = [act(R, bid, 'sort'), act(R, bid, 'filter'), act(R, bid, 'new'), act(R, bid, 'month', 1)].filter(Boolean);
    C.ok('a component with no state, items or view: sort, filter, new and month are left out and nothing is filled in', thrown.length === 0 && !('state' in R.A.components[bid]) && !('items' in R.A.components[bid]) && !('view' in R.A.components[bid]) && Object.keys(R.A.items).length === n0);
    act(R, cid, 'new'); act(R, 'comp:none', 'new');
    C.ok('new adds an item to a component with an items list; an unknown component is left out', R.A.components[cid].items.length === 1 && Object.keys(R.A.items).length === n0 + 1);
    const wt = M.empty('tk', 'TK'); wt.joys.clock = { id: 'clock', name: 'Clock' }; const RT = mk(wt); RT.J.tick();
    wt.joys.clock.value = 3; const RT2 = mk(wt); RT2.J.tick();
    C.ok('the clock joy with no number does not tick; with a number it counts up by one', !('value' in RT.A.joys.clock) && RT2.A.joys.clock.value === 4);
    const R3 = mk(w); R3.J.event('click', cr, 'item:x');
    const evs = [], orig = W.JAtlasEval.pass; W.JAtlasEval.pass = function (w2, s) { evs.push.apply(evs, s.events); return orig.apply(this, arguments); }; try { R3.flush(); } finally { W.JAtlasEval.pass = orig; }
    C.ok('an event with no target carries none', evs.length >= 1 && evs.every(e => !('target' in e)), JSON.stringify(evs)); }

  /* phase 5 (1.8.114): the button states script (jrviews-ux-states) fills in no values. It only moves a design node that carries a
     pose (n.pose { kind: 'free', rest } and a hit box); a node whose pose is missing a part does not move and the rest carry on.
     Its HTML-era layout pass (state stamps, washes, rings, inset light, glass, ground shadows), which nothing reached since 1.8.39,
     is out. */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '';
    const fillNum = /\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/, fillText = /(^|[^'"\s])\s*\|\|\s*('[^'\n]*'|"[^"\n]*")/m;
    const ux = blk('jrviews-ux-states'), JV = W.JRViews, EV = W.JRender.EV;
    C.ok('jrviews-ux-states fills in no values', ux.length > 0 && !fillNum.test(ux) && !fillText.test(ux));
    C.ok('the HTML layout pass is out: JRViews.layout is not wrapped and no state stamps, washes, rings, light or ground ids are kept',
      !/V\.layout\s*=/.test(ux) && !/catch\s*\(/.test(ux) && ['uxStampTree', 'uxInferState', 'uxStateOf', 'uxScaleHit', 'UX_WASH', 'UX_RING', 'UX_LIGHT', 'uxPenumbra', 'uxContrast', 'uxPhotoDecision'].every(k => JV[k] === undefined)
      && !/groundIdIn|glassRead|penumbraStrips|stampTree|dropFill/.test(ux));
    const hit = [10, 20, 100, 40], full = { key: 'full', id: 1, hit: hit.slice(), pose: { kind: 'free', rest: 0 } };
    const parts = [['no rest', { key: 'a', id: 2, hit: hit.slice(), pose: { kind: 'free' } }], ['a rest that is text', { key: 'b', id: 3, hit: hit.slice(), pose: { kind: 'free', rest: '0' } }],
      ['an HTML pose kind', { key: 'c', id: 4, hit: hit.slice(), pose: { kind: 'day', rest: 0 } }], ['no hit box', { key: 'd', id: 5, pose: { kind: 'free', rest: 0 } }],
      ['a hit box with a gap', { key: 'e', id: 6, hit: [10, null, 100, 40], pose: { kind: 'free', rest: 0 } }]];
    C.ok('a full pose is read; a pose missing a part is not', typeof JV.uxPoseOf === 'function' && JV.uxPoseOf(full) === full.pose && parts.every(([, n]) => JV.uxPoseOf(n) === null), parts.filter(([, n]) => typeof JV.uxPoseOf === 'function' && JV.uxPoseOf(n) !== null).map(([k]) => k).join());
    const view = new JV.View(), log = [], nodes = [full].concat(parts.map(([, n]) => n));
    view.s = { h: 1, dragThreshold() {}, patch() {} }; view.r = { draw() {} }; view.L = { nodes }; view.byId = new Map(nodes.map(n => [n.id, n]));
    view._uxPose = function (n, scale, lift) { log.push([n.key, arguments.length, scale, lift]); }; view.wire();
    let threw = null; try { nodes.forEach(n => [EV.ENTER, EV.DOWN, EV.UP, EV.LEAVE].forEach(kind => view.s.onevent({ kind, id: n.id }))); } catch (e) { threw = e; }
    C.ok('a node whose pose is missing a part does not move; a full pose rises, sinks and comes back, and a pose carries no colour', !threw && JSON.stringify(log) === JSON.stringify([['full', 4, 1, JV.UX_LIFT.hover], ['full', 4, JV.UX_GEO.pressed.scale, 0], ['full', 4, 1, JV.UX_LIFT.hover], ['full', 4, 1, 0]]), threw ? String(threw) : JSON.stringify(log));
    const v2 = new JV.View(), patches = []; v2.s = { patch(p) { patches.push(p); } }; v2.r = { draw() {} };
    const n0 = { id: 9, hit: hit.slice(), pose: { kind: 'free', rest: 0 } };
    try { v2._uxPose(n0, 0, 0, 0); } catch (e) { threw = e; }
    C.ok('a pose takes its scale and lift as given (a scale of 0 stays 0) and patches only the transform', !threw && n0._uxScale === 0 && n0._uxLift === 0 && patches.length === 1, JSON.stringify([n0._uxScale, n0._uxLift, patches.length]));
    const pm = typeof JV.uxPoseMatrix === 'function' ? JV.uxPoseMatrix(n0, 1, 2).m : null;
    C.ok('the pose turns about the hit box\'s centre and rises by its lift', !!pm && pm[0] === 1 && pm[4] === 0 && pm[5] === -2, JSON.stringify(pm)); }
  /* phase 5 (1.8.115): the blueprint graphs (jbp, JBlueprint) fill in no values. A value that is not a number, an input with no
     wire, a joy with no reader and a missing divisor give no number (NaN), so that item's score is NaN and ranking leaves that one
     alternative out. Division by zero still gives 0. A node or edge that is not whole is left out of the graph. */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '';
    const fillNum = /\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/, fillText = /(^|[^'"\s])\s*\|\|\s*('[^'\n]*'|"[^"\n]*")/m;
    const jb = blk('jbp'), B = W.JBlueprint, F = [{ id: 'a' }, { id: 'x' }];
    C.ok('jbp fills in no values', jb.length > 0 && !fillNum.test(jb) && !fillText.test(jb));
    const nd = (id, type, p) => p ? { id, type, x: 0, y: 0, p } : { id, type, x: 0, y: 0 }, ed = (a, b, port) => ({ from: [a, 'out'], to: [b, port] });
    const g1 = { version: 1, nodes: [nd('v', 'item.value', { field: 'a' }), nd('c', 'data.const', { value: 1 }), nd('s', 'op.add'), nd('o', 'score.out')], edges: [ed('v', 's', 'a'), ed('c', 's', 'b'), ed('s', 'o', 'in')] };
    const c1 = B.compile(g1, F), s1 = c1.ok ? [c1.score({ a: 2 }), c1.score({}), c1.score({ a: '' }), c1.score({ a: null })] : [];
    C.ok('an item missing a field, or holding no number in it, scores no number; a full item scores as before', s1[0] === 3 && s1.slice(1).every(Number.isNaN), JSON.stringify(s1.map(String)));
    const g2 = { version: 1, nodes: [nd('v', 'item.value', { field: 'a' }), nd('s', 'op.add'), nd('o', 'score.out')], edges: [ed('v', 's', 'a'), ed('s', 'o', 'in')] }, c2 = B.compile(g2, F);
    C.ok('an input with no wire gives no number', c2.ok && Number.isNaN(c2.score({ a: 2 })), String(c2.ok && c2.score({ a: 2 })));
    const div = b => { const g = { version: 1, nodes: [nd('v', 'item.value', { field: 'a' }), nd('w', 'item.value', { field: 'x' }), nd('d', 'op.div'), nd('o', 'score.out')], edges: [ed('v', 'd', 'a'), ed('w', 'd', 'b'), ed('d', 'o', 'in')] }; const c = B.compile(g, F); return c.ok ? c.score({ a: 6, x: b }) : 'bad'; };
    C.ok('division by zero still gives 0; a missing divisor gives no number', div(3) === 2 && div(0) === 0 && Number.isNaN(div(undefined)), JSON.stringify([div(3), div(0), String(div(undefined))]));
    const g3 = { version: 1, nodes: [nd('j', 'joy.value', { joy: 'comfort' }), nd('o', 'score.out')], edges: [ed('j', 'o', 'in')] }, c3 = B.compile(g3, F, { joys: { comfort: {} } });
    C.ok('a joy with no reader gives no number', c3.ok && Number.isNaN(c3.score({ a: 1 })) && c3.score({ a: 1 }, { joy: () => 4 }) === 4);
    let thrown = null, c4 = null; try { c4 = B.compile({ version: 1, nodes: [null, 7, nd('o', 'score.out')], edges: [null, { from: 'x' }] }, F); } catch (e) { thrown = e; }
    C.ok('a node or edge that is not whole is left out of the graph, and the graph says what is missing', !thrown && c4 && c4.ok === false && c4.errors.join() === 'score.out is not connected', thrown ? String(thrown) : JSON.stringify(c4 && c4.errors));
    const gj = { version: 1, nodes: [nd('x', 'item.value', { field: 'x' }), nd('y', 'data.const', { value: 2 }), nd('xm', 'data.const', { value: 10 }), nd('ym', 'data.const', { value: 5 }), nd('j', 'jfactor.call'), nd('o', 'score.out')],
      edges: [ed('x', 'j', 'x'), ed('y', 'j', 'y'), ed('xm', 'j', 'xMax'), ed('ym', 'j', 'yMax'), ed('j', 'o', 'in')] }, cj = B.compile(gj, F), sb = cj.ok ? cj.scoreBatch([{ x: 3 }, {}, { x: 4 }]) : [];
    C.ok('in a batch, only the item missing a jfactor input scores no number', sb.length === 3 && Number.isFinite(sb[0]) && Number.isNaN(sb[1]) && Number.isFinite(sb[2]) && sb[0] === cj.score({ x: 3 }), JSON.stringify(Array.from(sb, String))); }
  /* phase 5 (1.8.116): the motion scripts (slab-config, motion-config) fill in no values and hide no faults; a scroll position that is
     not a number leaves the slab band out. (1.8.117 took out the JMotion state class and gpu-motion, which 1.8.116 also checked.) */
  { const blk = k => (W.__blocks.find(b => b.key === k) || {}).code || '';
    const fillNum = /\|\|\s*(null|undefined|true|false|\{[^{}]*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/, fillText = /(^|[^'"\s])\s*\|\|\s*('[^'\n]*'|"[^"\n]*")/m;
    const MK = ['slab-config', 'motion-config'], ms = MK.map(blk);
    C.ok('the motion scripts fill in no values and hide no faults', ms.every(c => c.length > 0 && !fillNum.test(c) && !fillText.test(c) && !/catch\s*\(/.test(c)),
      JSON.stringify(MK.filter((k, i) => !ms[i] || fillNum.test(ms[i]) || fillText.test(ms[i]) || /catch\s*\(/.test(ms[i]))));
    const Sl = W.Exp7Slabs.Slabs, sb = Object.create(Sl.prototype);
    const band = y => { sb.view = { L: { VH: 100 } }; sb.scene = { scrollPos: () => [0, y] }; return sb.band(); };
    C.ok('a scroll position that is not a number leaves the slab band out; a number gives the band as before', band(NaN) === null && band(undefined) === null && JSON.stringify(band(50)) === '[-50,250]', JSON.stringify([band(NaN), band(50)])); }
  /* phase 5 (1.8.117): the motion code nothing in the app reached is out, on Matthew's "Unused motion code" (2026-11-22). The JMotion
     state class (no view record binds nodes to states, so none was made) and gpu-motion (it stepped only that class and overlay views,
     and no view has either) are gone; motion-config holds only motion settings, without the depth, drift, pointer shift and lighting ones
     (Matthew, 2026-11-22: "Remove those too"). */
  { const blk = k => W.__blocks.find(b => b.key === k), mc = blk('motion-config'), Jr = W.JRender, VP = W.JRViews.View.prototype, M = W.EXP7_MOTION_CONFIG;
    C.ok('there is no gpu-motion script and no Exp7Motion', !blk('gpu-motion') && W.Exp7Motion === undefined, JSON.stringify([!!blk('gpu-motion'), typeof W.Exp7Motion]));
    C.ok('JRender.ViewStates is JRender\'s own class again, with no JMotion edge table beside it', Jr.ViewStates.name === 'ViewStates' && Jr.MotionEdges === undefined, Jr.ViewStates.name);
    const code = mc ? mc.code.replace(/\/\*[\s\S]*?\*\//g, '').trim() : '';
    C.ok('motion-config holds only the motion settings', /^window\.EXP7_MOTION_CONFIG=\{[^\n]*\};?$/.test(code), code.slice(0, 80) + ' ... ' + code.length);
    C.ok('the depth, drift, pointer shift and lighting settings only the state class read are gone', !!M && ['parallax', 'integration', 'tiger', 'lighting_source'].every(k => !(k in M)), JSON.stringify(M ? Object.keys(M) : null));
    C.ok('the settings exp7-vm reads are all still there', !!M && !!M.element && Array.isArray(M.transitions) && M.transitions.length > 0 && !!M.element.hover && !!M.element.pressed);
    C.ok('the views\' wire, show and setOverlays carry no motion wrapper', !/_vs\b|_motionKick/.test(String(VP.wire)) && !/_motionInput/.test(String(VP.show)) && !/syncOverlays|kick\(/.test(String(VP.setOverlays)));
    C.ok('the slab parity check stops and restarts no other motion', !/_vsRaf|_motionKick/.test(String(W.Exp7Slabs.verify))); }
  /* phase 5 (1.8.118): the motion settings nothing read are out, on Matthew's "Remove those too" (2026-11-22): the easing curves, the
     app states and their transitions, and the motion rules. EXP7_MOTION_CONFIG keeps the element poses and the state table. */
  { const M = W.EXP7_MOTION_CONFIG, keys = M ? Object.keys(M) : [];
    C.ok('the motion settings nothing read are gone', !!M && ['easing', 'app', 'app_transitions', 'rules'].every(k => !(k in M)), JSON.stringify(keys));
    C.ok('the motion settings hold only the version, the element poses and the state table', JSON.stringify(keys) === '["version","element","transitions"]', JSON.stringify(keys));
    const hov = M && M.element && M.element.hover, pr = M && M.element && M.element.pressed, row = M && Array.isArray(M.transitions) && M.transitions.find(t => t.from === 'idle' && t.to === 'hover');
    C.ok('the hover lift, press scale and timings the view model reads are as before', !!hov && hov.lift === 2 && !!pr && pr.scale === 0.985 && !!row && row.ms === 120, JSON.stringify([hov && hov.lift, pr && pr.scale, row && row.ms])); }
  /* phase 5 (1.8.119): art may be filled and stroked with gradients (docs/design-system.md 7.3), on Matthew's "continue all of
     them" (2026-11-22): linear and radial, pad, repeat or reflect, stops with opacity. A gradient is placed with the art and drawn
     as a JRender paint; a malformed one is refused (ART_INVALID); text over one keeps its contrast at every stop. */
  { const A = W.Exp7Art, Jr = W.JRender;
    const lin = { gradient: 'linear', spread: 'pad', p: [0, 0, 100, 0], stops: [[0, '#FFFFFF', 1], [1, { token: 'wash' }, 0.5]] };
    const rad = { gradient: 'radial', spread: 'reflect', p: [0, 0, 0, 0, 0, 4], stops: [[0, '#112233', 1], [0.5, '#445566', 1], [1, '#778899', 0]] };
    const piece = (fill, stroke) => ({ component: 'LinkRow', slot: 'link.background', fit: 'stretch', viewBox: [0, 0, 100, 20], supports: { w: [100, 1000], h: [20, 200] },
      variants: { plain: { idle: [['rect', 0, 0, 100, 20, fill], ['stroke', [['M', 2, 10], ['L', 98, 10]], stroke, { width: 2, join: 'miter', cap: 'butt', miterLimit: 10 }]], hover: '=idle', pressed: '=idle', focus: '=idle' } },
      motion: { loop: null, transitions: 'state-table' }, references: [] });
    const chk = p => attempt(W, 'test.art.gradient', () => A.check(p));
    const ok = chk(piece(lin, rad));
    C.ok('a piece filled with a linear gradient and stroked with a radial one passes the art check', !ok.failed, JSON.stringify(ok.records));
    const bad = [['an unknown kind', Object.assign({}, lin, { gradient: 'conic' })], ['one stop', Object.assign({}, lin, { stops: [[0, '#FFFFFF', 1]] })],
      ['stops going down', Object.assign({}, lin, { stops: [[0.6, '#FFFFFF', 1], [0.2, '#000000', 1]] })], ['an opacity above 1', Object.assign({}, lin, { stops: [[0, '#FFFFFF', 1.5], [1, '#000000', 1]] })],
      ['a stop colour that is no colour', Object.assign({}, lin, { stops: [[0, 'white', 1], [1, '#000000', 1]] })], ['a spread it does not know', Object.assign({}, lin, { spread: 'mirror' })],
      ['a radial with no radius', Object.assign({}, rad, { p: [0, 0, 0, 0, 0, 0] })], ['points missing', Object.assign({}, lin, { p: [0, 0, 100] })], ['a field it does not know', Object.assign({ extra: 1 }, lin)]];
    bad.forEach(b => { const r = chk(piece(b[1], rad)); C.ok('a gradient with ' + b[0] + ' is refused (ART_INVALID)', r.failed && r.records.some(x => x.code === 'ART_INVALID'), JSON.stringify(r.records)); });
    const placed = A.place(piece(lin, rad), piece(lin, rad).variants.plain.idle, [10, 30, 200, 40]), g0 = placed[0][5], g1 = placed[1][2];
    C.ok('a linear gradient is placed with the art: its points stretch with it', g0.gradient === 'linear' && JSON.stringify(g0.p) === JSON.stringify([10, 30, 210, 30]) && g0.stops === lin.stops, JSON.stringify(g0));
    C.ok('a radial gradient\'s centre moves with the art and its radius keeps its size inside what the piece supports', g1.gradient === 'radial' && JSON.stringify(g1.p) === JSON.stringify([10, 30, 0, 10, 30, 4]), JSON.stringify(g1));
    const small = A.place(piece(lin, rad), piece(lin, rad).variants.plain.idle, [0, 0, 5, 5])[1][2];
    C.ok('a radial gradient\'s radius scales evenly when the art shrinks to fit', Math.abs(small.p[5] - 4 * Math.min(5 / 100, 5 / 20)) < 1e-9, JSON.stringify(small.p));
    const fitted = attempt(W, 'test.art.gradient', () => A.fitArt({ app: 'budget', screen: 'test', token: n => n === 'wash' ? '#E0F0EA' : F.FAIL, color: n => n === 'wash' ? Jr.hex('#E0F0EA') : F.FAIL }, piece(lin, rad), 'plain', 'idle', [0, 0, 100, 20], {}));
    const pf = fitted.value && fitted.value[0][5], ps = fitted.value && fitted.value[1][2];
    C.ok('a gradient is drawn as a JRender paint, its stop colours resolved and their opacity multiplied in', !fitted.failed && !!pf && pf.gradient === 1 && pf.kind === 1 && pf.spread === 0 && pf.stops.length === 2 && pf.stops[0][1] === Jr.rgba(255, 255, 255, 255) && pf.stops[1][1] === Jr.rgba(0xE0, 0xF0, 0xEA, 128),
      JSON.stringify(pf) + JSON.stringify(fitted.records));
    C.ok('a radial gradient is drawn as a radial JRender paint with its spread', !!ps && ps.gradient === 1 && ps.kind === 2 && ps.spread === 2 && ps.stops[2][1] === Jr.rgba(0x77, 0x88, 0x99, 0), JSON.stringify(ps));
    const enc = items => { const dl = new Jr.DL(); dl.node(1, 0); W.JRViews.items(dl, { items, hit: null, flags: 0 }); return dl.bytes().length; };
    const solid = (fitted.value || []).map(it => { const o = it.slice(), ci = o[0] === 'stroke' ? 2 : o.length - 1; o[ci] = Jr.rgba(0, 0, 0, 255); return o; });
    C.ok('the placed art encodes to draw-list bytes carrying both paints', !fitted.failed && enc(fitted.value) > enc(solid), JSON.stringify([fitted.value ? enc(fitted.value) : 0, enc(solid)])); }
  /* phase 5 (1.8.120): the tile fit repeats a piece across its slot (docs/design-system.md 7.4). The viewBox is one tile and
     supports is the slot's range; the slot takes the nearest whole number of tiles each way, at least one, and the tiles stretch
     a little so whole tiles fill it exactly, row by row. Art outside what the piece supports shrinks evenly and centres, as
     stretch does. A piece that would make more than 1024 tiles at its largest size is refused (ART_INVALID). */
  { const A = W.Exp7Art, Jr = W.JRender;
    const tg = { gradient: 'linear', spread: 'pad', p: [0, 0, 20, 0], stops: [[0, '#FFFFFF', 1], [1, '#E0F0EA', 1]] };
    const tile = (over) => Object.assign({ component: 'LinkRow', slot: 'link.background', fit: 'tile', viewBox: [0, 0, 20, 20], supports: { w: [40, 1000], h: [20, 200] },
      variants: { plain: { idle: [['rect', 0, 0, 20, 20, tg], ['stroke', [['M', 2, 10], ['L', 18, 10]], '#112233', { width: 2, join: 'miter', cap: 'butt', miterLimit: 10 }]], hover: '=idle', pressed: '=idle', focus: '=idle' } },
      motion: { loop: null, transitions: 'state-table' }, references: [] }, over || {});
    const chk = p => attempt(W, 'test.art.tile', () => A.check(p)), rectOf = it => it ? [it[1], it[2], it[3], it[4]].map(v => Math.round(v * 1000) / 1000) : null;
    const ok = chk(tile());
    C.ok('a tile piece passes the art check', !ok.failed, JSON.stringify(ok.records));
    const pl = A.place(tile(), tile().variants.plain.idle, [10, 30, 200, 40]);
    C.ok('a 200 x 40 slot takes 10 x 2 tiles of 20 x 20, each drawing its two items', pl.length === 40, String(pl.length));
    C.ok('the tiles go row by row from the slot\'s corner: the first at its corner, the second beside it, the last in its far corner',
      JSON.stringify(rectOf(pl[0])) === JSON.stringify([10, 30, 20, 20]) && JSON.stringify(rectOf(pl[2])) === JSON.stringify([30, 30, 20, 20]) && JSON.stringify(rectOf(pl[38])) === JSON.stringify([190, 50, 20, 20]),
      JSON.stringify([rectOf(pl[0]), rectOf(pl[2]), rectOf(pl[38])]));
    const odd = A.place(tile(), tile().variants.plain.idle, [0, 0, 205, 30]);
    C.ok('a slot that is no whole number of tiles takes the nearest (10 x 2 for 205 x 30), stretched to fill it exactly', odd.length === 40 && JSON.stringify(rectOf(odd[0])) === JSON.stringify([0, 0, 20.5, 15]) && JSON.stringify(rectOf(odd[39 - 1])) === JSON.stringify([184.5, 15, 20.5, 15]),
      JSON.stringify([odd.length, rectOf(odd[0]), rectOf(odd[38])]));
    const one = A.place(tile({ supports: { w: [1, 1000], h: [1, 200] } }), tile().variants.plain.idle, [0, 0, 8, 6]);
    C.ok('a slot smaller than one tile still takes one whole tile', one.length === 2 && JSON.stringify(rectOf(one[0])) === JSON.stringify([0, 0, 8, 6]), JSON.stringify([one.length, rectOf(one[0])]));
    const sh = A.place(tile(), tile().variants.plain.idle, [0, 0, 20, 20]);
    C.ok('a slot under what the piece supports draws it at its smallest size (2 tiles), shrunk evenly and centred, strokes thinner too',
      sh.length === 4 && JSON.stringify(rectOf(sh[0])) === JSON.stringify([0, 5, 10, 10]) && JSON.stringify(rectOf(sh[2])) === JSON.stringify([10, 5, 10, 10]) && sh[1][3].width === 1,
      JSON.stringify([sh.length, rectOf(sh[0]), rectOf(sh[2]), sh[1] && sh[1][3]]));
    C.ok('a gradient is placed with each tile: its points move to that tile', !!pl[2] && JSON.stringify(pl[2][5].p) === JSON.stringify([30, 30, 50, 30]) && JSON.stringify(pl[0][5].p) === JSON.stringify([10, 30, 30, 30]), JSON.stringify([pl[0] && pl[0][5].p, pl[2] && pl[2][5].p]));
    const many = chk(tile({ supports: { w: [40, 20000], h: [20, 400] } }));
    C.ok('a tile piece that would make more than 1024 tiles at its largest size is refused (ART_INVALID)', many.failed && many.records.some(x => x.code === 'ART_INVALID' && /1024/.test(x.detail)), JSON.stringify(many.records));
    const spill = chk(tile({ variants: { plain: { idle: [['rect', -2, 0, 24, 20, '#FFFFFF']], hover: '=idle', pressed: '=idle', focus: '=idle' } } }));
    C.ok('a tile whose drawing spills past its viewBox spills out of the slot at its edge and is refused (ART_OUTSIDE)', spill.failed && spill.records.some(x => x.code === 'ART_OUTSIDE'), JSON.stringify(spill.records));
    const fitted = attempt(W, 'test.art.tile', () => A.fitArt({ app: 'budget', screen: 'test', token: () => F.FAIL, color: () => F.FAIL }, tile(), 'plain', 'idle', [0, 0, 100, 20], {}));
    C.ok('fitArt draws every tile with its paints resolved (5 tiles, a JRender paint and a colour each)', !fitted.failed && fitted.value.length === 10 && fitted.value[8][5].gradient === 1 && fitted.value[9][2] === Jr.hex('#112233'),
      JSON.stringify(fitted.records)); }

  /* phase 5 (1.8.121): art can loop (docs/design-system.md 7.5). A piece's motion.loop moves parts of its drawing (sets of item
     indices) about a pivot through keys of [t, dx, dy, s, o], eased between keys, over ms; the last key is the first so it closes.
     draw draws the still phase. Every state at every key time is checked inside the slot, so no frame spills. A player draws the
     frames on a clock, stays still under reduced motion and pauses on a hidden tab; a frame that fails is recorded alone. */
  { const A = W.Exp7Art, Jr = W.JRender, S0 = { app: 'budget', screen: 'test', token: () => F.FAIL, color: () => F.FAIL };
    const keys = [[0, 0, 0, 1, 1], [0.5, 4, 0, 1.5, 0.5], [1, 0, 0, 1, 1]];
    const lp = (loop, over) => Object.assign({ component: 'LinkRow', slot: 'link.background', fit: 'stretch', viewBox: [0, 0, 20, 20], supports: { w: [20, 400], h: [20, 400] },
      variants: { plain: { idle: [['rect', 0, 0, 20, 20, '#FFFFFF'], ['rect', 8, 8, 4, 4, '#112233']], hover: '=idle', pressed: '=idle', focus: '=idle' } },
      motion: { loop: loop === undefined ? { ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: keys }] } : loop, transitions: 'state-table' }, references: [] }, over || {});
    const chk = p => attempt(W, 'test.art.loop', () => A.check(p)), R = it => it ? [it[1], it[2], it[3], it[4]].map(v => Math.round(v * 1000) / 1000) : null, J = x => JSON.stringify(x);
    const loopFns = typeof A.player === 'function' && typeof A.frame === 'function' && typeof A.looping === 'function';
    C.ok('Exp7Art plays loops: looping, frame, player, playView, browser', loopFns && typeof A.playView === 'function' && typeof A.browser === 'function');
    const ok = chk(lp());
    C.ok('a looping piece passes the art check', !ok.failed, J(ok.records));
    const bad = (name, L, re) => { const r = chk(lp(L)); C.ok('a loop is refused (ART_INVALID) when ' + name, r.failed && r.records.some(x => x.code === 'ART_INVALID' && re.test(x.detail)), J(r.records)); };
    bad('it lasts under 100 ms', { ms: 50, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: keys }] }, /ms 50/);
    bad('its still phase is 1 or more', { ms: 1000, still: 1, parts: [{ items: [1], pivot: [10, 10], keys: keys }] }, /still/);
    bad('its last key is not its first', { ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: [[0, 0, 0, 1, 1], [1, 4, 0, 1, 1]] }] }, /does not close/);
    bad('its keys do not start at t 0', { ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: [[0.2, 0, 0, 1, 1], [1, 0, 0, 1, 1]] }] }, /t 0 to t 1/);
    bad('a key scales to 0', { ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: [[0, 0, 0, 1, 1], [0.5, 0, 0, 0, 1], [1, 0, 0, 1, 1]] }] }, /scale 0/);
    bad('an item is in two parts', { ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: keys }, { items: [1], pivot: [0, 0], keys: keys }] }, /two parts/);
    bad('a part names an item the drawing does not have', { ms: 1000, still: 0, parts: [{ items: [5], pivot: [10, 10], keys: keys }] }, /item|items/);
    bad('it has a field it does not know', { ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: keys }], spin: 1 }, /ms, still, parts/);
    { const r = chk(lp({ ms: 1000, still: 0, parts: [{ items: [1], pivot: [10, 10], keys: [[0, 0, 0, 1, 1], [0.5, 10, 0, 1, 1], [1, 0, 0, 1, 1]] }] }));
      C.ok('a loop that moves art out of its viewBox at a key time is refused (ART_OUTSIDE), naming the loop time', r.failed && r.records.some(x => x.code === 'ART_OUTSIDE' && /loop time 0\.5/.test(x.state)), J(r.records)); }
    const fit = (p, rect) => attempt(W, 'test.art.loop', () => A.fitArt(S0, p, 'plain', 'idle', rect, {}));
    const f0 = fit(lp(), [0, 0, 40, 40]), still = fit(lp({ ms: 1000, still: 0.5, parts: [{ items: [1], pivot: [10, 10], keys: keys }] }), [0, 0, 40, 40]);
    C.ok('fitArt draws a loop at its still phase: at still 0 the drawing as it is', !f0.failed && J(R(f0.value[1])) === J([16, 16, 8, 8]) && f0.value[1][5] === Jr.hex('#112233'), J(f0.value && f0.value.map(R)));
    C.ok('at still 0.5 the part is moved 4 right and scaled 1.5 about its pivot, at half opacity, and the rest stays', !still.failed && J(R(still.value[1])) === J([22, 14, 12, 12]) && J(R(still.value[0])) === J([0, 0, 40, 40])
      && still.value[1][5] === (((Jr.hex('#112233') & 0xFFFFFF) | (128 << 24)) >>> 0) && still.value[0][5] === Jr.hex('#FFFFFF'), J(still.value && [R(still.value[1]), (still.value[1][5] >>> 24)]));
    if (loopFns) {
      const node = (key, rect) => { const d = fit(lp(), [0, 0, 40, 40]).value; return { key: key, rest: 'idle', items: d.concat([['rect', 0, 0, 1, 1, 0xFF000000]]), art: [{ slot: 'link.background', variant: 'plain', rect: rect || [0, 0, 40, 40], drawn: { idle: d }, loop: { S: S0, piece: lp(), where: {}, base: { idle: d } } }] }; };
      const n = node('good'), plain = { key: 'plain', rest: 'idle', items: [['rect', 0, 0, 1, 1, 0xFF000000]], art: [{ slot: 's', variant: 'plain', rect: [0, 0, 1, 1], drawn: { idle: [] } }] };
      C.ok('looping tells a node with looping art from one without', A.looping(n) && !A.looping(plain));
      const fr = attempt(W, 'test.art.loop', () => A.frame(n, 'idle', 250));
      C.ok('frame draws the node with its looping slot a quarter in (eased halfway to the middle key) and its other items as they are',
        !fr.failed && fr.value.length === 3 && J(R(fr.value[1])) === J([19, 15, 10, 10]) && (fr.value[1][5] >>> 24) === 191 && J(R(fr.value[2])) === J([0, 0, 1, 1]), J(fr.value && fr.value.map(R)));
      C.ok('frame gives null for a node that does not loop', attempt(W, 'test.art.loop', () => A.frame(plain, 'idle', 250)).value === null);
      /* 1.8.123: a looping node is drawn as a unit whose parts the GPU poses (exp7-jrender #50): its items cut into segs (its own, then
         each run of a part's items, then what follows), each part's pose in pixels from its keys, and the pose of the base is the frame */
      const U = typeof A.unit === 'function' ? A.unit(n) : null, pose = (it, q) => [q.s * (it[1] - q.o[0]) + q.o[0] + q.t[0], q.s * (it[2] - q.o[1]) + q.o[1] + q.t[1], q.s * it[3], q.s * it[4]].map(v => Math.round(v * 1000) / 1000);
      C.ok('unit cuts a looping node into its own items, the part\'s run and what follows (1.8.123)', !!U && J(U.segs) === J([{ part: null }, { part: { slot: 0, q: 0, tile: 0 } }, { part: null }])
        && J(U.items('idle').map(x => x.map(R))) === J([[[0, 0, 40, 40]], [[16, 16, 8, 8]], [[0, 0, 1, 1]]]), J(U && [U.segs, U.items('idle').map(x => x.map(R))]));
      const at = U ? U.at(250) : [];
      C.ok('unit.at gives each part its pose in pixels (scale about the placed pivot, the placed move, the opacity), null for the rest',
        at[0] === null && at[2] === null && !!at[1] && J([at[1].s, at[1].o, at[1].t, at[1].a]) === J([1.25, [20, 20], [4, 0], 0.75]), J(at));
      C.ok('the part\'s base posed by unit.at is the frame frame draws, at 0, 250, 500 and 800 ms', !!U && [0, 250, 500, 800].every(ms => { const f = A.frame(n, 'idle', ms); return J(pose(U.items('idle')[1][0], U.at(ms)[1])) === J(R(f[1])); }),
        J(U && [0, 250, 500, 800].map(ms => [pose(U.items('idle')[1][0], U.at(ms)[1]), R(A.frame(n, 'idle', ms)[1])])));
      C.ok('a node that does not loop has no unit', A.unit(plain) === null);
      { const r = chk(lp(undefined, { fit: 'nine', insets: [2, 2, 2, 2] })); C.ok('a loop in a nine piece is refused (ART_INVALID: fit, stretch or tile)', r.failed && r.records.some(x => x.code === 'ART_INVALID' && /fit, stretch or tile, not nine/.test(x.detail)), J(r.records)); }
      /* tiles loop too (Matthew, 2026-11-22: "Let tiles loop too"): each tile's parts move about that tile's pivot, one group a run a
         tile, bounded at the largest size the piece supports (tiles x runs <= 256) */
      { const pt = lp(undefined, { fit: 'tile', supports: { w: [20, 100], h: [20, 40] } }), ok2 = chk(pt);
        C.ok('a looping tile piece passes the art check (10 tiles of 1 run at its largest)', !ok2.failed, J(ok2.records));
        const big = chk(lp(undefined, { fit: 'tile' }));
        C.ok('a looping tile piece of more than 256 moving runs at its largest is refused (ART_INVALID: 400 tiles of 1 run)', big.failed && big.records.some(x => x.code === 'ART_INVALID' && /400 tiles of 1 moving runs, 400 in all; at most 256/.test(x.detail)), J(big.records));
        const two = chk(lp({ ms: 1000, still: 0, parts: [{ items: [1, 3], pivot: [10, 10], keys: keys }] }, { fit: 'tile', supports: { w: [20, 160], h: [20, 160] },
          variants: { plain: { idle: [['rect', 0, 0, 20, 20, '#FFFFFF'], ['rect', 8, 8, 4, 4, '#112233'], ['rect', 1, 1, 2, 2, '#112233'], ['rect', 12, 9, 2, 2, '#112233']], hover: '=idle', pressed: '=idle', focus: '=idle' } } }));
        C.ok('runs are counted: items 1 and 3 of one part are 2 runs a tile (64 tiles, 128 runs: passes)', !two.failed, J(two.records));
        const dt = fit(pt, [0, 0, 40, 40]).value, nt = { key: 'tiles', rest: 'idle', items: dt.concat([['rect', 0, 0, 1, 1, 0xFF000000]]), art: [{ slot: 'link.background', variant: 'plain', rect: [0, 0, 40, 40], drawn: { idle: dt }, loop: { S: S0, piece: pt, where: {}, base: { idle: dt } } }] };
        const UT = Array.isArray(dt) ? A.unit(nt) : null, want = [{ part: null }].concat(...[0, 1, 2, 3].map(k => [{ part: { slot: 0, q: 0, tile: k } }, { part: null }]));
        C.ok('a looping tile node (2 x 2 tiles) is cut into a run a tile, each carrying its tile', !!UT && J(UT.segs) === J(want), J(UT && UT.segs));
        const a2 = UT ? UT.at(250) : [];
        C.ok('each tile\'s part is posed about its own tile\'s pivot', [0, 1, 2, 3].every(k => { const q = a2[1 + 2 * k]; return !!q && J([q.s, q.o, q.t, q.a]) === J([1.25, [10 + 20 * (k % 2), 10 + 20 * Math.floor(k / 2)], [2, 0], 0.75]); }), J(a2));
        C.ok('every tile\'s base posed by unit.at is the frame frame draws, at 0, 250, 500 and 800 ms', !!UT && UT.segs.length === 9 && [0, 250, 500, 800].every(ms => { const f = A.frame(nt, 'idle', ms), at = UT.at(ms);
          return [0, 1, 2, 3].every(k => J(pose(UT.items('idle')[1 + 2 * k][0], at[1 + 2 * k])) === J(R(f[1 + 2 * k]))); }),
          J(UT && UT.segs.length === 9 && [250].map(ms => [0, 1, 2, 3].map(k => [pose(UT.items('idle')[1 + 2 * k][0], UT.at(ms)[1 + 2 * k]), R(A.frame(nt, 'idle', ms)[1 + 2 * k])]))));
      }
      const env = () => { const e = { t: 0, q: [], red: false, hid: false, fns: [] };
        Object.assign(e, { raf: fn => { e.q.push(fn); return e.q.length; }, caf: id => { e.q[id - 1] = null; }, now: () => e.t, reduced: () => e.red, hidden: () => e.hid,
          listen: fn => { e.fns.push(fn); return () => { e.fns = e.fns.filter(g => g !== fn); }; },
          tick: ms => { e.t += ms; const q = e.q; e.q = []; q.forEach(g => g && g(e.t)); }, fire: () => e.fns.slice().forEach(g => g()) }); return e; };
      F.clear(); const E = env(), got = [], tries = [0], flushed = [0];
      const P = A.player([{ key: 'good', at: ms => { got.push(U.at(ms)[1]); } }, { key: 'bad', at: () => { tries[0]++; return F.with('BOX_EMPTY', { detail: 'a test entry that fails' }); } }], () => flushed[0]++, E);
      const sz = q => q && Math.round(q.s * 1000) / 1000;
      C.ok('a player starts asking for frames, and poses nothing before the first', P.playing() && got.length === 0);
      E.tick(250);
      C.ok('each frame poses the loop at the time since it started, then flushes once', got.length === 1 && sz(got[0]) === 1.25 && flushed[0] === 1, J(got));
      C.ok('an entry whose frame fails is recorded alone (art.loop:<key>), and the other carries on', tries[0] === 1 && F.records().some(x => x.code === 'BOX_EMPTY' && x.context === 'art.loop:bad'), J(F.records()));
      E.hid = true; E.fire(); E.tick(1000);
      C.ok('on a hidden tab it pauses: no frames are asked for or posed', !P.playing() && got.length === 1);
      E.hid = false; E.fire(); E.tick(250);
      C.ok('back on the tab it carries on from where it was (half way: the middle key)', got.length === 2 && sz(got[1]) === 1.5, J(got));
      E.red = true; E.fire(); E.tick(100);
      C.ok('under reduced motion it poses the still phase once and asks for no more frames', !P.playing() && got.length === 3 && sz(got[2]) === 1, J(got));
      C.ok('the player keeps no redraw or has (1.8.123: a frame needs no node state, so a hover changes nothing it plays)', P.redraw === undefined && P.has === undefined);
      E.red = false; E.fire(); P.stop(); E.tick(100);
      C.ok('stop ends it: no more frames, and it no longer listens for the tab or the motion setting', !P.playing() && got.length === 3 && E.fns.length === 0);
      F.clear(); } }

  /* failure contexts: rollback, nesting, no-rollback effects, fail logic, forcing */
  { F.clear(); const state = { a: 0, after: 0 };
    const r1 = F.context('t.ok', tx => { tx.stage(() => { state.a = 1; }); tx.after(() => { state.after = 1; }); return 'v'; }, () => {});
    C.ok('a context that succeeds applies its staged work and then its after effects', r1 === 'v' && state.a === 1 && state.after === 1);
    let ran = 0; const r2 = F.context('t.fail', tx => { tx.stage(() => { state.a = 2; }); tx.after(() => { state.after = 2; }); return F.with('BOX_EMPTY', { detail: 'test' }); }, f => { ran = f.code; });
    C.ok('a context that fails drops its staged work and after effects', r2 === F.FAIL && state.a === 1 && state.after === 1);
    C.ok('a failing context runs its own fail logic with the failure', ran === 'BOX_EMPTY');
    const r3 = F.context('t.outer', tx => { tx.stage(() => { state.a = 3; }); const inner = F.context('t.inner', () => F.with('DATA_MISSING', {}), () => {}); return inner === F.FAIL ? 'outer goes on' : 'x'; }, () => {});
    C.ok('a failure goes no further than its context', r3 === 'outer goes on' && state.a === 3);
    const r4 = F.context('t.nest', () => { F.context('t.child', tx => { tx.stage(() => { state.a = 4; }); return true; }, () => {}); return F.with('FORCED', {}); }, () => {});
    C.ok('a nested context that succeeds hands its work to the one around it, which drops it on failure', r4 === F.FAIL && state.a === 3);
    F.clear(); F.context('t.nologic', () => true);
    C.ok('a context without fail logic is refused', F.records().some(r => r.code === 'CONTEXT_FAILED'));
    F.clear(); F.with('BOX_EMPTY', {});
    C.ok('a failable step outside a context is recorded as an error', F.records().length === 1 && /outside a failure context/.test(F.records()[0].detail));
    F.force('t.forced'); const r5 = F.context('t.forced', tx => { tx.stage(() => { state.a = 5; }); return true; }, () => {}); F.unforce();
    C.ok('a test can force a context to fail, and nothing it staged applies', r5 === F.FAIL && state.a === 3); F.clear(); }

  /* text only through JRender; no substitute font */
  const lean = W.__blocks.map(b => b.code).join('\n');
  C.ok('no text width estimate (length x size x 0.55) is left', !/length\s*\*\s*sz\s*\*\s*0\.55/.test(lean));
  C.ok('the journal has no substitute font', !/fallback=\[JV\.font\(\)/.test(jv) && !/journalFonts\.ids=fallback/.test(jv));
  C.ok('the journal fonts are Source Sans 3', fonts !== F.FAIL && fonts[0] >= 0 && fonts[1] >= 0);

  /* remaining fallbacks: listed, as the spec's inventory (8.5) */
  const left = []; W.__blocks.forEach(b => { if (b.type) return; (b.code.split('\n')).forEach((ln, i) => { if (/fallback/i.test(ln)) left.push((b.key || b.id || 'script') + ':' + (i + 1)); }); });
  C.info('mentions of fallback left in the lean scripts', left.length + (left.length ? ' (' + left.slice(0, 12).join(', ') + (left.length > 12 ? ', ...' : '') + ')' : ''));
  return C;
}
