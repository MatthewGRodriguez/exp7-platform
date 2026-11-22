/* The test page (testpage/index.html) loads a lean HTML's shared blocks the way the lean itself does. Node, no GPU.
 * testpage/shared.js plans each data-exp7-shared block: a script runs, a data block (type="text/plain": the art packs and
 * circuit-wasm) goes into the page as the same tag and is never run, and the renderer blocks are swapped for src/.
 * Checks, on the lean under test:
 * - index.html loads shared.js first and loads the lean only through JRTestShared.plan;
 * - every block with a type is planned as data, with its own attributes and text, in page order; no data block is run;
 *   every block planned to run compiles as a script; jrender and jrender-images run from src/, and jr-wasm and the
 *   fonts come from src/ under the same ids;
 * - the plan, carried out as the page does it (scripts run in order, data tags added, src/'s binaries base64 under their ids),
 *   loads with no script error and no failure record: Budget's art pack is assigned, the Exp7 demo and platform chrome art
 *   loads, Exp7Lang starts from circuit-wasm, and Exp7Views.journal is there;
 * - src/ still matches provenance/manifest.json, so the page's status line says the renderer is the extract's.
 * Before this layer (exp7-jrender main at 1.8.124) the page ran the four data blocks as scripts: 4 SyntaxErrors, no art pack
 * and no circuit module, which the checks below show for the old rule. Drawing is checked in Chrome on a Mac. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';
import { leanPath } from './lib/lean.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const FILES = { 'jrender.js': 'jrender', 'jrender-images.js': 'jrender-images', 'jrender.wasm': 'jr-wasm',
  'fonts/jr-font.jrf': 'jr-font', 'fonts/jr-font-bold.jrf': 'jr-font-bold', 'fonts/jr-font-ss3.jrf': 'jr-font-ss3', 'fonts/jr-font-ss3-semibold.jrf': 'jr-font-ss3-semibold' };
const DATA_KEYS = ['circuit-wasm', 'art-budget-journal', 'art-exp7-views', 'art-exp7-chrome'];

/* the lean's data-exp7-shared blocks as the page reads them from DOMParser: key, type, every attribute, text */
function sharedBlocks(text) {
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g, out = []; let m;
  while ((m = re.exec(text))) {
    const attrs = [], ar = /([\w-]+)="([^"]*)"/g; let a;
    while ((a = ar.exec(m[1]))) attrs.push([a[1], a[2]]);
    const get = k => { const f = attrs.find(x => x[0] === k); return f ? f[1] : null; };
    if (get('data-exp7-shared') === null) continue;
    out.push({ key: get('data-exp7-shared'), type: get('type'), attrs, text: m[2] });
  }
  return out;
}
function element(tag) {
  return { tagName: String(tag).toUpperCase(), style: {}, attrs: {}, children: [], textContent: '', classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, hasAttribute(k) { return k in this.attrs; },
    appendChild(c) { this.children.push(c); return c; }, addEventListener() {}, removeEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    remove() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; } };
}

