/* A laid-out universal view as bytes, for parity: the draw list JRViews loads, each node's hover as the bytes JRViews
 * patches in (an art hover drawing, or before phase 4 item 0 recoloured to n.hov), and the fields the host reads from a node
 * (its action, live text field, popover mark, motion class). */
const hex = b => Buffer.from(b).toString('hex');
function hoverItems(n) {
  if (n.looks) return n.looks.hover ? n.looks.hover : null; /* 1.8.91: a design node's hover is its look */
  if (n.hovItems) return n.hovItems; /* releases before 1.8.91 */
  if (n.hov == null) return null;
  const i0 = n.items[0].slice(); i0[i0[0] === 'stroke' ? 2 : i0.length - 1] = n.hov; return [i0].concat(n.items.slice(1));
}
export function captureLayout(W, L, width) {
  const dl = hex(W.JRViews.fullDL(L, width, L.H).bytes()), hov = {}, meta = {};
  L.nodes.forEach(n => { const h = hoverItems(n);
    if (h) { const d = new W.JRender.DL(); d.node(n.id, n.flags); W.JRViews.items(d, { items: h, hit: n.hit, flags: n.flags }); hov[n.key] = hex(d.bytes()); }
    meta[n.key] = JSON.stringify([n.id, n.act, n.vm && n.vm.act || null, n.tf || null, n.ph || null, !!n.tfRest, !!n.pop, n.mo || null, n.slabKind || null, n.slabKey || null, n.slabOwner || null, n.anim || null, n.stateName || null]); });
  return { H: L.H, dl, hov, meta, enter: JSON.stringify(L.enter || []) };
}
