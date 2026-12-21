/* The editor serves the composer's bridge (step 2 of the composer's UE6 integration, Matthew 2026-12-21: "Do these"). The UE6
 * editor answers the composer on 127.0.0.1:47807 exactly as the bridge script (the lean's composer-bridge block,
 * exp7-bridge.py) does, so the browser composer links to the editor with no script running. The answers come from the
 * plugin's standard C++ core (Exp7BridgeServe.cpp); the engine's HTTP server only carries the bytes. Made-up data only.
 *
 * 1. The same script of requests (who may ask, every route, every refusal, CORS and the private-network preflight, the
 *    64-draft limit, art paths and links out of the art folder, deletes, unsupported methods) is sent to the real bridge
 *    script and to the core, each on a fresh folder: every status, body and CORS header must match, and the folders must end
 *    the same.
 * 2. The core's JSON reader decides like Python's json.loads on a corpus of drafts (good, broken, NaN, repeated keys,
 *    control characters, bad UTF-8), since a draft the bridge refuses must be refused the same way.
 * 3. The bridge code: made once as the script makes it (XXXX-XXXX, owner-only), kept, and a file that is not one refused.
 * 4. Live, only with EXP7_UE_BRIDGE=1 and EXP7_UE_DRAFTS (a throwaway folder holding no drafts, the one the editor serves,
 *    set with exp7.Composer.DraftsFolder then exp7.Composer.Bridge start): the same script through the UE6 editor on
 *    Matthew's Mac, with the bridge script stopped.
 *   node tests/run.mjs uebridge */
import { spawn, spawnSync } from 'node:child_process';
import { scriptOnStandIn, STANDIN, toStandIn, fromStandIn, bodyFromStandIn } from './lib/bridge_port.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';
import { leanPath, leanText, blocksOf } from './lib/lean.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../ue/Plugins/Exp7Composer/Source/Exp7Composer/Private');
const sha = b => createHash('sha256').update(b).digest('hex');
const KEEP = ['access-control-allow-origin', 'vary', 'content-type', 'cache-control', 'access-control-allow-methods', 'access-control-allow-headers', 'access-control-allow-private-network', 'access-control-max-age'];

function build(C) {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-uebridge-h-')), 'core_harness');
  const cxx = process.env.CXX || 'c++';
  const r = spawnSync(cxx, ['-std=c++20', '-O1', '-Wall', '-Wextra', '-Werror', '-fno-exceptions', '-I' + SRC, path.join(HERE, 'ue/core_harness.cpp'),
    path.join(SRC, 'Exp7BridgeCore.cpp'), path.join(SRC, 'Exp7BridgeServe.cpp'), '-o', out], { encoding: 'utf8' });
  C.ok('the core and the served bridge build alone with ' + cxx + ' (C++20, no exceptions, warnings as errors)', r.status === 0, (r.stderr || '') + (r.error ? String(r.error) : ''));
  return r.status === 0 ? (args, input) => {
    const x = spawnSync(out, args, { input: input === undefined ? Buffer.alloc(0) : input, maxBuffer: 1 << 26 });
    try { return JSON.parse(x.stdout.toString('utf8')); } catch (e) { return { status: -1, why: x.stdout.toString() + x.stderr.toString() }; }
  } : null;
}

/* One request over HTTP to 127.0.0.1:47807 (the editor), or with standIn to the bridge script on its stand-in port
 * (lib/bridge_port.mjs), headers exactly as given (no Host unless given; no length unless given or a body is sent). */
function overHttp(req, standIn) {
  const port = standIn ? STANDIN : 47807, to = standIn ? toStandIn : (v => v), back = standIn ? fromStandIn : (v => v);
  return new Promise(res => {
    const headers = {};
    if (req.host !== undefined) headers.Host = to(req.host);
    if (req.code !== undefined) headers['X-Exp7-Bridge'] = req.code;
    if (req.origin !== undefined) headers.Origin = to(req.origin);
    if (req.length !== undefined) headers['Content-Length'] = req.length;
    else if (req.body !== undefined && !req.chunked) headers['Content-Length'] = String(Buffer.byteLength(req.body));
    const rq = http.request({ host: '127.0.0.1', port, path: req.target, method: req.method, setHost: false, headers },
      r => { const parts = []; const h = {}; for (const k of Object.keys(r.headers)) h[k] = Array.isArray(r.headers[k]) ? r.headers[k].map(back) : back(r.headers[k]);
        r.on('data', d => parts.push(d)); r.on('end', () => res({ status: r.statusCode, headers: h, body: standIn ? bodyFromStandIn(Buffer.concat(parts)) : Buffer.concat(parts) })); });
    rq.on('error', e => res({ status: 0, headers: {}, body: Buffer.from(String(e)) }));
    if (req.body !== undefined) rq.write(req.body);
    rq.end();
  });
}

