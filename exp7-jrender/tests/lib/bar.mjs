/* The composer's toolbar in jsdom, which runs nothing in a sealed frame: each of its boxes runs here as what it is, the built page with exp7 in it (screen/link.js), in a window of its own, and what
 * the two sides say to each other is passed on at once. toolbar(JSDOM, w, o): from then on the document of w answers for the toolbar's parts too, by the names they have here (#send, #undo, #preview,
 * #mode, #newIt, #dropIt, #tabs, #tabsOn, #tabsBack). o.ran(frame) gives how a box was started, where the platform starts it (composer-app): { html, id, data, on, say }. */
export const AT = { send: ['box7', '#b'], undo: ['box4', '#b'], preview: ['box5', '#b'], mode: ['box6', '#b'], newIt: ['box3', '#b'], dropIt: ['box9', '#b'], tabs: ['box2', '#tabs'], tabsOn: ['box2', '#on'], tabsBack: ['box2', '#back'],
  status: ['status', '#t'], changeThis: ['status', '[data-do=change]'], realThis: ['status', '[data-do=real]'], fileThis: ['status', '[data-do=file]'], pushThis: ['status', '[data-do=push]'], refresh: ['status', '[data-do=refresh]'], again: ['status', '[data-do=again]'],
  list: ['boxes', '#l'], title: ['boxes', '#h'], add: ['boxes', '#add'], group: ['boxes', '#grp'], split: ['boxes', '#split'], less: ['boxes', '#less'], more: ['boxes', '#more'], pages: ['boxes', '#n'], groups: ['boxes', '#two'], pageRow: ['boxes', '#pages'], stateRow: ['brief', '#stateRow'], briefField: ['brief', '#briefField'], numbers: ['position', '#w'], marks: ['artboard', '#m'] };
