/* Exp7 1.8.124 checks (Ash): the switch review's After list and Mark preferred / Mark unavailable on the day item page.
 *   node tests/ash-1.8.124.mjs            (from this repo; needs exp7-jrender and exp7-platform checked out next to it)
 * EXP7_LEAN picks the lean file, as in exp7-jrender's tests. Made-up fixtures only (exp7-jrender tests/fixtures/budget.mjs).
 * Exit code 1 when any check fails. */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const JR = process.env.EXP7_JRENDER ? path.resolve(process.env.EXP7_JRENDER) : path.resolve(HERE, '../../exp7-jrender');
const imp = p => import(pathToFileURL(path.join(JR, p)).href);
const { loadLean, leanPath, exposeEntries } = await imp('tests/lib/lean.mjs');
const { Checks, print } = await imp('tests/lib/check.mjs');
const { homeOn, tapsOf } = await imp('tests/lib/home.mjs');
const { checkLayout } = await imp('tests/layer2-bounds.mjs');
const { models, journalOf } = await imp('tests/fixtures/budget.mjs');
const { screenLayoutOf } = await imp('tests/fixtures/screens.mjs');

const file = leanPath(), load = () => loadLean(file, { patch: exposeEntries });
console.log('Lean under test: ' + file);
const C = Checks('ash 1.8.124');

/* a Home whose saves land as the Budget app's do: the ops are applied to the atlas and Home is updated from it */
function wire(W, h) {
  h.id = 'ash-test'; h.chain = Promise.resolve(); h.saved = [];
  h.context = { id: h.id, atlasW: h.atlas, root: [], plan: true, open: {}, vmInfo: {} };
  W.__exp7ViewsPropose = W.__exp7ViewsPropose || {};
  W.__exp7ViewsPropose[h.id] = ops => { W.BudgetFlows.applyOpsTo(h.atlas, ops); h.saved.push(ops); h.chain = h.update(); return { ok: true, ops: ops.length }; }; /* the Budget app's onPropose: apply, then home.update(W) */
  h.update = async function () { this.models = await models(W, this.atlas); this.context.atlasW = this.atlas; this.render(); return this; };
}
const partsOf = (W, A, M, route) => W.Exp7Journal.screenModel(route, { day: W.budgetDateKey(), today: W.budgetTodayKey(), ui: W.__budgetUi, atlas: A,
  plan: journalOf(M.plan), agenda: journalOf(M.agenda), ledger: journalOf(M.ledger), cash: journalOf(M.cash), risk: null, draft: W.Exp7Journal.screenDraft(route, W.budgetDateKey(), W.__budgetUi) });
const names = rows => rows.map(r => r.name + ' = ' + r.use);

