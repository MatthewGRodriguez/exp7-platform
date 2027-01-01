/* Layer composeronline (exp7-composer-mcp 0.8.0; Matthew 2026-12-29: the composer on his phone, from his Mac, with no use of GitHub):
 * the composer over HTTP behind its sign-in. Needs exp7-composer-mcp built first, as composermcp does.
 * - nothing answers without a sign-in but how to sign in: the 401 names the resource page, which names the sign-in's own address;
 * - Claude's whole way in works (registration, the page, the passcode, a code with PKCE, tokens), and then the same tools and screen
 *   as over stdio; what is not Claude's own address, has no PKCE, or has a wrong or used code gets nothing;
 * - wrong passcodes shut the sign-in, for one address after 5 and for all after 50, for 15 minutes, and the right one does not open it;
 * - tokens end after an hour and are renewed; the same renewal asked for twice at once is answered the same; an old one used later ends
 *   that sign-in; signing out ends them all at once, and a restart does not;
 * - another host name, another path, and requests through the tunnel from addresses that are not Anthropic's are refused;
 * - the door folder holds no passcode and no token, and only its owner can read it; the log names neither;
 * - two composers saving one layout at the same moment lose nothing.
 * The public address, the tunnel and Claude itself are not here: Matthew checks those. Made-up data only. */