/* the fields of the panel, by the box they are in (screen/bar.js) */
for (const [box, l] of Object.entries({"brief": ["allField", "allLabel", "allNote", "allPages", "allRow", "boxName", "brief", "briefLabel", "by", "byField", "every", "everyRow", "hereRow", "leaveIt", "likeIt", "nameField", "none", "ownIt", "ownRow", "stateField", "stateLabel", "stateLess", "stateMore", "states"], "images": ["addImage", "changeIt", "fixField", "fixIt", "fixWhy", "imageField", "images"], "change": ["change", "changeField", "changeGo", "changeLabel", "changeNo", "changes"], "fresh": ["appsField", "appsList", "appsNote", "binEmpty", "binField", "binList", "binNote", "newField", "newGo", "newName", "newNo"], "position": ["nx", "ny", "nw", "nh", "nturn", "forward", "backward", "snap", "remove"], "push": ["answerField", "answerGo", "answerLabel", "answerLater", "answerNo", "answerWhat", "appKeep", "appName", "dropField", "dropGo", "dropNo", "dropWhat", "fileCopy", "fileField", "fileNo", "fileNote", "fileSave", "fileWhat", "pushField", "pushGo", "pushNo", "pushNote", "sendField", "sendIt", "sendLabel", "sendNote"]})) for (const id of l) AT[id] = [box, '#' + id];
export function toolbar(JSDOM, w, { ran = null, wrap = null } = {}) {
  const doc = w.document, one = doc.querySelector.bind(doc), all = doc.querySelectorAll.bind(doc), boxes = new Map();
  const up = f => {
    const had = boxes.get(f); if (had) return had; const r = ran && ran(f), me = {}, html = r ? wrap(r.html, r.id, r.data) : f.srcdoc; if (!html) return null; boxes.set(f, me);
    const out = m => r ? r.on.said(m) : w.dispatchEvent(new w.MessageEvent('message', { source: f.contentWindow, data: m })), parent = { postMessage: m => out(JSON.parse(JSON.stringify(m))) }, queue = []; let v = null;
    const into = m => { if (!v) { queue.push(m); return; } v.dispatchEvent(Object.assign(new v.Event('message'), { data: JSON.parse(JSON.stringify(m)), source: parent })); };
    if (r) r.say = into; else if (!f.contentWindow) return null; else f.contentWindow.postMessage = into;
    me.dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(x) { Object.defineProperty(x, 'parent', { value: parent }); x.Element.prototype.scrollIntoView = () => {}; x.ResizeObserver = class { observe() {} }; } }); v = me.dom.window; queue.forEach(into);
    if (f.closest('#bar')) for (const b of v.document.querySelectorAll('button')) if (b.id) Object.defineProperty(b, 'hidden', { get: () => f.style.visibility === 'hidden' }); return me;
  };
  const find = (q, many) => {
    const m = /^#(\w+)(.*)$/.exec(q); if (!m || !Object.hasOwn(AT, m[1])) return null; for (const [f, b] of boxes) if (!f.isConnected) { b.dom.window.close(); boxes.delete(f); }
    for (const f of all(':is(#bar, #line, #lists, #marks, .part) > iframe')) up(f); const f = one(':is(#bar, #line, #lists, #marks, .part) > iframe[data-id="' + AT[m[1]][0] + '"]'), b = f && boxes.get(f); if (!b) return { v: many ? [] : null };
    /* a button of the line at the bottom is there only when it can be pressed: what is given stands for it, there or not */
    const d = b.dom.window.document, q1 = AT[m[1]][1] + m[2], here = () => boxes.get(one('#line > iframe[data-id="status"]'))?.dom.window.document.querySelector(q1);
    if (!many && /^\[data-do/.test(q1)) return { v: { get hidden() { for (const x of all('#line > iframe')) up(x); return !here(); }, get textContent() { return here()?.textContent ?? ''; }, get disabled() { return !!here()?.disabled; }, getAttribute: k => here()?.getAttribute(k) ?? null, click() { here()?.click(); }, dispatchEvent(e) { const x = here(); return x ? x.dispatchEvent(e) : false; } } };
    return { v: many ? d.querySelectorAll(q1) : d.querySelector(q1) };
  };
  doc.querySelector = q => { const r = find(q, false); return r ? r.v : one(q); }; doc.querySelectorAll = q => { const r = find(q, true); return r ? r.v : all(q); };
  return () => { for (const b of boxes.values()) b.dom.window.close(); boxes.clear(); };
}
/* inBrowser(f): the composer's frame, as Playwright has it, where the toolbar's parts go by those names as well: what looks for one looks in the frame of its box, and so does what runs in the page */
export async function inBrowser(f) {
  await f.evaluate(AT => {
    const one = document.querySelector.bind(document), all = document.querySelectorAll.bind(document), id = document.getElementById.bind(document);
    const at = q => { const m = /^#(\w+)(.*)$/.exec(q); if (!m || !Object.hasOwn(AT, m[1])) return null; const b = one(':is(#bar, #line, #lists, #marks, .part) > iframe[data-id="' + AT[m[1]][0] + '"]'), d = b && b.contentDocument; if (!d) return [null, '']; const on = d.getElementById('on'), back = d.getElementById('back'); for (const a of [on, back]) if (a && !Object.hasOwn(a, 'hidden')) Object.defineProperty(a, 'hidden', { get: () => d.defaultView.getComputedStyle(a).display === 'none' }); return [d, AT[m[1]][1] + m[2]]; };
    document.querySelector = q => { const r = at(q); return r ? r[0] && (r[0].querySelector(r[1]) || (/^\[data-do/.test(r[1]) ? { hidden: true, textContent: '' } : null)) : one(q); }; document.querySelectorAll = q => { const r = at(q); return r ? r[0] ? r[0].querySelectorAll(r[1]) : [] : all(q); }; document.getElementById = i => Object.hasOwn(AT, i) ? document.querySelector('#' + i) : id(i);
  }, AT);
  const to = q => { const m = typeof q === 'string' && /^#(\w+)(.*)$/.exec(q); return m && Object.hasOwn(AT, m[1]) ? f.frameLocator(':is(#bar, #line, #lists, #marks, .part) > iframe[data-id="' + AT[m[1]][0] + '"]').locator(AT[m[1]][1] + m[2]) : null; };
  const own = { locator: q => to(q), isVisible: q => to(q).isVisible(), isHidden: q => to(q).isHidden(), textContent: q => to(q).textContent(), waitForSelector: async q => { await to(q).first().waitFor(); return to(q).first(); }, $eval: (q, g, x) => to(q).first().evaluate(g, x), $$eval: (q, g, x) => to(q).evaluateAll(g, x), click: q => to(q).first().click(), fill: (q, v) => to(q).first().fill(v), selectOption: (q, v) => to(q).first().selectOption(v), focus: q => to(q).first().focus(), inputValue: q => to(q).first().inputValue(), isChecked: q => to(q).first().isChecked(), getAttribute: (q, n) => to(q).first().getAttribute(n) };
  return new Proxy(f, { get(o, k) { const v = o[k]; if (typeof v !== 'function') return v; return (q, ...a) => Object.hasOwn(own, k) && to(q) ? own[k](q, ...a) : v.call(o, q, ...a); } });
}