function viaCore(run, folder, code, req) {
  const lines = [];
  if (req.host !== undefined) lines.push('host\t' + req.host);
  if (req.code !== undefined) lines.push('code\t' + req.code);
  if (req.origin !== undefined) lines.push('origin\t' + req.origin);
  const body = req.body === undefined ? Buffer.alloc(0) : Buffer.from(req.body);
  const length = req.length !== undefined ? req.length : (req.body !== undefined && !req.chunked ? String(body.length) : undefined);
  if (length !== undefined) lines.push('length\t' + length);
  const r = run([folder, 'http', code, req.method, req.target], Buffer.concat([Buffer.from(lines.join('\n') + '\n\n'), body]));
  const headers = {}; (r.headers || []).forEach(([k, v]) => { headers[k.toLowerCase()] = v; });
  return { status: r.status, headers, body: Buffer.from(r.body64 || '', 'base64') };
}

function normal(r, method) {
  const h = {}; KEEP.forEach(k => { if (r.headers[k] !== undefined) h[k] = String(r.headers[k]); });
  if (h['content-type'] && /^text\/html/.test(h['content-type'])) h['content-type'] = 'text/html';
  return { status: r.status, headers: h, body: r.status === 501 ? '(unsupported)' : r.body.toString('base64') };
}