export async function testpage() {
  const C = Checks('testpage');
  const page = fs.readFileSync(path.join(ROOT, 'testpage/index.html'), 'utf8'), sharedPath = path.join(ROOT, 'testpage/shared.js');
  const sharedJs = fs.existsSync(sharedPath) ? fs.readFileSync(sharedPath, 'utf8') : '';
  C.ok('testpage/shared.js is there', sharedJs.length > 0);
  const leanText = fs.readFileSync(leanPath(), 'utf8'), blocks = sharedBlocks(leanText);

  /* 1 the page uses the plan */
  const iShared = page.indexOf('<script src="shared.js"></script>'), iMain = page.indexOf('<script>');
  C.ok('index.html loads shared.js before its own script', iShared >= 0 && iMain > iShared);
  C.ok('index.html loads the lean only through JRTestShared.plan', /JRTestShared\.plan\(blocks\)/.test(page) && !/querySelectorAll\('script\[data-exp7-shared\]'\)\.forEach/.test(page));

  /* 2 the plan */
  const sctx = { window: {} }; vm.createContext(sctx); vm.runInContext(sharedJs, sctx, { filename: 'testpage/shared.js' });
  const S = sctx.window.JRTestShared;
  C.ok('shared.js defines JRTestShared.plan', !!S && typeof S.plan === 'function');
  if (!S) return C;
  const plan = S.plan(blocks);
  C.ok('one step for each shared block, in page order', plan.length === blocks.length && plan.every((p, i) => p.key === blocks[i].key));
  const typed = blocks.filter(b => b.type !== null && !/^jr-(wasm|font)/.test(b.key)).map(b => b.key);
  C.ok('the lean\'s data blocks are the art packs and circuit-wasm', DATA_KEYS.every(k => typed.indexOf(k) >= 0), typed.join(', '));
  blocks.forEach((b, i) => {
    const p = plan[i];
    if (/^jr-(wasm|font)/.test(b.key)) { C.ok(b.key + ': left out, src/ provides it', p.act === 'skip', p.act); return; }
    if (b.type !== null) {
      C.ok(b.key + ' (' + b.type + '): placed as data with its own attributes and text, never run', p.act === 'data' && p.text === b.text &&
        JSON.stringify(p.attrs) === JSON.stringify(b.attrs), p.act);
      return;
    }
    C.ok(b.key + ': runs from ' + (b.key === 'jrender' || b.key === 'jrender-images' ? 'src/' : 'the lean'), p.act === 'run' &&
      p.from === (b.key === 'jrender' || b.key === 'jrender-images' ? 'src' : 'lean'), p.act + ' ' + p.from);
    let err = ''; try { new vm.Script(p.text, { filename: 'lean/' + b.key + '.js' }); } catch (e) { err = e.message; }
    C.ok(b.key + ': compiles as a script', !err, err);
  });
  /* the old rule ran every block but the binaries: each data block is not a script */
  const old = blocks.filter(b => !/^jr-(wasm|font)/.test(b.key) && b.type !== null).filter(b => { try { new vm.Script(b.text); return false; } catch (e) { return e instanceof SyntaxError || e.name === 'SyntaxError'; } });
  C.info('data blocks the old page ran as scripts (each a SyntaxError)', old.length + ': ' + old.map(b => b.key).join(', '));

  /* 3 the plan carried out as the page does it */
  const bytes = {}; Object.keys(FILES).forEach(p => { bytes[FILES[p]] = fs.readFileSync(path.join(ROOT, 'src', p)); });
  const tags = [], errors = [];
  const byId = id => tags.find(t => t.getAttribute('id') === id) || null;
  const head = element('head'), body = element('body');
  const document = { getElementById: byId, createElement: element, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {},
    head, body, documentElement: element('html') };
  head.appendChild = function (c) { this.children.push(c); if (String(c.tagName) === 'SCRIPT') tags.push(c); return c; };
  const NOW = new Date('2026-11-14T12:00:00').getTime(), RealDate = Date;
  class FixedDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const ctx = { console: { log() {}, info() {}, warn() {}, error: (...a) => errors.push('console.error: ' + a.join(' ')) }, TextDecoder, TextEncoder, WebAssembly, URL, URLSearchParams,
    setTimeout, clearTimeout, performance, document, navigator: {}, atob, btoa, crypto: globalThis.crypto, structuredClone, queueMicrotask,
    requestAnimationFrame: f => setTimeout(f, 0), addEventListener() {}, removeEventListener() {}, location: { search: '', href: 'about:blank' },
    localStorage: { getItem() { return null; }, setItem() {} }, devicePixelRatio: 1, screen: { width: 0, height: 0 }, Date: FixedDate };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  /* src/'s binaries, base64 with no data-enc, as the page adds them */
  Object.keys(FILES).forEach(p => { const id = FILES[p]; if (/\.js$/.test(p)) return;
    const t = element('script'); t.type = 'text/plain'; t.setAttribute('type', 'text/plain'); t.setAttribute('id', id); t.textContent = bytes[id].toString('base64'); head.appendChild(t); });
  const dec = new TextDecoder();
  for (const p of plan) {
    if (p.act === 'run') { try { vm.runInContext(p.from === 'src' ? dec.decode(bytes[p.key]) : p.text, ctx, { filename: p.from + '/' + p.key + '.js' }); } catch (e) { errors.push(p.key + ': ' + e.message); } }
    else if (p.act === 'data') { const t = element('script'); p.attrs.forEach(a => t.setAttribute(a[0], a[1])); t.textContent = p.text; head.appendChild(t); }
  }
  C.ok('every script ran with no error', errors.length === 0, errors.join(' | '));
  const F = ctx.Exp7Fail;
  C.ok('nothing failed while the blocks loaded (no ART_MISSING, no CIRCUIT_FAILED)', !!F && F.records().length === 0, F && JSON.stringify(F.records()).slice(0, 600));
  if (ctx.JRViews) await ctx.JRViews.core();
  const pack = ctx.Exp7Art && ctx.Exp7Art.pack('budget');
  C.ok('Budget\'s art pack is assigned', !!pack && pack.name === 'budget-journal', pack ? pack.name : 'none');
  DATA_KEYS.forEach(k => { const t = byId(k); C.ok(k + ': in the page as a text/plain tag the lean\'s scripts can read', !!t && t.getAttribute('type') === 'text/plain' && t.textContent.length > 0); });
  C.ok('Exp7Lang starts from circuit-wasm', !!ctx.Exp7Lang && (await ctx.Exp7Lang.ready) === true, ctx.Exp7Lang && ctx.Exp7Lang.status());
  C.ok('Exp7Views.journal and Exp7Journal are there', !!ctx.Exp7Views && !!ctx.Exp7Views.journal && !!ctx.Exp7Journal);
  C.ok('still nothing failed after the Core booted', !!F && F.records().length === 0, F && JSON.stringify(F.records()).slice(0, 600));

  /* 4 src/ matches the extract the page names */
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'provenance/manifest.json'), 'utf8'));
  const sha = b => crypto.createHash('sha256').update(b).digest('hex');
  Object.keys(FILES).forEach(p => { const m = (man.files || []).find(f => f.path === p);
    C.ok('src/' + p + ' matches provenance/manifest.json', !!m && m.sha256 === sha(bytes[FILES[p]]), m ? m.sha256.slice(0, 12) + ' / ' + sha(bytes[FILES[p]]).slice(0, 12) : 'not in the manifest'); });
  C.info('the page\'s default lean', man.source.repo + '@' + man.source.sha.slice(0, 7) + ' (' + man.source.release_version + ')');
  return C;
}