/* 1. A requirement of a choice (values.forAlt) no longer breaks the category index (frozen list push, 1.8.96 to 1.8.123) */
for (const variant of ['ordinary', 'stress']) {
  const W = await load(); W.__budgetUi = { tab: 'home', month: '2026-08', day: '2026-08-14', pick: '' };
  const { fixtureAtlas } = await imp('tests/fixtures/budget.mjs'), A = fixtureAtlas(W, variant), BF = W.BudgetFlows, V = { atlasW: A };
  let e = null; try {
    let r = BF.acceptChoice(A, V, 'drive', 'item:drive', [], []); BF.applyOpsTo(A, W.syncCalPlanOps(r.ops, V));
    r = BF.acceptChoice(A, V, 'drive', 'item:bus', [{ id: 'bus_pass', d: 'reuse' }], []); BF.applyOpsTo(A, W.syncCalPlanOps(r.ops, V));
  } catch (x) { e = x; }
  C.ok(variant + ': a Reuse copy is saved without a fault', !e, e && e.stack);
  let reqs = null; try { reqs = BF.reqsOf(A, 'item:bus'); } catch (x) { e = x; }
  C.ok(variant + ': the copy is listed as the bus\'s requirement', Array.isArray(reqs) && reqs.length === 1 && A.items[reqs[0]].values.copyOf === 'item:bus_pass', e ? e.stack : JSON.stringify(reqs));
  let M = null; try { M = await models(W, A); } catch (x) { e = x; }
  C.ok(variant + ': the views still build with the copy in the atlas', !!M, e && e.stack);
  if (!M) continue;
  const rows = journalOf(M.plan).rows, copy = reqs[0];
  C.ok(variant + ': the copy is a plan step while the bus is in use', rows.some(r => r.id === copy), JSON.stringify(rows.map(r => r.id)));

  /* 2. The review of switching back to driving: Before lists the copy, After does not (Home drops it after Accept) */
  W.__budgetUi = Object.assign(W.__budgetUi, { step: 'drive', stepName: A.items.drive.name, choice: 'item:drive', choiceName: A.items.drive.name,
    reqs: { ['i.' + copy]: 'none' }, reqsFor: 'drive>item:drive', atlas: A });
  const m = partsOf(W, A, M, 'plan-switch-after'), F = W.Exp7Fail;
  if (!C.ok(variant + ': the review is built', m !== F.FAIL, JSON.stringify(F.records()))) continue;
  const before = m.parts.find(p => p.key === 'before'), after = m.parts.find(p => p.key === 'after');
  C.ok(variant + ': Before lists the copy as a step', before && before.steps.some(s => s.id === copy), before && JSON.stringify(names(before.steps)));
  C.ok(variant + ': After does not list the copy', after && !after.steps.some(s => s.id === copy), after && JSON.stringify(names(after.steps)));
  C.ok(variant + ': After shows the switched step on its new choice', after && after.steps.some(s => s.id === 'drive' && s.changed && s.use === A.items.drive.name.replace(/[\u2012-\u2015\u2212]/g, '-')), after && JSON.stringify(after.steps));
  C.ok(variant + ': the review keeps Accept and Keep current', m.parts.some(p => p.key === 'accept') && m.parts.some(p => p.key === 'keep'));
  for (const w of [390, 1024]) { const L = screenLayoutOf(W, A, M, 'plan-switch-after', w); if (C.ok(variant + ' / ' + w + ': the review lays out', L !== F.FAIL, JSON.stringify(F.records()))) checkLayout(C, variant + ' / ' + w + ' / review', L, w, W.Exp7Tokens.BUDGET_JOURNAL); }

  /* After matches the plan Home shows once the switch is saved */
  const res = BF.acceptChoice(A, V, 'drive', 'item:drive', [{ id: copy, d: 'none' }], []), A2 = JSON.parse(JSON.stringify(A));
  BF.applyOpsTo(A2, W.syncCalPlanOps(res.ops, { atlasW: A2 })); const M2 = await models(W, A2), home = journalOf(M2.plan).rows.map(r => r.id);
  C.ok(variant + ': After is the plan after Accept', after && JSON.stringify(after.steps.map(s => s.id)) === JSON.stringify(home), JSON.stringify([after && after.steps.map(s => s.id), home]));

  /* a switch that cannot be prepared has no After and no Accept, and says why */
  W.__budgetUi = Object.assign({}, W.__budgetUi, { reqs: {}, reqsFor: '' });
  const m2 = partsOf(W, A, M, 'plan-switch-after');
  C.ok(variant + ': an unanswered requirement leaves out After and Accept, with its note', m2 !== F.FAIL && !m2.parts.some(p => p.key === 'after' || p.key === 'accept') && m2.parts.some(p => p.key === 'n2' && /Resolve every requirement/.test(p.text)) && m2.parts.some(p => p.key === 'keep'), m2 === F.FAIL ? JSON.stringify(F.records()) : JSON.stringify(m2.parts.map(p => p.key)));
}

/* 3. Accept from Home saves the same switch the review showed */
{
  const { W, A, h } = await homeOn(load, 'ordinary', { name: 'review', route: 'plan-switch-after', day: '2026-08-14', ui: { step: 'drive', stepName: 'Drive to work', choice: 'item:drive', choiceName: 'Drive to work', reqs: { 'i.bus_pass': 'own' }, reqsFor: 'drive>item:drive' } }, 390);
  wire(W, h); h.returnHomeToPlanStep = function () { this.route = 'home'; return this.update(); };
  const M0 = h.models;
  const m = partsOf(W, A, M0, 'plan-switch-after'), shownIds = m.parts.find(p => p.key === 'after').steps.map(s => s.id);
  await h.acceptPlanSwitch(); await h.chain;
  C.ok('Accept switches the step', W.selectedRef(A, 'drive') === 'item:drive', W.selectedRef(A, 'drive'));
  const after = journalOf((await models(W, A)).plan).rows.map(r => r.id);
  C.ok('Home after Accept lists the steps After showed', JSON.stringify(after) === JSON.stringify(shownIds), JSON.stringify([shownIds, after]));
}

