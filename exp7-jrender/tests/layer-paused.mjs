/* Layer paused (1.8.201): the paused apps' packages are out of the lean.
 * Matthew, 2026-12-20: "Paused blocks out", then his fuller brief (group A out without new launchers; trace group B and take it
 * out). apppkg (the old Exp7 demo), budgetpkg (Budget's page) and Budget's own scripts and data (atlas, eval, budget-rules,
 * runtime-factory, exp7-views, views-host, budget-flows, art-budget-journal, screens-budget, journal-views) move from
 * exp7-platform-lean.html into exp7-platform/exp7-paused-apps.json, which the lean names by its SHA-256 (and each package by its
 * own). art-exp7-views stays: it is the composer's own art pack. The lean reads the file only when a paused app opens, or a Budget
 * copy or instance in the composer: from this computer if it was kept, else from GitHub at ue6-main, keeping it only if its SHA-256
 * is the named one, and runs Budget's scripts once, in their order. Strict fail and carry on: a file that cannot be read, is not that
 * one, or whose script does not run, fails what asked for it alone, saying why; nothing is hashed, read or run at start.
 * Checked on the lean's own text and on its shell functions run with stand-ins for fetch and IndexedDB [MOCK]. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Checks } from './lib/check.mjs';
import { blocksOf, pausedPath, loadLean } from './lib/lean.mjs';

const sha = b => crypto.createHash('sha256').update(b).digest('hex');

export async function layerPaused(load) {
  const C = Checks('paused'), W = await load(), file = W.__file, lean = fs.readFileSync(file, 'utf8'), own = blocksOf(lean);
  const sh = (own.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
  const ver = (/SHELL_VERSION="1\.8\.(\d+)"/.exec(sh) || [])[1];
  C.ok('the lean says 1.8.201 or later', +ver >= 201, ver);
  const GB = ['atlas', 'eval', 'budget-rules', 'runtime-factory', 'exp7-views', 'views-host', 'budget-flows', 'art-budget-journal', 'screens-budget', 'journal-views'];
  C.ok('the lean holds no apppkg or budgetpkg block, and nothing reads one by id', !own.some(b => b.id === 'apppkg' || b.id === 'budgetpkg') && !/getElementById\("(apppkg|budgetpkg)"\)/.test(lean));
  C.ok('the lean holds none of Budget\'s scripts or data (group B); the composer\'s art pack art-exp7-views stays', GB.every(n => !own.some(b => (b.key || b.id) === n)) && own.some(b => b.id === 'art-exp7-views'));
  const P = /const PAUSED_FILE=Object\.freeze\((\{[^}]*\})\);/.exec(sh), PF = P ? Function('return ' + P[1])() : null;
  C.ok('the lean names the paused file: MatthewGRodriguez/exp7-platform at ue6-main, exp7-platform/exp7-paused-apps.json, its SHA-256 and each package\'s',
    !!PF && PF.owner === 'MatthewGRodriguez' && PF.repo === 'exp7-platform' && PF.ref === 'ue6-main' && PF.path === 'exp7-platform/exp7-paused-apps.json' && ['sha256', 'apppkg', 'budgetpkg'].every(k => /^[0-9a-f]{64}$/.test(PF[k])), P && P[1]);
  const pf = pausedPath(file), text = fs.existsSync(pf) ? fs.readFileSync(pf) : null, J = text ? JSON.parse(text.toString('utf8')) : null;
  C.ok('the paused file next to the lean is the one it names (SHA-256 of its bytes)', !!text && !!PF && sha(text) === PF.sha256, text && sha(text));
  C.ok('it is exp7-paused-apps/1 with apppkg and budgetpkg, each with its SHA-256 (of the decoded bytes) as the lean names it',
    !!J && J.format === 'exp7-paused-apps/1' && ['apppkg', 'budgetpkg'].every(k => J.packages[k] && J.packages[k].sha256 === PF[k] && sha(Buffer.from(J.packages[k].b64, 'base64')) === PF[k]));
  C.ok('...and Budget\'s ten blocks in their lean order, each with its attributes, the lean block it followed and its SHA-256', !!J && J.blocks.map(b => b.name).join() === GB.join() && J.blocks.every(b => typeof b.attrs === 'string' && typeof b.after === 'string' && sha(Buffer.from(b.code, 'utf8')) === b.sha256));
  C.ok('the built-in fingerprint is the apppkg one, so a package state kept by an earlier release still names the built-in', /const BUILTIN_SHA=PAUSED_FILE\.apppkg;/.test(sh));
  const app = J ? Buffer.from(J.packages.apppkg.b64, 'base64').toString('utf8') : '', bud = J ? Buffer.from(J.packages.budgetpkg.b64, 'base64').toString('utf8') : '';
  C.ok('the packages are pages: the old demo ("Exp7 lean candidate") and Budget\'s page', /^<!doctype html>/i.test(app) && /Exp7 lean candidate/.test(app) && /^<!doctype html>/i.test(bud) && /<title>Budget/.test(bud));
  const rel = path.join(path.dirname(file), 'release.json');
  if (fs.existsSync(rel)) { const R = JSON.parse(fs.readFileSync(rel, 'utf8'));
    C.ok('release.json names the lean and, beside it, the paused file with the same SHA-256', R.sha256 === sha(fs.readFileSync(file)) && !!R.paused && R.paused.file === PF.path && R.paused.sha256 === PF.sha256 && R.version === '1.8.' + ver, JSON.stringify(R.paused)); }
  C.ok('the test loader puts the file\'s blocks back where they were, tagged, for the layers written for the whole document', ['apppkg', 'budgetpkg'].every(k => { const b = W.__blocks.find(x => x.id === k); return b && b.paused === k && b.code === J.packages[k].b64; })
    && J.blocks.every(x => { const b = W.__blocks.find(y => y.paused === x.name); return b && (b.code === x.code || x.name === 'journal-views' /* the runner's patch exposes entriesForDay there */); }) && W.__blocks.findIndex(b => b.paused === 'atlas') === W.__blocks.findIndex(b => b.key === 'jbp') + 1);

  /* the trace, in Node: the lean alone (no paused file) loads with nothing failing, none of group B exists, and the composer, its
     art pack, the circuit language and a kept atlas work */
  { const A = await loadLean(file, { noPaused: true }), FA = A.Exp7Fail;
    const globals = ['JAtlasModel', 'JAtlasEval', 'BudgetRules', 'JA_RUNTIME_FACTORY', 'JAtlas', 'JW', 'Exp7Views', 'JVS', 'JRO', 'BudgetFlows', 'Exp7Journal'];
    C.ok('[trace] the lean alone: nothing failed while it loaded, and none of group B\'s globals or data blocks exist', FA.records().length === 0 && globals.every(g => A[g] === undefined) && A.document.getElementById('screens-budget') === null && A.document.getElementById('art-budget-journal') === null, JSON.stringify([FA.records().slice(0, 3), globals.filter(g => A[g] !== undefined)]));
    C.ok('[trace] ...the composer is open with its art pack (art-exp7-views), Budget is not', A.Exp7Apps.opened().includes('composer') && !A.Exp7Apps.opened().includes('budget') && !!A.Exp7Art.pack('composer') && A.Exp7Composer.VERSION === 12, JSON.stringify(A.Exp7Apps.opened()));
    const L = A.Exp7Lang; await L.ready; FA.clear();
    const c = L.load('pausedtrace', 'atlas := struct{items:[string]int, total:int}\nAdd(K:string, N:int)<transacts><decides>:void =\n  set Atlas.items[K] = N\n  set Atlas.total += N\nE.Subscribe(Add)\n', [], ['items', 'total'], []);
    const K = c === FA.FAIL ? null : L.keep(c, { items: {}, total: 0 }), r = K ? K.fire('E', { K: 'a', N: 3 }) : null;
    C.ok('[trace] ...a made-up app\'s circuit loads and a kept atlas fires', !!K && r !== FA.FAIL && JSON.stringify(K.atlas()) === '{"items":{"a":3},"total":3}' && FA.records().length === 0, JSON.stringify([r, K && K.atlas(), FA.records()])); }

  /* the trace, on the text: a name views-host (the one group B script with top-level declarations) declares at its top level is
     not named bare by any script left in the lean, but where that script declares the same name itself. The Chrome trace found one,
     guardTextFieldPointer, which the shell's text fields called; the shell has its own since. Five short names the scan cannot
     tell from locals are listed and were read by hand: pick (a jrender method, composer and shell locals), w (slab-config's
     parameter), sg (an exp7-vm local), setView (a slab-config method), taken (a shell local). */
  { const strip = c => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');
    const top = new Set(); J.blocks.forEach(b => { if (/text\/plain/.test(b.attrs)) return;
      for (const m of b.code.matchAll(/^(?:async\s+)?(?:function\s*\*?\s*([A-Za-z_$][\w$]*)|(?:const|let|var|class)\s+([A-Za-z_$][\w$]*))/gm)) top.add(m[1] || m[2]);
      for (const m of b.code.matchAll(/^(?:const|let|var)\s+([^;\n]*)/gm)) for (const n of m[1].matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g)) top.add(n[1]); });
    const KNOWN = new Set(['pick', 'w', 'sg', 'setView', 'taken']), found = [];
    own.filter(b => !b.type).forEach(b => { const c = strip(b.code);
      for (const g of top) { if (KNOWN.has(g)) continue; const e = g.replace(/[$]/g, '\\$&');
        if (!new RegExp('(?<![\\w$.])' + e + '(?![\\w$])').test(c)) continue;
        if (new RegExp('(?:function|const|let|var|class)\\s+' + e + '\\b').test(c)) continue;
        if (new RegExp('(?<![\\w$.])' + e + '(?![\\w$])\\s*(?:,[^)]*)?\\)\\s*(?:=>|\\{)').test(c)) continue;
        found.push((b.key || b.id || 'shell') + ':' + g); } });
    C.ok('[trace] no script left in the lean names one of views-host\'s top-level declarations it does not declare itself (' + top.size + ' names; guardTextFieldPointer is the shell\'s own)', top.size > 100 && found.length === 0 && /^function guardTextFieldPointer\(\)\{/m.test(sh), JSON.stringify(found)); }

  /* start: nothing is hashed or fetched */
  const start = sh.slice(sh.lastIndexOf('(async()=>{try{'));
  C.ok('at start the shell neither hashes a package nor reads the paused file (no sha256bytes, no pausedRead, no builtinText in the start)', !!start && !/sha256bytes|pausedRead|builtinText|appHtml/.test(start.slice(0, start.indexOf('catch(e){rec("startup"'))));
  C.ok('only the paused apps (the demo, Budget\'s page and Budget\'s mount) and the composer\'s Budget copies and instances load the paused file', (sh.match(/await pausedLoad\(\)/g) || []).length === 5 && /async function builtinText\(\)\{if\(BUILTIN_TEXT===null\)\{const g=await pausedLoad\(\)/.test(sh) && /async function appHtml\(appId\)\{if\(appId==="budget"\)\{const g=await pausedLoad\(\)/.test(sh)
    && /if\(slot==="budget"\)\{const P=await pausedLoad\(\);if\(P\.why\)/.test(sh) && /async function underPreview\(on\)\{[^\n]*\n const P=await pausedLoad\(\);if\(P\.why\)return no\(/.test(sh) && /async function composerAppLayout\(id\)\{[^\n]*\n[^\n]*\n const P=await pausedLoad\(\);if\(P\.why\)return composerNote\(/.test(sh));
  C.ok('the shell names Exp7Journal only after loading the paused file', [...sh.matchAll(/window\.Exp7Journal/g)].every(m => /pausedLoad|pausedRun|underPreview|composerAppLayout|budgetRunFor/.test(sh.slice(Math.max(0, sh.lastIndexOf('\nasync function', m.index), sh.lastIndexOf('\nfunction', m.index)), m.index))));
  C.ok('the fingerprint line says it is not read yet until a paused app opens (no MISMATCH before)', /M\.builtinDigestOK===true\?"ok":M\.builtinDigestOK===false\?"MISMATCH":"not read yet \(read when a paused app opens\)"/.test(sh) && /builtinDigestOK:null\}/.test(sh));
  C.ok('opening Budget\'s page that could not be read fails that app, saying why; the demo\'s missing package fails its mount', /t=await appHtml\("budget"\);st=\{active:\{label:g\.label\}\};if\(t==null\)\{M\.appMount=\{[^}]*error:"Budget's page could not be read \(see the failure records\)"/.test(sh) && /t=await pkgText\(st\.active\);if\(t==null\)\{rec\("app_mount","fail","package data missing"\);return\}/.test(sh));

  /* the shell's own functions, with stand-ins */
  const fn1 = n => { const m3 = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m3) throw new Error('no ' + n + ' in the shell');
    const rest = sh.slice(m3.index), e = /\n(?=(?:async )?function |\/\*|const |let |addEventListener)/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
  const names = ['b64text', 'pausedRead', 'pausedFetch', 'pausedRun', 'pausedLoad', 'builtinText', 'appHtml'];
  const mk = (pf0, serve, onAppend) => {
    const env = { fetches: [], recs: [], kv: new Map(), appended: [], marks: 0 }, M = { builtinDigestOK: null }, listeners = [];
    const win = { Exp7Apps: { opened: () => env.appended.some(e => e.attrs['data-exp7-paused'] === 'journal-views') ? ['composer', 'budget'] : ['composer'] },
      addEventListener: (t, f) => { if (t === 'error') listeners.push(f); }, removeEventListener: (t, f) => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); } };
    const document = { createElement: t => ({ tag: t, attrs: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v; } }),
      head: { appendChild: el => { env.appended.push(el); if (el.attrs['data-exp7-paused'] === 'journal-views') win.Exp7Journal = {}; if (onAppend) onAppend(el, m => listeners.forEach(f => f({ message: m }))); return el; } } };
    const fetch = async (u, o) => { env.fetches.push([u, o && o.cache]); const r = serve(u); if (r === 'offline') throw new TypeError('Failed to fetch'); return { ok: r.status === 200, status: r.status, text: async () => r.text }; };
    const src = 'const PAUSED_FILE=Object.freeze(' + JSON.stringify(pf0) + ');let BUILTIN_TEXT=null,PAUSED_GOT=null,PAUSED_RAN=null;\n' + names.map(fn1).join('\n');
    const f = new Function('fetch', 'window', 'document', 'markShellSharedScripts', 'kvGet', 'kvPut', 'sha256', 'sha256bytes', 'rec', 'M', 'atob', 'TextDecoder', src + '\nreturn {' + names.join(',') + '};')(fetch, win, document, () => { env.marks++; },
      async k => env.kv.get(k), async (k, v) => { env.kv.set(k, v); }, async s0 => sha(Buffer.from(s0, 'utf8')), async b => sha(Buffer.from(b.trim(), 'base64')),
      (k, st, d) => env.recs.push(k + ':' + st + ':' + (typeof d === 'string' ? d : JSON.stringify(d))), M, atob, TextDecoder);
    return { f, env, M };
  };
  const url = 'https://raw.githubusercontent.com/MatthewGRodriguez/exp7-platform/ue6-main/exp7-platform/exp7-paused-apps.json', ftext = text ? text.toString('utf8') : '';
  { const A = mk(PF, u => u === url ? { status: 200, text: ftext } : { status: 404, text: '' });
    const t1 = await A.f.builtinText(), b1 = await A.f.appHtml('budget'), t2 = await A.f.builtinText();
    C.ok('first open: the file is read once from GitHub at ue6-main (no-store), kept on this computer under its SHA-256, the demo\'s page and Budget\'s come back, the fingerprint is ok',
      t1 === app && b1 === bud && t2 === app && A.env.fetches.length === 1 && A.env.fetches[0][0] === url && A.env.fetches[0][1] === 'no-store' && A.env.kv.get('global|paused:' + PF.sha256) === ftext && A.M.builtinDigestOK === true && A.env.recs.join() === 'paused_run:pass:{"blocks":10},paused_read:pass:{"from":"GitHub"}', JSON.stringify([A.env.fetches, A.env.recs]));
    C.ok('...Budget\'s ten blocks go into the page once, in their order, as script elements with their own attributes and code, tagged data-exp7-paused, then marked as the shell\'s shared scripts',
      A.env.appended.length === 10 && A.env.appended.map(e => e.attrs['data-exp7-paused']).join() === GB.join() && A.env.appended.every((e, i) => e.tag === 'script' && e.textContent === J.blocks[i].code && Object.entries(Object.fromEntries([...J.blocks[i].attrs.matchAll(/([a-zA-Z0-9-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]))).every(([k, v]) => e.attrs[k] === v)) && A.env.marks === 1, JSON.stringify(A.env.appended.map(e => e.attrs)));
    const B = mk(PF, () => { throw new Error('no fetch expected'); }); B.env.kv.set('global|paused:' + PF.sha256, ftext);
    const b2 = await B.f.appHtml('budget'), t3 = await B.f.builtinText();
    C.ok('a later start with the file kept here reads it from this computer, with no request', b2 === bud && t3 === app && B.env.fetches.length === 0 && B.env.recs.join() === 'paused_run:pass:{"blocks":10},paused_read:pass:{"from":"this computer"}', JSON.stringify(B.env.recs));
    const T = mk(PF, u => u === url ? { status: 200, text: ftext } : { status: 404, text: '' }, (el, fire) => { if (el.attrs['data-exp7-paused'] === 'budget-flows') fire('BudgetFlows is not defined'); });
    const tt = await T.f.builtinText(), tb = await T.f.appHtml('budget');
    C.ok('a script of the file that throws fails the paused app alone, saying which error; the scripts are not put in twice', tt === null && tb === null && T.env.appended.length === 10 && T.M.builtinDigestOK === false && T.env.recs.join() === "paused_run:fail:a script of the paused apps' file did not run: BudgetFlows is not defined", JSON.stringify(T.env.recs));
    const D = mk(PF, u => u === url ? { status: 200, text: ftext } : { status: 404, text: '' }); D.env.kv.set('global|paused:' + PF.sha256, ftext.slice(0, -10) + 'x"}}}\n');
    C.ok('a kept copy that is not the named one is not used: the file is read again from GitHub and kept', await D.f.builtinText() === app && D.env.fetches.length === 1 && D.env.kv.get('global|paused:' + PF.sha256) === ftext); }
  { const other = ftext.replace('"note":"', '"note":"changed. ');
    const E = mk(PF, () => ({ status: 200, text: other }));
    const t = await E.f.builtinText(), b = await E.f.appHtml('budget');
    C.ok('a file at ue6-main that is not the one this release names (a later release changed it) fails the paused app alone, saying why; nothing is kept; the fingerprint says MISMATCH',
      t === null && b === null && E.M.builtinDigestOK === false && E.env.kv.size === 0 && E.env.appended.length === 0 && E.env.recs.length === 2 && E.env.recs.every(r => r === "paused_read:fail:the paused apps' file at ue6-main is not the one this release names (its SHA-256 differs)"), JSON.stringify(E.env.recs));
    C.ok('...and a failed read is not remembered: each open tries again (two opens, two requests)', E.env.fetches.length === 2);
    const O = mk(PF, () => 'offline'), N = mk(PF, () => ({ status: 404, text: '' }));
    await O.f.builtinText(); await N.f.appHtml('budget');
    C.ok('offline, or the file missing at ue6-main, fails the paused app saying so', O.env.recs.join() === "paused_read:fail:the paused apps' file could not be read (offline)" && N.env.recs.join() === "paused_read:fail:the paused apps' file could not be read (404)", JSON.stringify([O.env.recs, N.env.recs]));
    const bad = JSON.parse(ftext); bad.packages.budgetpkg.b64 = Buffer.from('<!doctype html><title>Budget</title>changed').toString('base64'); const badText = JSON.stringify(bad) + '\n';
    const pfBad = Object.assign({}, PF, { sha256: sha(Buffer.from(badText)) }), G = mk(pfBad, () => ({ status: 200, text: badText }));
    const gb = await G.f.appHtml('budget');
    C.ok('a file that is the named one but whose package is not (its own SHA-256 differs) is refused, saying which', gb === null && G.env.recs.join() === "paused_read:fail:budgetpkg in the paused apps' file is not the one this release names", JSON.stringify(G.env.recs));
    const nj = 'not json\n', H = mk(Object.assign({}, PF, { sha256: sha(Buffer.from(nj)) }), () => ({ status: 200, text: nj }));
    const wf = JSON.stringify({ format: 'exp7-paused-apps/0' }) + '\n', I = mk(Object.assign({}, PF, { sha256: sha(Buffer.from(wf)) }), () => ({ status: 200, text: wf }));
    await H.f.builtinText(); await I.f.builtinText();
    C.ok('a file that is not JSON, or not exp7-paused-apps/1, is refused saying so', H.env.recs.join() === "paused_read:fail:the paused apps' file is not JSON" && I.env.recs.join() === "paused_read:fail:the paused apps' file is not exp7-paused-apps/1", JSON.stringify([H.env.recs, I.env.recs]));
    C.ok('appHtml of anything but Budget reads nothing', await mk(PF, () => { throw new Error('no'); }).f.appHtml('exp7') === null); }
  return C;
}