/* The script: a list of steps, each a request or something put in the folder first. code() is the folder's bridge code. */
function script() {
  const H = '127.0.0.1:47807';
  const draft = (id, more) => JSON.stringify(Object.assign({ format: 'exp7-view-draft/5', id, name: 'A view', layers: [] }, more || {}));
  const app = id => JSON.stringify({ format: 'exp7-app-draft/4', id, run: null });
  const ok = (method, target, extra) => Object.assign({ method, target, host: H, code: true }, extra || {});
  const S = [];
  const add = (name, req) => S.push({ name, req });
  const put = (name, folderFn) => S.push({ name, put: folderFn });
  add('who the bridge is', ok('GET', '/bridge'));
  add('the other name of this computer', ok('GET', '/bridge', { host: 'localhost:47807' }));
  add('another site pointed here', ok('GET', '/bridge', { host: 'example.com:47807' }));
  add('no Host', ok('GET', '/bridge', { host: undefined }));
  add('no bridge code', ok('GET', '/bridge', { code: undefined }));
  add('a wrong bridge code', ok('GET', '/bridge', { code: '0000-0000' }));
  add('the origin is echoed', ok('GET', '/bridge', { origin: 'null' }));
  add('a page\'s preflight', { method: 'OPTIONS', target: '/drafts/view1', host: H, origin: 'https://example.github.io' });
  add('a preflight for another site', { method: 'OPTIONS', target: '/drafts', host: 'evil.example:47807' });
  add('no drafts yet', ok('GET', '/drafts'));
  add('no app drafts yet', ok('GET', '/apps'));
  add('a view draft', ok('PUT', '/drafts/view1', { body: draft('view1') }));
  add('a view draft with a name in other letters', ok('PUT', '/drafts/view2', { body: draft('view2', { name: 'Café Ñandú 😀' }) }));
  add('an app draft', ok('PUT', '/apps/app1', { body: app('app1') }));
  add('a view draft where an app draft goes', ok('PUT', '/apps/app2', { body: draft('app2') }));
  add('an app draft where a view draft goes', ok('PUT', '/drafts/view3', { body: app('view3') }));
  add('not JSON', ok('PUT', '/drafts/view3', { body: '{nope' }));
  add('a JSON list', ok('PUT', '/drafts/view3', { body: '[1,2]' }));
  add('another id inside', ok('PUT', '/drafts/view3', { body: draft('view4') }));
  add('a format that is not text', ok('PUT', '/drafts/view3', { body: '{"format":5,"id":"view3"}' }));
  add('an older format', ok('PUT', '/drafts/view3', { body: '{"format":"exp7-view-draft/4","id":"view3"}' }));
  add('a repeated key, the last one right', ok('PUT', '/drafts/view3', { body: '{"format":"x","id":"view3","format":"exp7-view-draft/5"}' }));
  add('a repeated key, the last one wrong', ok('PUT', '/drafts/view5', { body: '{"format":"exp7-view-draft/5","id":"view5","id":"other"}' }));
  add('NaN inside, as json.loads takes it', ok('PUT', '/drafts/view6', { body: '{"format":"exp7-view-draft/5","id":"view6","n":NaN,"m":-Infinity}' }));
  add('a trailing comma', ok('PUT', '/drafts/view7', { body: '{"format":"exp7-view-draft/5","id":"view7",}' }));
  add('a raw tab inside a string', ok('PUT', '/drafts/view7', { body: '{"format":"exp7-view-draft/5","id":"view7","x":"a\tb"}' }));
  add('escapes inside', ok('PUT', '/drafts/view8', { body: '{"format":"exp7\\u002dview-draft/5","id":"view8","x":"\\ud83d\\ude00\\n"}' }));
  add('bad UTF-8', ok('PUT', '/drafts/view9', { body: Buffer.from([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d]) }));
  add('a bad id', ok('PUT', '/drafts/1view', { body: draft('1view') }));
  add('an id with a dash', ok('PUT', '/drafts/a-b', { body: draft('a-b') }));
  add('no id', ok('PUT', '/drafts/', { body: draft('x') }));
  add('a deeper path', ok('PUT', '/drafts/x/y', { body: draft('x') }));
  add('a query', ok('PUT', '/drafts/view1?x=1', { body: draft('view1') }));
  // To view1 with the bytes it already holds: the script refuses it (413), and Unreal, which writes it (see KNOWN below),
  // then leaves the folder as the script does, so no later answer (listings, the 64-draft limit) depends on it.
  add('no length given', ok('PUT', '/drafts/view1', { body: draft('view1'), chunked: true }));
  add('over 1 MiB', ok('PUT', '/drafts/big', { body: 'x'.repeat((1 << 20) + 1) }));
  add('a length with leading zeros', ok('PUT', '/drafts/view11', { body: draft('view11'), length: '000' + Buffer.byteLength(draft('view11')) }));
  add('a draft read back', ok('GET', '/drafts/view1'));
  add('the other letters read back', ok('GET', '/drafts/view2'));
  add('a draft that is not there', ok('GET', '/drafts/nothere'));
  add('the listing', ok('GET', '/drafts'));
  add('the app listing', ok('GET', '/apps'));
  add('the listing with a query', ok('GET', '/drafts?all=1'));
  add('an unknown path', ok('GET', '/atlas'));
  put('art made by the agent, and a link out of the art folder', f => {
    fs.mkdirSync(path.join(f, 'art/view1/l1/run1/shapes'), { recursive: true });
    fs.writeFileSync(path.join(f, 'art/view1/l1/run1/shapes/a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    fs.writeFileSync(path.join(f, 'art/view1/l1/run1/big.bin'), Buffer.alloc(2 * 1024 * 1024 + 1, 1));
    const out = path.join(f, 'outside-art'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 's.txt'), 'made-up');
    fs.symlinkSync(out, path.join(f, 'art/view1/l1/run1/link'));
  });
  add('an art file', ok('GET', '/art/view1/l1/run1/shapes/a.svg'));
  add('an art file over 2 MiB', ok('GET', '/art/view1/l1/run1/big.bin'));
  add('an art file through a link out', ok('GET', '/art/view1/l1/run1/link/s.txt'));
  add('an art path that climbs', ok('GET', '/art/view1/l1/run1/../x'));
  add('an art path with no file', ok('GET', '/art/view1/l1/run1'));
  add('an art path over 600 characters', ok('GET', '/art/view1/l1/run1/' + 'x'.repeat(200) + '/' + 'y'.repeat(200) + '/' + 'z'.repeat(200)));
  add('an art path with a bad view', ok('GET', '/art/1v/l1/run1/a.svg'));
  add('a delete', ok('DELETE', '/drafts/view1'));
  add('the same delete again', ok('DELETE', '/drafts/view1'));
  add('a delete with a bad id', ok('DELETE', '/drafts/..'));
  add('an app deleted', ok('DELETE', '/apps/app1'));
  put('64 names ending .json', f => {
    fs.writeFileSync(path.join(f, 'not-an-id.json'), '{}');
    for (let i = 0; fs.readdirSync(f).filter(n => n.endsWith('.json')).length < 64; i++) fs.writeFileSync(path.join(f, 'fill' + String(i).padStart(2, '0') + '.json'), draft('fill' + i));
  });
  add('a new draft in a full folder', ok('PUT', '/drafts/onemore', { body: draft('onemore') }));
  add('a draft already there, in a full folder', ok('PUT', '/drafts/view2', { body: draft('view2') }));
  add('the full listing', ok('GET', '/drafts'));
  add('a POST', ok('POST', '/drafts/view2', { body: draft('view2') }));
  add('a HEAD', ok('HEAD', '/bridge'));
  return S;
}

async function runScript(steps, folder, code, send) {
  const out = [];
  for (const s of steps) {
    if (s.put) { s.put(folder); continue; }
    const req = Object.assign({}, s.req, { code: s.req.code === true ? code : s.req.code });
    out.push({ name: s.name, r: normal(await send(req), req.method) });
  }
  return out;
}

const tree = f => { const out = []; const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isSymbolicLink()) out.push(path.relative(f, p) + ' -> link'); else if (e.isDirectory()) walk(p); else if (e.name !== '.exp7-bridge-code') out.push(path.relative(f, p) + ' ' + sha(fs.readFileSync(p))); }); walk(f); return out.sort(); };

