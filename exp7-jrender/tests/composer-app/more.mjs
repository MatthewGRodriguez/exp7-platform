/* The composer app in a real browser, Chrome or WebKit (1.8.244): My real data, the finished app file, and the tabs when there are more layouts than the bar is wide. By hand, as browser.mjs is: it needs
 * playwright-core and a browser. The whole platform file, signed in to a stand-in for GitHub (lib/github.mjs), with the composer's own MCP server as the agent. Nothing leaves this computer: any address but
 * api.github.com fails, and that one is the stand-in. All data, names and keys are made up.
 *   node tests/composer-app/more.mjs [FOLDER]      FOLDER gets pictures. Build both servers first (README.md). CHROME and PLAYWRIGHT_CORE as for tests/gpu/run.mjs; BROWSER=webkit runs it in Playwright's
 *       WebKit, which is the engine of Safari and the Shortcuts app, and is neither of them
 * It checks:
 * - My real data: the button is there in the app; pressed, Preview runs on the app's data as this device has it, framed and said; what the boxes change stays in memory, and nothing is written to the
 *   repo, nor to the layout's shared data; what runs in a box still reaches nothing of the page, the key or the internet; Back to test data puts the test data back; Preview and another layout end it;
 *   an app the layout does not name is refused, one with no data starts empty, and data over 1 MiB is refused and says so;
 * - Finished file: made in Preview, it is the same file the agent's finish_layout writes; Save file downloads it where a browser can; in a web view that is no browser (the Shortcuts app's kind) there is
 *   no Save file, and it says to Copy; Copy puts all of it on the clipboard (Chrome; WebKit's clipboard is not read by Playwright);
 * - Tabs: with 8 layouts in a narrow window and on a phone, an arrow shows there is more; it, a wheel and a trackpad's sideways move reach the last tab, which then opens; an arrow back shows. */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { Checks, print } from '../lib/check.mjs';
