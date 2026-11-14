/* A Budget Home with no DOM: the shell's Home object over the made-up fixtures, its paint replaced by a recorder, so the
 * tests drive the real render, act and transact code (design system phase 2, layers 3 and 5). */
import { screenCase } from '../fixtures/screens.mjs';

/* everything an action may change, as JSON: the route, the open field, window.__budgetUi (but the atlas) and the plan session */
export function stateOf(W, h) {
  const ui = W.__budgetUi == null ? W.__budgetUi : Object.assign({}, W.__budgetUi); if (ui) delete ui.atlas;
  return JSON.stringify({ route: h.route, routeExtra: h.routeExtra, dateTarget: h.dateTarget, popup: h.popup, focusKey: h.focusKey, ui, plan: W.__budgetPlanSession });
}
/* a Home on the screen of a case (fixtures/screens.mjs) or on Home itself ({ route: 'home', day, ui: {} }), rendered once at width */
export async function homeOn(load, variant, c, width) {
  const { W, A, M } = await screenCase(load, variant, c), J = W.Exp7Journal, h = Object.create(J.Home.prototype);
  Object.assign(h, { atlas: A, models: M, core: W.JRViews.__core(), host: { clientWidth: width }, o: { onNavigate() {} }, route: c.route, serial: 0, paints: 0, status: { textContent: '' } });
  h.paint = function (route, built) { this.built = built; this.paintedRoute = route; this.painted = true; this.paints++; };
  h.paintOverlay = () => {}; h.cancelClose = () => {}; h.scrollHomeToPlanStep = () => {};
  const first = h.render();
  return { W, A, M, J, h, first };
}
/* every tap target on what Home last painted: [{ act, node, view }] */
export function tapsOf(h) {
  const out = [], Ls = h.built ? h.built.Ls : {};
  Object.keys(Ls).forEach(k => Ls[k].nodes.forEach(n => { if (n.hit && n.vm && n.vm.act) out.push({ act: n.vm.act, node: n, view: k }); }));
  return out;
}
/* Taps whose handlers reach past the screen: they save to the store, open a text editor in the DOM, or open the month
 * popup. The journeys and rollback checks skip them and say how many. */
export function reachesPast(route, act) {
  return act === 'save' || act === 'rightAct' || act === 'journal:date' || act.indexOf('ded:value:') === 0 || act.indexOf('ded:name:') === 0 ||
    (act.indexOf('field:') === 0 && act !== 'field:date' && act !== 'field:asOf' && act !== 'field:preferred') ||
    (act.indexOf('month:') === 0 && (route === 'home' || route === 'add-item-home')) ||
    ((act === 'accept' || act === 'proposal:accept') && route === 'plan-switch-after');
}