/* 4. Mark preferred and Mark unavailable on the day item page */
for (const width of [390, 1024]) {
  const { W, A, h, first } = await homeOn(load, 'ordinary', { name: 'day item drive', route: 'day-actions', day: '2026-08-14', entry: 'drive', ui: {} }, width);
  const tag = width + ': ', T = W.Exp7Tokens.BUDGET_JOURNAL;
  if (!C.ok(tag + 'the day item page opens', first === true, JSON.stringify(W.Exp7Fail.records()))) continue;
  wire(W, h);
  const order = () => tapsOf(h).map(t => t.act).filter(a => a.indexOf('entry:') === 0);
  const label = act => { const t = tapsOf(h).find(x => x.act === act); return t && t.node.vm ? (t.node.vm.label || t.node.vm.text) : null; };
  C.ok(tag + 'rows in the study\'s order', JSON.stringify(order()) === JSON.stringify(['entry:change', 'entry:alts', 'entry:pref', 'entry:unavail', 'entry:record']), JSON.stringify(order()));
  checkLayout(C, tag + 'day item', h.built, width, T);
  const hits = tapsOf(h).filter(t => t.act === 'entry:pref' || t.act === 'entry:unavail');
  C.ok(tag + 'both marks are rows as wide as Change and at least 44 tall', hits.length === 2 && hits.every(t => t.node.hit[3] >= 44 && t.node.hit[2] === tapsOf(h).find(x => x.act === 'entry:change').node.hit[2]), JSON.stringify(hits.map(t => t.node.hit)));
  /* Mark unavailable */
  await h.act('entry:unavail'); await h.chain;
  C.ok(tag + 'Mark unavailable saves the mark', W.Exp7Journal && (A.items.drive.alts.unavail || []).includes('item:drive'), JSON.stringify(A.items.drive.alts));
  C.ok(tag + 'the page stays and offers Mark available, and no Mark preferred', h.route === 'day-actions' && JSON.stringify(order()) === JSON.stringify(['entry:change', 'entry:alts', 'entry:unavail', 'entry:record']), h.route + ' ' + JSON.stringify(order()));
  C.ok(tag + 'the status says so', h.status.textContent === 'Marked unavailable.', h.status.textContent);
  await h.act('entry:unavail'); await h.chain;
  C.ok(tag + 'Mark available takes it back', !(A.items.drive.alts.unavail || []).includes('item:drive') && order().includes('entry:pref'), JSON.stringify(A.items.drive.alts));
  /* Mark preferred, then clear it */
  await h.act('entry:pref'); await h.chain;
  C.ok(tag + 'Mark preferred saves the mark', A.items.drive.alts.pref === 'item:drive', JSON.stringify(A.items.drive.alts));
  C.ok(tag + 'it does not change the choice in use', W.selectedRef(A, 'drive') === 'item:bus', W.selectedRef(A, 'drive'));
  await h.act('entry:pref'); await h.chain;
  C.ok(tag + 'tapping again clears it', A.items.drive.alts.pref == null, JSON.stringify(A.items.drive.alts));
  C.ok(tag + 'each mark was one save', h.saved.length === 4, h.saved.length);
}
/* an item with no alternatives has nothing to mark: both rows are left out */
{
  const { W, h, first } = await homeOn(load, 'ordinary', { name: 'day item lunch', route: 'day-actions', day: '2026-11-14', entry: 'lunch11', ui: {} }, 390);
  const acts = tapsOf(h).map(t => t.act).filter(a => a.indexOf('entry:') === 0);
  C.ok('an item with no alternatives shows no marks', first === true && JSON.stringify(acts) === JSON.stringify(['entry:change', 'entry:alts', 'entry:record']), JSON.stringify(acts));
}
/* a save that is not taken says so and changes nothing */
{
  const { W, A, h } = await homeOn(load, 'ordinary', { name: 'day item drive', route: 'day-actions', day: '2026-08-14', entry: 'drive', ui: {} }, 390);
  h.context = { id: 'nobody', atlasW: A }; const before = JSON.stringify(A.items.drive.alts);
  await h.act('entry:unavail');
  C.ok('a refused mark says it was not saved', h.status.textContent === 'The mark was not saved.' && JSON.stringify(A.items.drive.alts) === before, h.status.textContent + ' ' + JSON.stringify(A.items.drive.alts));
}
print(C);
process.exit(C.failed().length ? 1 : 0);
