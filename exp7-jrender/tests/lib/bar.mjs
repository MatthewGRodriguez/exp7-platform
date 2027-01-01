/* The composer's toolbar in jsdom, which runs nothing in a sealed frame: each of its boxes runs here as what it is, the built page with exp7 in it (screen/link.js), in a window of its own, and what
 * the two sides say to each other is passed on at once. toolbar(JSDOM, w, o): from then on the document of w answers for the toolbar's parts too, by the names they have here (#send, #undo, #preview,
 * #mode, #newIt, #dropIt, #tabs, #tabsOn, #tabsBack). o.ran(frame) gives how a box was started, where the platform starts it (composer-app): { html, id, data, on, say }. */
const AT = { send: ['box7', '#b'], undo: ['box4', '#b'], preview: ['box5', '#b'], mode: ['box6', '#b'], newIt: ['box3', '#b'], dropIt: ['box9', '#b'], tabs: ['box2', '#tabs'], tabsOn: ['box2', '#on'], tabsBack: ['box2', '#back'] };
export function toolbar(JSDOM, w, { ran = null, wrap = null } = {}) {
  const doc = w.document, one = doc.querySelector.bind(doc), all = doc.querySelectorAll.bind(doc), boxes = new Map();
  const up = f => {
    const had = boxes.get(f); if (had) return had; const r = ran && ran(f), me = {}, html = r ? wrap(r.html, r.id, r.data) : f.srcdoc; if (!html) return null; boxes.set(f, me);
    const out = m => r ? r.on.said(m) : w.dispatchEvent(new w.MessageEvent('message', { source: f.contentWindow, data: m })), parent = { postMessage: m => out(JSON.parse(JSON.stringify(m))) }, queue = []; let v = null;
    const into = m => { if (!v) { queue.push(m); return; } v.dispatchEvent(Object.assign(new v.Event('message'), { data: JSON.parse(JSON.stringify(m)), source: parent })); };
    if (r) r.say = into; else f.contentWindow.postMessage = into;
    me.dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(x) { Object.defineProperty(x, 'parent', { value: parent }); x.Element.prototype.scrollIntoView = () => {}; x.ResizeObserver = class { observe() {} }; } }); v = me.dom.window; queue.forEach(into);
    for (const b of v.document.querySelectorAll('button')) if (b.id) Object.defineProperty(b, 'hidden', { get: () => f.style.visibility === 'hidden' }); return me;
  };
  const find = (q, many) => {
    const m = /^#(\w+)(.*)$/.exec(q); if (!m || !Object.hasOwn(AT, m[1])) return null; for (const [f, b] of boxes) if (!f.isConnected) { b.dom.window.close(); boxes.delete(f); }
    for (const f of all('#bar > iframe')) up(f); const f = one('#bar > iframe[data-id="' + AT[m[1]][0] + '"]'), b = f && boxes.get(f); if (!b) return { v: many ? [] : null };
    const d = b.dom.window.document; return { v: many ? d.querySelectorAll(AT[m[1]][1] + m[2]) : d.querySelector(AT[m[1]][1] + m[2]) };
  };
  doc.querySelector = q => { const r = find(q, false); return r ? r.v : one(q); }; doc.querySelectorAll = q => { const r = find(q, true); return r ? r.v : all(q); };
  return () => { for (const b of boxes.values()) b.dom.window.close(); boxes.clear(); };
}
/* inBrowser(f): the composer's frame, as Playwright has it, where the toolbar's parts go by those names as well: what looks for one looks in the frame of its box, and so does what runs in the page */
export async function inBrowser(f) {
  await f.evaluate(AT => {
    const one = document.querySelector.bind(document), all = document.querySelectorAll.bind(document), id = document.getElementById.bind(document);
    const at = q => { const m = /^#(\w+)(.*)$/.exec(q); if (!m || !Object.hasOwn(AT, m[1])) return null; const b = one('#bar > iframe[data-id="' + AT[m[1]][0] + '"]'), d = b && b.contentDocument; if (!d) return [null, '']; const on = d.getElementById('on'), back = d.getElementById('back'); for (const a of [on, back]) if (a && !Object.hasOwn(a, 'hidden')) Object.defineProperty(a, 'hidden', { get: () => d.defaultView.getComputedStyle(a).display === 'none' }); return [d, AT[m[1]][1] + m[2]]; };
    document.querySelector = q => { const r = at(q); return r ? r[0] && r[0].querySelector(r[1]) : one(q); }; document.querySelectorAll = q => { const r = at(q); return r ? r[0] ? r[0].querySelectorAll(r[1]) : [] : all(q); }; document.getElementById = i => Object.hasOwn(AT, i) ? document.querySelector('#' + i) : id(i);
  }, AT);
  const to = q => { const m = typeof q === 'string' && /^#(\w+)(.*)$/.exec(q); return m && Object.hasOwn(AT, m[1]) ? f.frameLocator('#bar > iframe[data-id="' + AT[m[1]][0] + '"]').locator(AT[m[1]][1] + m[2]) : null; };
  const own = { locator: q => to(q), isVisible: q => to(q).isVisible(), isHidden: q => to(q).isHidden(), textContent: q => to(q).textContent(), waitForSelector: async q => { await to(q).first().waitFor(); return to(q).first(); }, $eval: (q, g, x) => to(q).first().evaluate(g, x), $$eval: (q, g, x) => to(q).evaluateAll(g, x), click: q => to(q).first().click() };
  return new Proxy(f, { get(o, k) { const v = o[k]; if (typeof v !== 'function') return v; return (q, ...a) => Object.hasOwn(own, k) && to(q) ? own[k](q, ...a) : v.call(o, q, ...a); } });
}
