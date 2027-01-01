/* Parity with the last release (the phase 1 gate in docs/design-system.md 10): Budget Home on the ordinary fixture, laid
 * out by the release's journal code and by the design components, compared item by item in Node.
 * Checks: the same view positions and page height, the same non-text geometry (rects, strokes, borders), the same tap
 * targets, the same strings, sizes and colours at the same x. Text baselines that moved are listed, not failed: each one
 * is a difference for Matthew to approve.
 *   EXP7_BASE=<path to the 1.8.76 lean>, or EXP7_BASE_REF=<git ref in the exp7-platform checkout> (default 1.8.76's a0c38c3). */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { HOME_STATES, WIDTHS, homeCase, homeInput, journalOf, riskOf } from './fixtures/budget.mjs';

function basePath() {
  if (process.env.EXP7_BASE) return path.resolve(process.env.EXP7_BASE);
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_BASE_REF || 'a0c38c3';
  /* the release it compares with is from before the repositories were joined (2026-12-21): this one has no such commit */
  try { execFileSync('git', ['-C', repo, 'cat-file', '-e', ref + '^{commit}'], { stdio: 'ignore' }); } catch { throw new Error('parity compares with release 1.8.76, and its commit ' + ref + ' is not in this repository: give that lean with EXP7_BASE=<path>, or another commit with EXP7_BASE_REF'); }
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-base-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
/* Home as the release's Home.render laid it out (journal-views layout(), one journal model per view) */
function homeRelease(W, A, M, hostW) {
  const J = W.Exp7Journal, layout = J.layout, core = W.JRViews.__core();
  const colW = hostW <= 420 ? hostW : Math.min(520, Math.max(390, hostW - 48)), padX = Math.max(0, Math.round((hostW - colW) / 2));
  const pick = W.budgetPickMonth(), risk = riskOf(M), start = W.BudgetFlows.startLinks(A), Ls = {}, positions = {};
  const one = (k, L, y) => { Ls[k] = L; positions[k] = [padX, y, L.W || colW, L.H]; };
  const day = W.budgetDateKey(), today = W.budgetTodayKey();
  const cal = layout(Object.assign({}, journalOf(M.calendar), { compact: true, day }), colW, core);
  const ag = Object.assign({}, journalOf(M.agenda), { compact: true, day, addLabel: 'Add to ' + (day === today ? 'today' : J.dateLabel(day)) });
  ag.entries = J.__entriesForDay(A, day, journalOf(M.agenda).entries); if (day !== today) ag.heading = J.dateLabel(day);
  const agenda = layout(ag, colW, core), plan = layout(Object.assign({}, journalOf(M.plan), { compact: true, presentation: 'compact' }), colW, core);
  const links = layout({ t: 'journal', k: 'home-links', kind: 'links', links: [{ label: 'Monthly expenses', act: 'nav:ledger' }, { label: 'Cash and owned items', act: 'nav:cash' }], notes: ["Opens this month's expenses.", 'Opens cash and owned items.', 'Amounts in USD.'] }, colW, core);
  const ay = pick ? layout({ t: 'journal', k: 'home-page', kind: 'page', day, pick, risk, height: 80, dividers: [], start }, colW, core).H + 12 : Math.max(350, 60 + cal.H + 12);
  const py = ay + Math.max(agenda.H, 192) + 18, ly = py + plan.H + 18, H = Math.max(pick ? 844 : 940, ly + links.H + 24);
  one('page', layout({ t: 'journal', k: 'home-page', kind: 'page', day, pick: pick || '', risk, height: H, dividers: [], start }, colW, core), 0);
  if (!pick) one('calendar', cal, 60);
  one('agenda', agenda, ay); one('plan', plan, py); one('links', links, ly);
  return { Ls, positions, H };
}
/* a node's items as texts (baseline position) and geometry */
function norm(W, n) { return n.items.map(it => {
  if (it[0] === 'text') return { t: 'T', s: it[5], x: it[1], y: it[2], sz: it[3], c: it[4] };
  if (it[0] === 'rich') { const r = it[3][0]; return { t: 'T', s: r.text, x: it[1], top: it[2], sz: r.size, c: r.color, b: 1 }; }
  /* stroke options with JRender's defaults written out: since 1.8.80 strokes come from art, which writes every option */
  const g = it[0] === 'stroke' ? ['stroke', it[1], it[2], Object.assign({ join: 'miter', cap: 'butt', miterLimit: 10 }, it[3])] : it;
  return { t: 'G', k: JSON.stringify(g.map(v => typeof v === 'number' ? Math.round(v * 64) / 64 : v)) }; }); }
const r2 = v => Math.round(v * 100) / 100;

export async function parity(load) {
  const C = Checks('parity'), base = basePath(), loadBase = () => loadLean(base, { patch: exposeEntries });
  C.info('release lean', base);
  const shifts = new Map(), widths = WIDTHS.concat([1280]);
  for (const state of HOME_STATES) {
    const o = await homeCase(loadBase, 'ordinary', state), n = await homeCase(load, 'ordinary', state);
    /* the bold face's ascent, to turn a rich run's top into its baseline */
    const core = o.W.JRViews.__core(), fb = o.W.Exp7Journal.fonts()[1], m = core.metrics(fb), asc = m.asc / m.upm;
    for (const width of widths) {
      const tag = state.name + ' / ' + width, A = homeRelease(o.W, o.A, o.M, width);
      const r = attempt(n.W, 'test.home', () => n.W.Exp7Journal.homeLayout(homeInput(n.W, n.A, n.M, width)));
      if (!C.ok(tag + ': lays out', !r.failed, JSON.stringify(r.records))) continue; const B = r.value;
      C.ok(tag + ': same page height', A.H === B.H, A.H + ' > ' + B.H);
      C.ok(tag + ': same view positions', JSON.stringify(A.positions) === JSON.stringify(B.positions), JSON.stringify(A.positions) + ' > ' + JSON.stringify(B.positions));
      const geo = [], hits = [], text = [], nodes = [];
      for (const k of Object.keys(A.Ls)) { const LA = A.Ls[k], LB = B.Ls[k]; if (!LB) { nodes.push('view ' + k); continue; }
        const mb = new Map(LB.nodes.map(x => [x.key, x])), ma = new Map(LA.nodes.map(x => [x.key, x]));
        for (const na of LA.nodes) { const ia = norm(o.W, na).filter(i => !(i.t === 'T' && i.s === '')), nb = mb.get(na.key);
          if (!nb) { if (ia.length) nodes.push('only in the release: ' + na.key); continue; }
          const ib = norm(n.W, nb), ga = ia.filter(i => i.t === 'G').map(i => i.k), gb = ib.filter(i => i.t === 'G').map(i => i.k);
          if (JSON.stringify(ga) !== JSON.stringify(gb)) geo.push(na.key);
          if (JSON.stringify(na.hit) !== JSON.stringify(nb.hit)) hits.push(na.key + ' ' + JSON.stringify(na.hit) + ' > ' + JSON.stringify(nb.hit));
          const ta = ia.filter(i => i.t === 'T'), tb = ib.filter(i => i.t === 'T');
          if (ta.length !== tb.length) { text.push(na.key + ' ' + JSON.stringify(ta.map(x => x.s)) + ' > ' + JSON.stringify(tb.map(x => x.s))); continue; }
          ta.forEach((a, i) => { const b = tb[i], ya = a.b ? a.top + asc * a.sz : a.y, yb = b.b ? b.top + asc * b.sz : b.y;
            const ds0 = r2(b.sz - a.sz); /* a run that shrank is centred again, so only its x may move */
            if (a.s !== b.s || a.c !== b.c || (ds0 === 0 && Math.abs(a.x - b.x) >= 1 / 64)) text.push(na.key + ' ' + JSON.stringify(a.s) + ' > ' + JSON.stringify(b.s));
            const dy = r2(yb - ya), ds = r2(b.sz - a.sz);
            if (Math.abs(dy) >= 0.1 || ds !== 0) { const kk = (a.b ? 'bold ' : '') + a.sz + ' px text' + (ds ? ' shrinks to ' + r2(b.sz) : '') + (Math.abs(dy) >= 0.1 ? ' moves ' + (dy < 0 ? 'up ' : 'down ') + Math.abs(dy) + ' px' : '');
              const e = shifts.get(kk) || { n: 0, eg: new Set() }; e.n++; if (e.eg.size < 4) e.eg.add(JSON.stringify(a.s.length > 24 ? a.s.slice(0, 22) + '..' : a.s) + (ds ? ' at ' + width : '')); shifts.set(kk, e); } }); }
        for (const nb of LB.nodes) if (!ma.has(nb.key) && norm(n.W, nb).length) nodes.push('only in phase 1: ' + nb.key); }
      C.ok(tag + ': same nodes', nodes.length === 0, nodes.slice(0, 4).join('; '));
      C.ok(tag + ': same non-text geometry', geo.length === 0, geo.slice(0, 6).join('; '));
      C.ok(tag + ': same tap targets', hits.length === 0, hits.slice(0, 4).join('; '));
      C.ok(tag + ': same strings, colours and x', text.length === 0, text.slice(0, 4).join('; '));
    }
  }
  [...shifts.entries()].sort((a, b) => b[1].n - a[1].n).forEach(([k, e]) => C.info('difference to approve: ' + k, e.n + ' times, e.g. ' + [...e.eg].join(', ')));
  return C;
}