import { Checks } from './lib/check.mjs';
import { MCP_DIR } from './layer-composer-mcp.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export async function layerComposerOnline() {
  const C = Checks('composeronline'), dist = n => path.join(MCP_DIR, 'dist', n);
  if (!fs.existsSync(dist('online.js'))) { C.ok('exp7-composer-mcp is built (npm install && npm run build)', false, dist('online.js') + ' is missing'); return C; }
  const req = createRequire(path.join(MCP_DIR, 'package.json')), { Client, StreamableHTTPClientTransport } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/client')).href);
  const { Door, setPasscode, BACK } = await import(pathToFileURL(dist('door.js')).href), { fromClaude } = await import(pathToFileURL(dist('online.js')).href);
  const { Layouts } = await import(pathToFileURL(dist('layouts.js')).href), { Local } = await import(pathToFileURL(dist('local.js')).href), { loadGeometry } = await import(pathToFileURL(dist('geometry.js')).href);
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-online-'))), dir = path.join(tmp, 'layouts'), doorDir = path.join(tmp, 'door'), PASS = 'made up for a test';
  fs.mkdirSync(dir);
  const HOST = 'composer.example.com', URL_ = 'https://' + HOST + '/mcp', port = 20000 + Math.floor(Math.random() * 20000);
  const sha = s => createHash('sha256').update(s).digest('base64url'), ask = verifier => ({ client_id: 'claude', redirect_uri: BACK[0], response_type: 'code', code_challenge: sha(verifier), code_challenge_method: 'S256', state: 'a state', resource: URL_ });
  let log = '', child;
  const run = more => spawnSync(process.execPath, [dist('server.js'), ...more], { encoding: 'utf8', timeout: 10000 });
  const start = async (more = []) => {
    child = spawn(process.execPath, [dist('server.js'), '--dir', dir, '--online', URL_, '--port', String(port), '--door', doorDir, ...more], { stdio: ['ignore', 'ignore', 'pipe'] });
    child.stderr.on('data', d => { log += d; }); const n = log.length;
    for (let i = 0; i < 200 && !log.slice(n).includes('online at'); i++) await new Promise(r => setTimeout(r, 25));
  };
  const stop = () => new Promise(r => { child.on('exit', r); child.kill(); });
  /* asked as the tunnel asks: to 127.0.0.1, with the public host name */
  const hit = (method, at, { headers = {}, body, host = HOST } = {}) => new Promise((ok, no) => {
    const q = http.request({ host: '127.0.0.1', port, method, path: at, headers: { host, ...headers } }, r => { let s = ''; r.on('data', d => { s += d; }); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: s, json: () => JSON.parse(s) })); });
    q.on('error', no); q.end(body);
  });
  const formed = (at, x, headers = {}) => hit('POST', at, { headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(x).toString() });
  try {
    /* ---- before it starts ---- */
    { const r = run(['--dir', dir, '--online', URL_, '--port', String(port), '--door', doorDir]); C.ok('it does not go online without a passcode, and says so', r.status === 1 && /no passcode yet/.test(r.stderr), r.stderr); }
    C.ok('a short passcode is refused', /12 to 200/.test(setPasscode(doorDir, 'short')));
    C.ok('a passcode is set', setPasscode(doorDir, PASS) === null);
    C.ok('only its owner can read the door folder and its files', (fs.statSync(doorDir).mode & 0o777) === 0o700 && fs.readdirSync(doorDir).every(f => (fs.statSync(path.join(doorDir, f)).mode & 0o777) === 0o600));
    { const inside = path.join(dir, 'door'); setPasscode(inside, PASS); const r = run(['--dir', dir, '--online', URL_, '--port', String(port), '--door', inside]); C.ok('a door folder among the layouts is refused', r.status === 1 && /layouts' folder/.test(r.stderr), r.stderr); fs.rmSync(inside, { recursive: true }); }
    { const r = run(['--dir', dir, '--online', 'http://' + HOST + '/mcp', '--port', String(port), '--door', doorDir]); C.ok('an address that is not https is refused', r.status === 1 && /https/.test(r.stderr), r.stderr); }
    await start();

    /* ---- what answers without a sign-in ---- */
    const none = await hit('POST', '/mcp', { headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' }), about = (/resource_metadata="([^"]+)"/.exec(none.headers['www-authenticate'] || '') || [])[1];
    C.ok('the tools are shut without a sign-in, and the answer names where to read how', none.status === 401 && about === 'https://' + HOST + '/.well-known/oauth-protected-resource/mcp', none.headers['www-authenticate']);
    const res = (await hit('GET', new URL(about).pathname)).json(), as = (await hit('GET', '/.well-known/oauth-authorization-server')).json();
    C.ok('the resource page names this exact address and the sign-in', res.resource === URL_ && res.authorization_servers[0] === as.issuer && as.issuer === 'https://' + HOST, JSON.stringify(res));
    C.ok('the sign-in asks for PKCE with S256 and keeps no client secret', JSON.stringify(as.code_challenge_methods_supported) === '["S256"]' && JSON.stringify(as.token_endpoint_auth_methods_supported) === '["none"]');
    { const w = []; for (const [m, p] of [['GET', '/'], ['GET', '/index.html'], ['GET', '/mcp/../passcode.json'], ['GET', '/token'], ['PUT', '/authorize'], ['GET', '/register'], ['GET', '/mcp2']]) { const r = await hit(m, p); if (r.status !== 404) w.push(m + ' ' + p + ' ' + r.status); } C.ok('no other path is there', w.length === 0, w.join('; ')); }
    C.ok('another host name is refused', (await hit('GET', '/.well-known/oauth-authorization-server', { host: 'evil.example.com' })).status === 421 && (await hit('POST', '/mcp', { host: '127.0.0.1:' + port })).status === 421);

    /* ---- registration and the page ---- */
    const reg = u => hit('POST', '/register', { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'Claude', redirect_uris: u }) });
    { const a = await reg([BACK[0]]), b = await reg(['https://evil.example.com/back']), c = await hit('POST', '/register', { body: 'not json' }); C.ok('Claude\'s own address can be registered, and no other', a.status === 201 && a.json().client_id === 'claude' && b.status === 400 && c.status === 400); }
    const v = randomBytes(32).toString('base64url'), q = ask(v), page = await hit('GET', '/authorize?' + new URLSearchParams(q));
    C.ok('the page asks for the passcode, says where the sign-in goes, and can\'t be framed', page.status === 200 && /type="password"/.test(page.body) && page.body.includes('claude.ai') && /frame-ancestors 'none'/.test(page.headers['content-security-policy']));
    { const w = []; for (const [k, x] of [['redirect_uri', 'https://evil.example.com/back'], ['redirect_uri', BACK[0] + '/../x'], ['code_challenge', ''], ['code_challenge_method', 'plain'], ['response_type', 'token'], ['client_id', 'other'], ['resource', 'https://other.example.com/mcp']]) { const g = await hit('GET', '/authorize?' + new URLSearchParams({ ...q, [k]: x })), p = await formed('/authorize', { ...q, [k]: x, passcode: PASS }); if (g.status !== 400 || p.status !== 400 || p.headers.location) w.push(k + '=' + x); } C.ok('a sign-in for anyone else, or without PKCE, is refused even with the passcode', w.length === 0, w.join('; ')); }
    C.ok('what the address brings is text on the page, never markup', !(await hit('GET', '/authorize?' + new URLSearchParams({ ...q, state: '"><script>x</script>' }))).body.includes('<script>'));

    /* ---- the way in ---- */
    const wrong = await formed('/authorize', { ...q, passcode: 'not the passcode' }); C.ok('a wrong passcode gets the page again and no code', wrong.status === 403 && !wrong.headers.location && /not the passcode/.test(wrong.body));
    const codeFor = async x => { const r = await formed('/authorize', { ...x, passcode: PASS }); return new URL(r.headers.location || 'https://none.example.com/').searchParams.get('code'); };
    const right = await formed('/authorize', { ...q, passcode: PASS }), to = new URL(right.headers.location || 'https://none.example.com/');
    C.ok('the passcode sends Claude a code, with the state it gave', right.status === 303 && to.origin + to.pathname === BACK[0] && !!to.searchParams.get('code') && to.searchParams.get('state') === 'a state');
    const swap = (code, verifier) => formed('/token', { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: BACK[0], client_id: 'claude' });
    { const c = await codeFor(q), a = await swap(c, 'x'.repeat(43)), b = await swap(c, v); C.ok('a code with the wrong verifier gets nothing, and is spent', a.status === 400 && a.json().error === 'invalid_grant' && b.status === 400); }
    const first = await swap(to.searchParams.get('code'), v), T = first.json(); C.ok('the code gives tokens for an hour', first.status === 200 && T.token_type === 'Bearer' && T.expires_in === 3600 && !!T.refresh_token);
    C.ok('a code works once', (await swap(to.searchParams.get('code'), v)).status === 400);

    /* ---- the composer behind it ---- */
    const composer = async access => {
      const c = new Client({ name: 'online-test', version: '1' }, { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } });
      /* node's fetch sets Host itself, so the public address is asked for through hit() */
      const viaTunnel = async (u, i = {}) => { const h = Object.fromEntries(new Headers(i.headers)); const r = await hit(i.method || 'GET', new URL(u).pathname, { headers: h, body: i.body }); return new Response([202, 204].includes(r.status) ? null : r.body, { status: r.status, headers: Object.entries(r.headers).filter(([k]) => k !== 'transfer-encoding' && k !== 'connection') }); };
      await c.connect(new StreamableHTTPClientTransport(new URL(URL_), { fetch: viaTunnel, requestInit: { headers: { authorization: 'Bearer ' + access } } })); return c;
    };
    const cl = await composer(T.access_token), tools = (await cl.listTools()).tools.map(t => t.name), screen = (await cl.readResource({ uri: 'ui://exp7-composer/composer.html' })).contents[0];
    C.ok('the same tools are there', ['open_composer', 'read_layout', 'write_result', 'create_layout', 'save_layout'].every(n => tools.includes(n)), tools.join(' '));
    C.ok('and the same screen, byte for byte', screen.text === fs.readFileSync(dist('composer.html'), 'utf8') && screen.mimeType === 'text/html;profile=mcp-app');
    const made = await cl.callTool({ name: 'create_layout', arguments: { layout: 'shop', name: 'Shop' } }); C.ok('a layout made there is on this disk', !made.isError && fs.existsSync(path.join(dir, 'shop', 'layout.json')));
    { const seen = made.structuredContent.seen, w = cl.callTool({ name: 'wait_for_change', arguments: { layout: 'shop', seen, seconds: 20 } }); await new Promise(ok => setTimeout(ok, 500)); const f = path.join(dir, 'shop', 'layout.json'), l = JSON.parse(fs.readFileSync(f, 'utf8')), t0 = Date.now(); l.boxes[0].brief = 'changed while it waits'; fs.writeFileSync(f, JSON.stringify(l)); const n = (await w).structuredContent; C.ok('an agent that waits there hears a change too', n.changed === true && n.layout.boxes[0].brief === 'changed while it waits' && Date.now() - t0 < 4000, JSON.stringify(n).slice(0, 200)); l.boxes[0].brief = ''; fs.writeFileSync(f, JSON.stringify(l)); }
    { const r = await hit('POST', '/mcp', { headers: { authorization: 'Bearer ' + T.access_token, 'content-type': 'application/json' }, body: 'x'.repeat(4 * 1048576 + 1) }).catch(() => ({ status: 413 })); C.ok('a request over 4 MiB is refused', r.status === 413, r.status); }
    C.ok('a made-up token is refused', (await hit('POST', '/mcp', { headers: { authorization: 'Bearer ' + 'a'.repeat(43) } })).status === 401);

    /* ---- through the tunnel, from elsewhere ---- */
    { const far = { 'cf-connecting-ip': '203.0.113.9' }, near = { 'cf-connecting-ip': '160.79.106.35' }, b = { authorization: 'Bearer ' + T.access_token, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, list = '{"jsonrpc":"2.0","id":1,"method":"tools/list"}';
      C.ok('a good token from an address that is not Anthropic\'s is refused, and from one of theirs is not', (await hit('POST', '/mcp', { headers: { ...b, ...far }, body: list })).status === 403 && (await hit('POST', '/mcp', { headers: { ...b, ...near }, body: list })).status === 200);
      C.ok('nor can tokens be asked for from elsewhere; the page for the passcode can', (await formed('/token', { grant_type: 'refresh_token', refresh_token: 'x' }, far)).status === 403 && (await hit('GET', '/authorize?' + new URLSearchParams(q), { headers: far })).status === 200);
      C.ok('the ranges end where they end', fromClaude('160.79.104.0') && fromClaude('160.79.111.255') && !fromClaude('160.79.112.0') && !fromClaude('160.79.103.255') && fromClaude('153.61.223.255') && !fromClaude('153.61.224.0') && !fromClaude('::1') && !fromClaude('')); }

    /* ---- renewing, restarting, signing out ---- */
    const renew = async t => { const r = await formed('/token', { grant_type: 'refresh_token', refresh_token: t }); return { status: r.status, ...r.json() }; }, good = async a => (await hit('GET', '/mcp', { headers: { authorization: 'Bearer ' + a, accept: 'text/event-stream' } })).status !== 401;
    const [r1, r2] = await Promise.all([renew(T.refresh_token), renew(T.refresh_token)]); C.ok('the same renewal asked for twice at once is answered the same', r1.status === 200 && r1.access_token === r2.access_token && r1.refresh_token !== T.refresh_token);
    C.ok('the new token works and the one before it does not', await good(r1.access_token) && !(await good(T.access_token)));
    await stop(); await start(); C.ok('a restart signs nobody out', await good(r1.access_token));
    C.ok('an old renewal used after its new pair was ends that sign-in', (await renew(T.refresh_token)).error === 'invalid_grant' && !(await good(r1.access_token)));
    { const again = (await swap(await codeFor(q), v)).json(), was = await good(again.access_token), out = run(['--door', doorDir, '--sign-out']); C.ok('signing out from the Mac ends every sign-in at once', was && out.status === 0 && !(await good(again.access_token)) && (await renew(again.refresh_token)).status === 400);
      const seen = fs.readdirSync(doorDir).map(f => fs.readFileSync(path.join(doorDir, f), 'utf8')).join('') + log; C.ok('no passcode and no token is in the door folder or the log', ![PASS, T.access_token, T.refresh_token, r1.access_token, r1.refresh_token, again.access_token, again.refresh_token].some(s => seen.includes(s)) && !seen.includes('Bearer')); }

    /* ---- the bounds, with a clock of our own ---- */
    { let t = 1e12; const D = path.join(tmp, 'door2'); setPasscode(D, PASS); const d = new Door(D, URL_, () => {}, () => t), Q = ask(v), S = a => (d.enter(Q, a[0], a[1]).code ? 'in' : 'out');
      const sign = () => d.exchange(d.enter(Q, PASS, 'me').code, v, BACK[0]);
      for (let i = 0; i < 5; i++) S(['no', 'a']);
      C.ok('five wrong passcodes shut one address, the right one included, and not another', S([PASS, 'a']) === 'out' && S([PASS, 'b']) === 'in'); t += 15 * 60000 + 1; C.ok('for 15 minutes', S([PASS, 'a']) === 'in');
      for (let i = 0; i < 50; i++) S(['no', 'x' + i]); C.ok('fifty from anywhere shut it for all', S([PASS, 'b']) === 'out'); t += 15 * 60000 + 1;
      const c = d.enter(Q, PASS, 'me').code; t += 120001; C.ok('a code is over after 2 minutes', d.exchange(c, v, BACK[0]) === null);
      const a = sign(); t += 3600001; C.ok('an access token is over after an hour, and its renewal works', !d.allows(a.access_token) && d.allows(d.renew(a.refresh_token).access_token));
      const lost = sign(), n1 = d.renew(lost.refresh_token); t += 60001; const n2 = d.renew(lost.refresh_token); C.ok('a renewal whose answer was lost can be asked for again', !!n2 && n2.access_token !== n1.access_token && d.allows(n2.access_token));
      const six = []; for (let i = 0; i < 6; i++) { t += 1000; six.push(sign()); } C.ok('five sign-ins at most: the one longest unused goes', !d.allows(six[0].access_token) && six.slice(1).every(x => d.allows(x.access_token)));
      t += 60 * 86400000; C.ok('a sign-in not used for 60 days is over', d.renew(six[5].refresh_token) === null);
      const b = sign(); setPasscode(D, 'another made up one'); C.ok('a new passcode ends the sign-ins and the old passcode, with the door open', !d.allows(b.access_token) && S([PASS, 'me']) === 'out' && S(['another made up one', 'me']) === 'in');
      fs.writeFileSync(path.join(D, 'sessions.json'), '{"half'); C.ok('a sessions file that does not read lets nobody in', !d.allows(b.access_token));
      fs.chmodSync(D, 0o755); let why = ''; try { new Door(D, URL_, () => {}); } catch (e) { why = e.message; } C.ok('a door folder others can read is refused', /can be read by others/.test(why)); }

    /* ---- 0.28.1: real data online, only when it is said outright (what it gives and never writes is in the composermcp layer) ---- */
    { const sign = async () => { const w = randomBytes(32).toString('base64url'), t = (await swap(await codeFor(ask(w)), w)).json(); return composer(t.access_token); }, off = await sign(), names = async c => (await c.listTools()).tools.map(t => t.name).filter(n => /real|shape/.test(n)).sort().join(), plain = await names(off), flag = (await off.callTool({ name: 'list_layouts', arguments: {} })).structuredContent.real;
      const home = path.join(tmp, 'apps'), gh = path.join(tmp, 'gh'); fs.mkdirSync(home, { mode: 0o700 }); fs.writeFileSync(gh, '#!/bin/sh\necho "gh: Not Found (HTTP 404)" >&2; exit 1\n', { mode: 0o755 }); const apps = ['--platform', 'someone/apps', '--gh', gh, '--apps', home];
      await stop(); await start([...apps, '--online-real']); const on = await sign(), has = await names(on), said = (await on.callTool({ name: 'list_layouts', arguments: {} })).structuredContent.real, got = await on.callTool({ name: 'read_real', arguments: { app: 'shop' } });
      C.ok('without it there is no real data online; with it there is, and the screen is told that it comes over the internet', plain === '' && flag === null && has === 'read_real,read_shape' && said === 'online' && got.structuredContent?.no === 'none', [plain, flag, has, said, JSON.stringify(got)].join(' '));
      C.ok('and it is behind the sign-in like all else', (await hit('POST', '/mcp', { headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"read_real","arguments":{"app":"shop"}}}' })).status === 401); C.ok('nothing of it is in the log', !/shop|someone/.test(log), log.slice(-300)); }

    /* ---- two composers, one layout ---- */
    { const code = `const [,, dist, dir, who] = process.argv; const { Layouts } = await import(dist + '/layouts.js'), { Local } = await import(dist + '/local.js'), { loadGeometry } = await import(dist + '/geometry.js'); const L = new Layouts(await loadGeometry(), new Local(dir)); let bad = 0;
        for (let i = 0; i < 40; i++) { const r = await L.writeData('shop', { [who + i]: i }, []); if (!r.ok) bad++; } process.stdout.write(String(bad));`, f = path.join(tmp, 'two.mjs'); fs.writeFileSync(f, code);
      const two = await Promise.all(['a', 'b', 'c'].map(w => new Promise(r => { const p = spawn(process.execPath, [f, pathToFileURL(path.join(MCP_DIR, 'dist')).href, dir, w]); let s = ''; p.stdout.on('data', d => { s += d; }); p.stderr.on('data', d => { s += d; }); p.on('exit', () => r(s)); })));
      const data = JSON.parse(fs.readFileSync(path.join(dir, 'shop', 'data.json'), 'utf8')).data; C.ok('three saving at the same moment lose nothing', two.join() === '0,0,0' && Object.keys(data).length === 120, two.join() + ' ' + Object.keys(data).length);
      const L = new Layouts(await loadGeometry(), new Local(dir)), lock = path.join(dir, 'shop', '.lock'); fs.writeFileSync(lock, ''); const held = await L.writeData('shop', { z: 1 }, []); fs.utimesSync(lock, new Date(0), new Date(0)); const after = await L.writeData('shop', { z: 1 }, []);
      C.ok('a save waits for another, then says so; a lock left by one that stopped does not stay', !held.ok && /another composer/.test(held.why) && after.ok && !fs.existsSync(lock), JSON.stringify(held)); }
  } catch (e) { C.ok('the layer ran to its end', false, e.stack); }
  finally { if (child && child.exitCode === null) await stop(); fs.rmSync(tmp, { recursive: true, force: true }); }
  return C;
}
