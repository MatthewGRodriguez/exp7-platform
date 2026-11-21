/* Loads the shared scripts of an exp7-platform lean HTML into a Node vm, with the real jrender.wasm Core (zero imports, so it
 * runs without a GPU) and a fixed clock. No DOM: views are laid out, not drawn. Used by every test layer. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/* The lean file under test: EXP7_LEAN, or an exp7-platform checkout next to this repository. */
export function leanPath() {
  if (process.env.EXP7_LEAN) return path.resolve(process.env.EXP7_LEAN);
  return path.resolve(HERE, '../../../exp7-platform/exp7-platform/exp7-platform-lean.html');
}
export function blocksOf(text) {
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g, out = []; let m;
  while ((m = re.exec(text))) { const a = m[1], k = /data-exp7-shared="([^"]+)"/.exec(a), id = /id="([^"]+)"/.exec(a), type = /type="([^"]+)"/.exec(a), enc = /data-enc="([^"]+)"/.exec(a);
    out.push({ key: k && k[1], id: id && id[1], type: type && type[1], enc: enc && enc[1], code: m[2] }); }
  return out;
}
function element(tag) {
  return { tagName: String(tag).toUpperCase(), style: {}, attrs: {}, children: [], classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, hasAttribute(k) { return k in this.attrs; },
    appendChild(c) { this.children.push(c); return c; }, addEventListener() {}, removeEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    remove() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; } };
}
/* loadLean(file, { now, patch }) -> the vm's window, with JRViews' Core booted */
export async function loadLean(file, opts) {
  const o = opts || {};
  let text = fs.readFileSync(file, 'utf8'); if (o.patch) text = o.patch(text);
  const blocks = blocksOf(text), plain = {}, enc = {};
  blocks.forEach(b => { if (b.type === 'text/plain' && b.id) { plain[b.id] = b.code; if (b.enc) enc[b.id] = b.enc; } });
  const document = { getElementById(id) { return plain[id] != null ? { textContent: plain[id], getAttribute(k) { return k === 'data-enc' && enc[id] ? enc[id] : null; } } : null; },
    createElement: element, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, head: element('head'), body: element('body'), documentElement: element('html') };
  const NOW = new Date(o.now ? o.now : '2026-11-14T12:00:00').getTime(), RealDate = Date;
  class FixedDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const ctx = { console, TextDecoder, TextEncoder, WebAssembly, URL, URLSearchParams, setTimeout, clearTimeout, performance, document, navigator: {}, atob, btoa,
    crypto: globalThis.crypto, structuredClone, queueMicrotask, requestAnimationFrame: f => setTimeout(f, 0), addEventListener() {}, removeEventListener() {},
    location: { search: '', href: 'about:blank' }, localStorage: { getItem() { return null; }, setItem() {} }, devicePixelRatio: 1, screen: { width: 0, height: 0 }, Date: FixedDate };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const b of blocks) { if (!b.key || b.type) continue; vm.runInContext(b.code, ctx, { filename: 'lean/' + b.key + '.js' }); }
  await ctx.JRViews.core();
  ctx.__blocks = blocks; ctx.__file = file;
  return ctx;
}
/* expose journal-views' internal entriesForDay for the tests (the lean text is patched in memory only) */
export const exposeEntries = s => s.replace('root.Exp7Journal=api;', 'api.__entriesForDay=entriesForDay;root.Exp7Journal=api;');