async function startScript(src, folder) {
  const standin = scriptOnStandIn(src);
  if (!standin) return { code: undefined, said: 'the bridge script\'s PORT line is not PORT = 47807', stop: async () => {} };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-uebridge-py-')), py = path.join(dir, 'exp7-bridge.py');
  fs.writeFileSync(py, standin);
  const proc = spawn('python3', [py, '--dir', folder], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = ''; proc.stdout.on('data', d => { said += d; }); proc.stderr.on('data', d => { said += d; });
  const t0 = Date.now(); while (!/Listening on/.test(said) && proc.exitCode === null && Date.now() - t0 < 10000) await new Promise(r => setTimeout(r, 50));
  const code = (/Bridge code: ([0-9A-F]{4}-[0-9A-F]{4})/.exec(said) || [])[1];
  return { code, said, stop: async () => { proc.kill('SIGINT'); const t = Date.now(); while (proc.exitCode === null && proc.signalCode === null && Date.now() - t < 5000) await new Promise(r => setTimeout(r, 50)); fs.rmSync(dir, { recursive: true, force: true }); } };
}

export async function layerUeBridge() {
  const C = Checks('uebridge');
  const src = (blocksOf(leanText(leanPath())).find(b => b.key === 'composer-bridge') || {}).code || '';
  C.ok('the lean has the bridge script', /^PORT = 47807$/m.test(src));
  const serve = fs.readFileSync(path.join(SRC, 'Exp7BridgeServe.cpp'), 'utf8');
  const server = fs.existsSync(path.join(SRC, 'Exp7ComposerBridgeServer.cpp')) ? fs.readFileSync(path.join(SRC, 'Exp7ComposerBridgeServer.cpp'), 'utf8') : '';
  C.ok('the editor serves the core\'s answers on the bridge port, only on this computer, and a taken port fails alone', /exp7bridge::Serve\(/.test(server) && /GetHttpRouter\(exp7bridge::Port, true\)/.test(server)
    && /BindAddress|loopback|localhost/i.test(server) && /taken/.test(server));
  C.ok('the served bridge reads nothing of the atlas repo and opens no other connection', !/\bgit\b|GitHub|IHttpRequest|socket\(/.test(serve + server));
  const run = build(C);
  if (!run) return C;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-uebridge-'));

  /* 3. the code */
  const fA = path.join(tmp, 'codes');
  const p1 = run([fA, 'prepare']), p2 = run([fA, 'prepare']);
  const mode = fs.statSync(path.join(fA, '.exp7-bridge-code')).mode & 0o777;
  C.ok('the bridge code is made once as the script makes it (XXXX-XXXX, readable by its owner only) and kept', /^[0-9A-F]{4}-[0-9A-F]{4}$/.test(p1.code || '') && p2.code === p1.code && mode === 0o600
    && fs.readFileSync(path.join(fA, '.exp7-bridge-code'), 'utf8') === p1.code + '\n' && fs.statSync(path.join(fA, 'apps')).isDirectory(), JSON.stringify([p1, p2, mode.toString(8)]));
  fs.writeFileSync(path.join(fA, '.exp7-bridge-code'), 'not a code\n');
  const p3 = run([fA, 'prepare']);
  C.ok('a code file that is not a bridge code is refused, saying to delete it, and nothing is served', p3.status !== 200 && /delete it to make a new one/.test(p3.why), JSON.stringify(p3));
  const fPy = path.join(tmp, 'pycode'), b0 = await startScript(src, fPy);
  const p4 = b0.code ? run([fPy, 'prepare']) : {};
  await b0.stop();
  C.ok('a code the script made is read as it is', !!b0.code && p4.code === b0.code, JSON.stringify([b0.code, p4]));
  C.ok('a folder that is not a whole path is refused', run(['drafts', 'prepare']).status !== 200);

  /* 2. JSON as json.loads decides */
  const corpus = ['{"format":"F","id":"I"}', ' {"format":"F","id":"I"} ', '{"format":"F","id":"I"} x', '{"id":"I","format":"F","more":[1,2,{"a":null}]}', '{"format":"F","id":"I","n":NaN}',
    '{"format":"F","id":"I","n":Infinity,"m":-Infinity}', '{"format":"F","id":"I","n":1e999}', '{"format":"F","id":"I","n":-0.5e-3}', '{"format":"F","id":"I","n":01}', '{"format":"F","id":"I","n":1.}',
    '{"format":"F","id":"I","n":.5}', '{"format":"F","id":"I","n":+1}', '{"format":"F","id":"I",}', '{"format":"F","id":"I"', '{"format":"F" "id":"I"}', "{'format':'F','id':'I'}",
    '{"format":"F","id":"I","s":"a\\u0000b"}', '{"format":"F","id":"I","s":"\\x41"}', '{"format":"F","id":"I","s":"\\ud800"}', '{"format":"\\u0046","id":"\\u0049"}', '{"format":"F","id":"I","format":"G"}',
    '{"format":"G","id":"I","format":"F"}', '{"format":["F"],"id":"I"}', '{"format":"F","id":1}', '["F"]', '"F"', 'null', '', '   ', '{"format":"F","id":"I","t":true,"f":false,"z":null}', '{"format":"F","id":"I","x":tru}',
    '{"format":"F","id":"I","s":"tab\there"}', '{"format":"F","id":"I","s":"ok"}\n', '{"format":"F","id":"I"}\u00a0', '{"format":"F","id":"I","é":"ü"}', '{"format" : "F" , "id" : "I"}', '{"format":"F","id":"I","n":-}',
    '{"format":"F","id":"I","n":1e}', '{"format":"F","id":"I","a":[1,]}', '{"format":"F","id":"I","a":[,1]}', '{"format":"F","id":"I","a":[[[[[]]]]]}'];
  const py = spawnSync('python3', ['-c', 'import json,sys\nfor line in sys.stdin.read().split("\\x00"):\n  if line=="":\n    continue\n  b=bytes.fromhex(line)\n  try:\n    v=json.loads(b.decode("utf-8"))\n    print(1 if isinstance(v,dict) and v.get("format")=="F" and v.get("id")=="I" else 0)\n  except ValueError:\n    print(0)\n'],
    { input: corpus.map(s => Buffer.from(s).toString('hex') || '00').join('\x00') + '\x00', encoding: 'utf8' });
  const pyAns = py.stdout.trim().split('\n').map(Number);
  const bad = corpus.filter((s, i) => (run(['/x', 'json', 'F', 'I'], Buffer.from(s)).ok ? 1 : 0) !== pyAns[i]);
  C.ok('the JSON reader decides like json.loads on ' + corpus.length + ' drafts (good, broken, NaN, repeated keys, escapes, control characters)', pyAns.length === corpus.length && bad.length === 0, JSON.stringify({ bad, py: py.stderr }));

  /* 1. the script against the bridge script and against the core, each on a fresh folder */
  const steps = script();
  const fPy2 = path.join(tmp, 'script-py'), b1 = await startScript(src, fPy2);
  C.ok('the bridge script starts on a fresh folder', !!b1.code, b1.said);
  let pyOut = [];
  if (b1.code) { try { pyOut = await runScript(steps, fPy2, b1.code, req => overHttp(req, true)); } finally { await b1.stop(); } }
  const fCore = path.join(tmp, 'script-core'), pc = run([fCore, 'prepare']);
  const coreOut = await runScript(steps, fCore, pc.code, req => viaCore(run, fCore, pc.code, req));
  const differ = pyOut.map((p, i) => ({ name: p.name, py: p.r, core: coreOut[i] && coreOut[i].r })).filter(d => JSON.stringify(d.py) !== JSON.stringify(d.core));
  C.ok('every answer to ' + coreOut.length + ' requests matches the bridge script: status, body and CORS headers', pyOut.length === coreOut.length && pyOut.length > 50 && differ.length === 0,
    JSON.stringify(differ.slice(0, 4)).slice(0, 1500));
  C.ok('and the two folders end the same', JSON.stringify(tree(fPy2)) === JSON.stringify(tree(fCore)));
  const names = s => (pyOut.find(p => p.name === s) || { r: {} }).r;
  C.ok('the script refuses what it should (a check that the comparison is not empty)', names('another site pointed here').status === 403 && names('a wrong bridge code').status === 403 && names('a page\'s preflight').status === 204
    && names('a new draft in a full folder').status === 413 && names('an art file through a link out').status === 404 && names('a POST').status === 501);

  /* 4. live, through the editor */
  if (process.env.EXP7_UE_BRIDGE !== '1') {
    C.info('live run through the UE6 editor', 'not run here: set EXP7_UE_BRIDGE=1 and EXP7_UE_DRAFTS (a throwaway folder with no drafts, served by the editor) on Matthew\'s Mac (the bridge script runs on a stand-in port, so the editor keeps 47807)');
  } else {
    const f = process.env.EXP7_UE_DRAFTS, home = path.join(os.homedir(), 'Exp7', 'drafts');
    const okFolder = !!f && path.resolve(f) !== path.resolve(home) && fs.existsSync(path.join(f, '.exp7-bridge-code')) && tree(f).length === 0;
    C.ok('the live folder is a throwaway one the editor made, holding no drafts, never ~/Exp7/drafts', okFolder, String(f));
    if (okFolder) {
      const code = fs.readFileSync(path.join(f, '.exp7-bridge-code'), 'utf8').trim();
      const liveOut = await runScript(steps, f, code, req => overHttp(req, false));
      /* Two hand-made requests, which no browser sends, are answered by Unreal's HTTP server before Exp7's code sees them
       * (Matthew, 2026-12-21: "Fix both and rerun"): with no Host header it answers 400 itself; a PUT with no length
       * arrives with the length the server worked out from the chunked body, so the draft is written (still within 1 MiB); it
       * rewrites view1 with the bytes view1 already holds, so the folder still ends as the script's.
       * These two are checked for exactly those answers; every other answer must be the script's. */
      const KNOWN = { 'no Host': r => r.status === 400, 'no length given': r => r.status === 200 };
      const d2 = pyOut.map((p, i) => ({ name: p.name, py: p.r, ue: liveOut[i] && liveOut[i].r })).filter(d => !KNOWN[d.name] && JSON.stringify(d.py) !== JSON.stringify(d.ue));
      C.ok('the editor answers every other request as the bridge script does', liveOut.length === pyOut.length && d2.length === 0, JSON.stringify(d2.slice(0, 4)).slice(0, 1500));
      const known = Object.keys(KNOWN).map(n => ({ n, py: (pyOut.find(p => p.name === n) || {}).r, ue: (liveOut.find(p => p.name === n) || {}).r }));
      C.ok('the two requests Unreal answers itself get its known answers (no Host: 400; no length: written), and the script refuses both', known.every(k => k.ue && KNOWN[k.n](k.ue) && k.py && k.py.status === (k.n === 'no Host' ? 403 : 413)),
        JSON.stringify(known.map(k => [k.n, k.py && k.py.status, k.ue && k.ue.status])));
      const liveTree = tree(f), pyTree = tree(fPy2);
      C.ok('and its folder ends as the script\'s did', JSON.stringify(liveTree) === JSON.stringify(pyTree),
        JSON.stringify({ onlyLive: liveTree.filter(e => !pyTree.includes(e)), onlyScript: pyTree.filter(e => !liveTree.includes(e)) }));
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return C;
}
