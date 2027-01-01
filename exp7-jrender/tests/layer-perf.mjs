/* Layer perf (exp7-platform 1.8.177, phase 0 of the runtime upgrade): Exp7Perf's probes.
 * - the lean has an exp7-perf block before every block that uses it, and Exp7Perf is off when the page loads;
 * - off, no probe records anything while Exp7Lang, Exp7Screens, Budget's Home and JRViews run;
 * - on, each probe records: lang.stringify, lang.encode, lang.wasm, lang.decode and lang.parse once per Exp7Lang call,
 *   screens.home / screens.lay for a Home layout, jrdl.full for a draw list, jf.scoreSync for a JFEngine batch;
 * - a probed call gives the same answer on as off (the same ops, the same layout, the same draw-list bytes);
 * - the present hook installs on JRender.Renderer and says so; reset empties the stats.
 * Made-up data only. */
import { Checks } from './lib/check.mjs';
import { homeInput } from './fixtures/budget.mjs';
import { homeOn } from './lib/home.mjs';
import { HOME_CASE } from './layer3-rollback.mjs';

export async function layerPerf(load) {
  const C = Checks('perf'), { W, A, M, h } = await homeOn(load, 'ordinary', HOME_CASE, 390), P = W.Exp7Perf, F = W.Exp7Fail, L = W.Exp7Lang, J = W.Exp7Journal, JV = W.JRViews;
  const keys = W.__blocks.filter(b => b.key && !b.type).map(b => b.key), at = keys.indexOf('exp7-perf');
  C.ok('the lean has an exp7-perf block, before every block that uses Exp7Perf', at >= 0 && ['jfactor', 'exp7-rank', 'jrviews', 'circuit-lang', 'design-screens', 'journal-views'].every(k => keys.indexOf(k) > at), keys.slice(0, 6).join());
  C.ok('Exp7Perf is off when the page loads', !!P && P.on === false);
  await L.ready;
  const c = L.load('perf', 'atlas := struct{n:[string]int}\nPut(K:string)<transacts><decides>:void = { set Atlas.n[K] = 1 }\nP.Subscribe(Put)\nTwice(X:int)<computes>:int = X * 2\n', [], ['n'], []);
  const run = () => { const p = L.propose(c, 'P', { K: 'a' }, { n: {} }), s = L.score(c, 'Twice', { X: 21 }, { n: {} }), lay = J.homeLayout(homeInput(W, A, M, 390));
    const V = lay.Ls[Object.keys(lay.Ls)[0]], dl = Array.from(JV.fullDL(V, lay.colW, V.H).bytes()).join(','), jf = Array.from(W.Exp7Rank.jfactorRows([{ x: 0.5, y: 0.25, xMax: 1, yMax: 1 }])).join();
    return JSON.stringify({ ops: p.ops, s, pos: lay.positions, dl: dl.length + ':' + dl.slice(0, 200), jf }); };
  P.reset(); F.clear(); const off = run();
  C.ok('off, nothing is recorded', Object.keys(P.stats()).length === 0, JSON.stringify(P.stats()));
  const hooks = P.enable(); P.reset(); const on = run(), st = P.stats();
  C.ok('on, every Exp7Lang call records its five boundary laps once', ['lang.stringify', 'lang.encode', 'lang.wasm', 'lang.decode', 'lang.parse'].every(k => st[k] && st[k].n === 2), JSON.stringify(Object.keys(st)));
  C.ok('on, Home\'s layout records screens.home and screens.lay, the draw list jrdl.full, the JFEngine batch jf.scoreSync', ['screens.home', 'screens.lay', 'jrdl.full', 'jf.scoreSync'].every(k => st[k] && st[k].n >= 1), JSON.stringify(Object.keys(st)));
  C.ok('each probe gives a count, median, p95, min and max in milliseconds', Object.keys(st).every(k => st[k].n > 0 && st[k].median >= 0 && st[k].p95 >= st[k].median && st[k].max >= st[k].min));
  C.ok('a probed call gives the same answer on as off: the same ops, score, layout, draw-list bytes and JFEngine scores', on === off, on.slice(0, 200) + ' vs ' + off.slice(0, 200));
  C.ok('the present hook installs on JRender.Renderer and says so', hooks.present === true && typeof W.JRender.Renderer.prototype.present === 'function');
  P.reset(); C.ok('reset empties the stats', Object.keys(P.stats()).length === 0);
  P.disable(); run(); C.ok('off again, nothing is recorded', Object.keys(P.stats()).length === 0 && F.records().length === 0, JSON.stringify(F.records()));
  return C;
}