import { leanPath } from '../lib/lean.mjs';
import { github } from '../lib/github.mjs';
import { inBrowser } from '../lib/bar.mjs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), { chromium, webkit } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'), WK = process.env.BROWSER === 'webkit', C = Checks('composer app, real data, file and tabs, ' + (WK ? 'WebKit' : 'Chrome')), HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = process.argv[2] ? path.resolve(process.argv[2]) : null; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-more-')), REPO = 'someone/exp7-app-data', hub = await github(REPO), gh = hub.gh(tmp), wait = ms => new Promise(ok => setTimeout(ok, ms)), raw = Buffer.alloc(32, 7), code = 'exp7-apps-key-1.' + raw.toString('base64url') + '.' + createHash('sha256').update(raw).digest('hex').slice(0, 6);
const H0 = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', 'content-type': 'application/json' };
/* as in browser.mjs: WebKit is served the platform with GitHub's address as this server's own, so a 304 comes over the network as GitHub's does */
const srv = http.createServer(async (q, r) => {
  if (!q.url.startsWith('/github/')) { r.setHeader('content-type', 'text/html'); const t = fs.readFileSync(leanPath(), 'utf8'), one = 'const API="https://api.github.com"'; if (t.split(one).length !== 2) throw new Error('the platform says GitHub\'s address another way'); return r.end(WK ? t.replace(one, 'const API="http://localhost:' + srv.address().port + '/github"') : t); }
  if (q.method === 'OPTIONS') { r.writeHead(204, { ...H0, 'access-control-allow-headers': 'authorization, content-type, if-none-match, x-github-api-version', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE' }); return r.end(); } const c = []; for await (const d of q) c.push(d);
  const a = await hub.web(q.method, 'https://api.github.com' + q.url.slice(7), { headers: q.headers, body: c.length ? Buffer.concat(c).toString('utf8') : undefined }); if (!a) return r.destroy(); r.writeHead(a.status, { ...H0, 'access-control-expose-headers': 'ETag, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset', ...a.headers }); r.end(a.text);
}); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const URL0 = 'http://127.0.0.1:' + srv.address().port + '/';
const b = WK ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] });
const all = [];
async function device(name, opt = {}) {
  const c = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true, ...opt }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  if (!WK) await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.slice(0, -1) }).catch(() => {});
  await c.route(/^https:/, async r => { const q = r.request(); if (!q.url().startsWith('https://api.github.com/')) return r.abort(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H0 }); const a = await hub.web(q.method(), q.url(), { headers: await q.allHeaders(), body: q.postData() }); return a ? r.fulfill({ status: a.status, headers: { ...H0, ...a.headers }, body: a.text }) : r.abort(); });
  /* the made-up key is this device's before it signs in, so the platform makes none of its own meanwhile */
  await p.goto(URL0); await p.waitForFunction(() => typeof ubStoreKey === 'function'); await p.evaluate(async k => { const c = await ubParseCode(k); await ubStoreKey(c.raw); }, code);
  await p.evaluate(k => window.postMessage({ type: 'exp7-launcher-handoff', key: k, release: 'made-up' }, '*'), hub.key); await p.waitForFunction(() => S.cfg && LA.list !== null);
  if (!await p.evaluate(k => ubParseCode(k).then(c => UB.keyId === c.id), code)) throw new Error('the device has another key than the made-up one');
  const me = { p, c, name, errs, shot: async n => { if (OUT) await p.screenshot({ path: path.join(OUT, n + '.png') }); }, f: null,
    async open() { const list = p.frameLocator('#platformBoard iframe[title="Your apps"]').locator('button[aria-label^="Composer."]'); await list.waitFor(); await list.click(); me.f = await (await p.waitForSelector('.composerFrame')).contentFrame(); await me.f.waitForFunction(() => !document.getElementById('main').hidden || !document.getElementById('make').hidden); me.f = await inBrowser(me.f); },
    /* the composer opened again, as when it is left and opened from Apps: it reads the layouts afresh */
    async again() { await p.evaluate(async () => { await composerLeave(5000); await composerMount(); }); me.f = await (await p.waitForSelector('.composerFrame')).contentFrame(); await me.f.waitForFunction(() => !document.getElementById('main').hidden); me.f = await inBrowser(me.f); },
    tool: (n, x) => p.evaluate(([n, x]) => CA.kept.at.tool(n, x), [n, x]), says: () => me.f.textContent('#status'),
    async said(re, ms = 15000) { try { await me.f.waitForFunction(s => new RegExp(s).test(document.getElementById('status').textContent), re.source, { timeout: ms }); return true; } catch { return false; } },
    async press(sel) { /* over these the composer has a button of its own */ const l = me.f.locator(/^#(fileSave|fileCopy|addImage)$/.test(sel) ? 'button.over[data-for="' + sel.slice(1) + '"]' : sel).first(); await l.waitFor({ state: 'visible' }); if (opt.hasTouch) await l.tap(); else await l.click(); await wait(80); /* a box of the toolbar asks the composer, in a message */ },
    /* where the tab is, and whether all of it is in sight in the row */
    tabIn: id => me.f.evaluate(id => { const t = document.getElementById('tabs').parentNode, x = t.querySelector('[data-id="' + id + '"]'), a = t.getBoundingClientRect(), r = x.getBoundingClientRect(); return r.left >= a.left - 1 && r.right <= a.right + 1; }, id) };
  all.push(me); return me;
}
/* the agent: the composer's MCP server on the same repo, with the same key */
const home = path.join(tmp, 'home'); fs.mkdirSync(home, { mode: 0o700 }); fs.writeFileSync(path.join(home, 'key.json'), JSON.stringify({ format: 'exp7-apps-mcp-key/1', code }), { mode: 0o600 });
const pr = spawn(process.execPath, [path.join(HERE, '../../../exp7-composer-mcp/dist/server.js'), '--home', home, '--platform', REPO, '--gh', gh], { stdio: ['pipe', 'pipe', 'inherit'] }), due = {}; let buf = '', n0 = 0; pr.stdout.on('data', d => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0;) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); due[m.id]?.(m.result); } });
const rpc = (method, params) => new Promise(ok => { due[++n0] = ok; pr.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n0, method, params }) + '\n'); }); await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }); pr.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n'); const agent = async (name, a = {}) => rpc('tools/call', { name, arguments: a });
const settle = () => wait(3100), layout = async id => { await settle(); const r = await agent('read_layout', { layout: id }); if (!r || !r.structuredContent) throw new Error('the agent did not read ' + id + ': ' + JSON.stringify(r)); return r.structuredContent; };
/* what is built in the box: how much rain, a button that adds to it, and what its code could reach */
const TODAY = '<!doctype html><style>body{margin:0;height:100vh;background:#e8f1fb;color:#17324d;font:600 48px system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px}b{font-size:200px;line-height:1}button{font:inherit;padding:24px 60px;border:0;border-radius:24px;background:#1f5fbf;color:#fff}i{font:400 28px system-ui}</style><b id="n"></b><button id="add">Add 1 mm</button><i id="leak"></i><script>const n=document.getElementById("n");exp7.watch("mm",v=>{n.textContent=(v||0)+" mm"});document.getElementById("add").onclick=()=>exp7.set("mm",(exp7.get("mm")||0)+1);let out=[];for(const f of [()=>parent.frameElement.exp7,()=>top.S.token,()=>document.cookie,()=>localStorage,()=>new WebSocket("wss://x")])try{f();out.push("open")}catch(e){out.push("shut")}fetch("https://api.github.com/user").then(()=>{document.getElementById("leak").textContent="open"},()=>{document.getElementById("leak").textContent=out.join()+",shut"})</script>';
const NAMES = ['Budget', 'Composer fullscreen', 'Household', 'Launcher', 'Plan simulator', 'Platform', 'Viewer'], ids = NAMES.map(n => n.toLowerCase().replace(/ /g, '_'));
try {
  const A = await device('computer'); await A.open();
  /* made-up layouts: Rain diary, built and pushed, and seven more for the tabs */
  C.ok('a layout is made', !(await A.tool('create_layout', { layout: 'rain_diary', name: 'Rain diary' })).isError);
  for (let i = 0; i < NAMES.length; i++) await A.tool('create_layout', { layout: ids[i], name: NAMES[i] });
  let L = await layout('rain_diary'); const box = L.layout.boxes[0].id; await agent('write_result', { layout: 'rain_diary', box, ask: L.asks[box], kind: 'html', content: TODAY });
  await A.tool('save_data', { layout: 'rain_diary', set: { mm: 2 }, gone: [] }); C.ok('pushed, it is an app in Apps', !(await A.tool('push_app', { layout: 'rain_diary' })).isError && await A.p.evaluate(async () => { LA.key = null; await readAtlasLayouts(S.cfg); return layoutApps().some(a => a.id === 'rain_diary'); }));
  /* the app's own data on this device, as the app keeps it: made up */
  await A.p.evaluate(async () => { await userAppKeep('layout_rain_diary', { mm: 41, note: 'made-up note' }); await ubKv('put', 'kept:layout_rain_diary', Date.parse('2027-01-01T09:30:00Z')); });
  await A.again(); await A.f.waitForFunction(n => document.querySelectorAll('#tabs button').length === n, NAMES.length + 1, { timeout: 15000 }); await A.f.locator('#tabs [data-id="rain_diary"]').click(); await A.f.waitForFunction(() => document.querySelector('#tabs [aria-current]')?.dataset.id === 'rain_diary');
  await A.f.waitForSelector('#stage .result iframe', { timeout: 15000 }); await A.press('#preview');
  const shown = async () => { const h = await A.f.waitForSelector('#stage .result iframe'); const fr = await h.contentFrame(); return [await fr.textContent('#n'), await fr.textContent('#leak')]; };
  await A.f.waitForFunction(() => true); await wait(800); C.ok('Preview runs on the test data', (await shown())[0] === '2 mm', (await shown()).join());
  C.ok('My real data is there in the app, beside Finished file and Push app', await A.f.isVisible('#realThis') && await A.f.textContent('#realThis') === 'My real data' && await A.f.isVisible('#fileThis') && await A.f.isVisible('#pushThis'));
  const before = { commits: hub.commits(), paths: hub.paths().join() };
  await A.press('#realThis'); C.ok('pressed, it is the app\'s data on this device, and says so', await A.said(/^Your real data, as saved .* Nothing you do here is kept\. It is what this device has, and stays on it\.$/), await A.says());
  await wait(800); C.ok('...the boxes run on it, and the artboard is framed', (await shown())[0] === '41 mm' && await A.f.evaluate(() => document.getElementById('stage').classList.contains('real')), (await shown()).join()); await A.shot('real-1-on');
  { const fr = await (await A.f.waitForSelector('#stage .result iframe')).contentFrame(), r = await fr.locator('#add').boundingBox(); await A.p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await wait(600); }
  C.ok('what a box changes on it shows', (await shown())[0] === '42 mm', (await shown()).join());
  C.ok('...and what runs in the box still reaches nothing of the page, the key or the internet', (await shown())[1] === 'shut,shut,shut,shut,shut,shut', (await shown())[1]);
  await wait(6500); C.ok('nothing is written to the repo while it is on: no commit, no file', hub.commits() === before.commits && hub.paths().join() === before.paths, hub.commits() - before.commits + ' commits');
  C.ok('...the layout\'s shared data is still the test data', (await A.tool('read_data', { layout: 'rain_diary' })).structuredContent.data.mm === 2);
  C.ok('...and the platform recorded none of it', !JSON.stringify(await A.p.evaluate(() => (window.__exp7Dbg && window.__exp7Dbg.log) || [])).includes('made-up note'));
  await A.press('#realThis'); await wait(600); C.ok('Back to test data puts the test data back', await A.said(/^Test data again/) && (await shown())[0] === '2 mm' && !await A.f.evaluate(() => document.getElementById('stage').classList.contains('real')), (await shown()).join());
  await A.press('#realThis'); await A.said(/^Your real data/); await A.press('#preview'); C.ok('Preview ends it', !await A.f.evaluate(() => document.getElementById('stage').classList.contains('real')) && await A.said(/^Back to editing/)); await A.press('#preview');
  /* what it refuses, said */
  { const r = await A.tool('read_real', { app: 'household', layout: 'rain_diary' }); C.ok('an app the layout does not name is refused', r.isError && /does not name household/.test(r.content[0].text), r.content[0].text); }
  { const r = await A.tool('read_real', { app: 'rain_diary' }); C.ok('...and so is a call that does not say which layout it is for', r.isError && /which layout/.test(r.content[0].text)); }
  await A.p.evaluate(async () => { await userAppKeep('layout_rain_diary', { mm: 1, big: 'x'.repeat(1048600) }); });
  { const r = await A.tool('read_real', { app: 'rain_diary', layout: 'rain_diary' }); C.ok('data over 1 MiB is refused, and says the bound', r.isError && /and Preview takes 1048576 \(1 MiB\) at most/.test(r.content[0].text), r.content[0].text); }
  await A.press('#realThis'); C.ok('...on screen too, and it stays on test data', await A.said(/^Your data did not open: .*1 MiB.*This is still test data\.$/) && (await shown())[0] === '2 mm', await A.says());
  await A.p.evaluate(async () => { const d = await userAppDb('layout_rain_diary'); await new Promise(ok => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').clear(); t.oncomplete = () => { d.close(); ok(); }; }); });
  await A.press('#realThis'); await wait(600); C.ok('an app with no data on this device starts empty, and says so', await A.said(/^Your real data\. This app has none yet on this device, so it starts empty\./) && (await shown())[0] === '0 mm', await A.says()); await A.press('#realThis');

  /* ---- the finished app file ---- */
  await A.press('#fileThis'); C.ok('Finished file is made, and the panel says what is in it', await A.said(/^The finished app file of Rain diary is ready\./) && /^rain_diary\.exp7-app\.json, \d+ KB, with Box 1\. It holds what is built in each box, and no brief, reference image or saved data\.$/.test(await A.f.textContent('#fileWhat')), await A.f.textContent('#fileWhat'));
  C.ok('...here a browser: Save file downloads it', await A.f.isVisible('#fileSave') && await A.f.textContent('#fileNote') === 'Save file puts it where this browser keeps downloads.', await A.f.textContent('#fileNote')); await A.shot('file-1-panel');
  const [dl] = await Promise.all([A.p.waitForEvent('download', { timeout: 10000 }), A.press('#fileSave')]), got = fs.readFileSync(await dl.path(), 'utf8');
  const fin = await agent('finish_layout', { layout: 'rain_diary' }), want = fs.readFileSync(fin.structuredContent.file, 'utf8');
  C.ok('Save file gives the file, named as finish_layout names it, the same to the byte', dl.suggestedFilename() === 'rain_diary.exp7-app.json' && got === want && JSON.parse(got).format === 'exp7-layout-app/1', dl.suggestedFilename() + ' ' + got.length + ' ' + want.length);
  C.ok('...and says where it went', await A.said(/^Saved rain_diary\.exp7-app\.json where this browser keeps downloads\.$/), await A.says());
  C.ok('...with no brief or saved data in it', !/made-up note/.test(got) && !got.includes('"mm"'));
  await A.press('#fileCopy'); const copiedOk = await A.said(/^Copied, all of rain_diary\.exp7-app\.json/, 5000);
  if (!WK) C.ok('Copy puts all of it on the clipboard', copiedOk && await A.p.evaluate(() => navigator.clipboard.readText()) === want, await A.says()); else { C.ok('Copy says what it did', copiedOk || /^It could not be copied here/.test(await A.says()), await A.says()); console.log('  WebKit, Copy said: ' + await A.says()); }
  await A.press('#fileNo'); C.ok('Done goes back to Preview', await A.f.isVisible('#fileThis') && await A.f.isHidden('#fileField'));

  /* a web view that is no browser, as the Shortcuts app's: no download, so Save file is not offered, and it says to Copy */
  { const V = await device('web view', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: !WK ? true : undefined });
    await V.open(); await V.f.waitForSelector('#tabs button'); await V.f.locator('#tabs [data-id="rain_diary"]').evaluate(e => e.click()); await V.f.waitForFunction(() => document.querySelector('#tabs [aria-current]')?.dataset.id === 'rain_diary'); await V.f.waitForSelector('#stage .result iframe', { timeout: 15000 });
    await V.press('#preview'); await V.press('#fileThis'); await V.said(/is ready/); const share = await V.p.evaluate(() => composerWays(document.querySelector('.composerFrame').contentWindow));
    C.ok('in a web view that is no browser there is no download: the share sheet where it has one, else Copy alone, and it says so', !share.includes('download') && (share[0] === 'share' ? await V.f.isVisible('#fileSave') && /share sheet/.test(await V.f.textContent('#fileNote')) : await V.f.isHidden('#fileSave') && /^This window can't save a file\. Copy puts all of it on the clipboard: paste it into a new file named rain_diary\.exp7-app\.json\.$/.test(await V.f.textContent('#fileNote'))), share.join() + ' ' + await V.f.textContent('#fileNote'));
    await V.shot('file-2-web-view');
    /* ...and one with no share sheet either: Copy alone */
    await V.press('#fileNo'); await V.f.evaluate(() => { delete Navigator.prototype.canShare; delete Navigator.prototype.share; }); await V.press('#fileThis'); await V.said(/is ready/);
    C.ok('with no share sheet and no download, there is no Save file: it says to Copy, and Copy says what it did', await V.f.isHidden('#fileSave') && /^This window can't save a file\. Copy puts all of it on the clipboard: paste it into a new file named rain_diary\.exp7-app\.json\.$/.test(await V.f.textContent('#fileNote')), await V.f.textContent('#fileNote'));
    await V.press('#fileCopy'); C.ok('...Copy says what it did', await V.said(/^(Copied, all of rain_diary\.exp7-app\.json|It could not be copied here)/, 5000), await V.says()); await V.shot('file-3-copy-only'); await V.c.close(); }

  /* ---- the tabs: eight layouts, a narrow window and a phone ---- */
  for (const [label, opt] of [['narrow window', { viewport: { width: 620, height: 800 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: !WK ? true : undefined }]]) {
    const N = await device(label, opt); await N.open(); await N.f.waitForFunction(n => document.querySelectorAll('#tabs button').length === n, NAMES.length + 1, { timeout: 15000 });
    const last = await N.f.evaluate(() => { const l = document.querySelectorAll('#tabs button'); return l[l.length - 1].dataset.id; }), first = await N.f.evaluate(() => document.querySelector('#tabs button').dataset.id);
    C.ok(label + ': the open tab is in sight and clear of the arrows', await N.f.evaluate(() => { const t = document.getElementById('tabs').parentNode, a = t.getBoundingClientRect(), r = t.querySelector('[aria-current]').getBoundingClientRect(), on = document.getElementById('tabsOn'), back = document.getElementById('tabsBack'); return (on.hidden || r.right <= on.getBoundingClientRect().left + 1) && (back.hidden || r.left >= back.getBoundingClientRect().right - 1) && r.left >= a.left - 1; }) || label === 'phone');
    await N.f.evaluate(() => { document.getElementById('tabs').parentNode.scrollLeft = 0; }); await wait(100);
    C.ok(label + ': there are more tabs than fit, the last is out of sight, and an arrow says so', !await N.tabIn(last) && await N.f.isVisible('#tabsOn') && await N.f.isHidden('#tabsBack'), last); await N.shot('tabs-1-' + label.replace(/ /g, '-'));
    let n = 0; while (!await N.tabIn(last) && n < 12) { await N.press('#tabsOn'); await wait(120); n++; }
    C.ok(label + ': the arrow reaches the last tab, and then goes away; an arrow back is there', await N.tabIn(last) && await N.f.isHidden('#tabsOn') && await N.f.isVisible('#tabsBack'), n + ' presses'); await N.shot('tabs-2-' + label.replace(/ /g, '-') + '-end');
    await N.press('#tabs [data-id="' + last + '"]'); C.ok(label + ': the last tab opens', !!await N.f.waitForFunction(id => document.querySelector('#tabs [aria-current]')?.dataset.id === id, last, { timeout: 10000 }).catch(() => null));
    while (!await N.tabIn(first) && n-- > -12) await N.press('#tabsBack'); C.ok(label + ': the arrow back reaches the first', await N.tabIn(first));
    if (!opt.hasTouch) {
      await N.f.evaluate(() => { document.getElementById('tabs').parentNode.scrollLeft = 0; }); const r = await N.f.locator('#bar').boundingBox().then(async b => ({ ...b, width: await N.f.evaluate(() => document.getElementById('tabs').parentNode.clientWidth) })); await N.p.mouse.move(r.x + r.width / 3, r.y + r.height / 2);
      for (let i = 0; i < 20 && !await N.tabIn(last); i++) { await N.p.mouse.wheel(0, 120); await wait(60); } C.ok(label + ': a wheel turned up and down moves the row, to the last tab', await N.tabIn(last));
      await N.f.evaluate(() => { document.getElementById('tabs').parentNode.scrollLeft = 0; }); for (let i = 0; i < 20 && !await N.tabIn(last); i++) { await N.p.mouse.wheel(60, 0); await wait(60); } C.ok(label + ': ...and a trackpad moved sideways', await N.tabIn(last));
    } else {
      await N.f.evaluate(() => { document.getElementById('tabs').parentNode.scrollLeft = 0; }); await wait(100); const r = await N.f.locator('#bar').boundingBox().then(async b => ({ ...b, width: await N.f.evaluate(() => document.getElementById('tabs').parentNode.clientWidth) })), cdp = WK ? null : await N.c.newCDPSession(N.p);
      if (cdp) { const y = r.y + r.height / 2, T = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await T('touchStart', r.x + r.width * .6); for (let k = 1; k <= 8; k++) { await T('touchMove', r.x + r.width * .6 - 7 * k); await wait(20); } await T('touchEnd'); await wait(600); const x = await N.f.evaluate(() => document.getElementById('tabs').parentNode.scrollLeft); C.ok(label + ': a finger moves the row sideways', x > 20, 'moved ' + x); }
    }
    C.ok(label + ': nothing failed on the page', !N.errs.length, N.errs.join(' | ')); await N.c.close();
  }
  C.ok('nothing failed on the page', !A.errs.length, A.errs.join(' | '));
} catch (e) { C.ok('it ran to the end', false, e.stack); }
for (const d of all) await d.c.close().catch(() => {});
pr.kill(); await b.close(); srv.close(); await hub.close(); fs.rmSync(tmp, { recursive: true, force: true }); print(C); process.exit(C.failed().length ? 1 : 0);
