#!/usr/bin/env node
// send-watch: notices when someone presses Send in the Exp7 Composer and wakes their assistant with a signed webhook.
// Reads "what waits to be built" only through the composer MCP server's own list_sent tool (spawned over stdio), never the sealed repo directly.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const FIELDS = ['url', 'server', 'home', 'platform', 'gh', 'node'];
const OPTIONS = ['config', ...FIELDS, 'secret-file'];
const CONFIG_MAX = 64 * 1024, SECRET_MAX = 4096;
const EVERY = 5000, SLOW = 30000, LOG_MAX = 1024 * 1024, CALL_WAIT = 90000, KEEP_REPORTED = 5000;

const envName = name => 'EXP7_SEND_WATCH_' + name.toUpperCase().replace(/-/g, '_');
function absolute(value, name) {
  if (typeof value !== 'string' || !path.isAbsolute(value) || value.includes('\u0000')) throw new Error(name + ' must be an absolute path');
  return path.resolve(value);
}
function realPlace(p) {
  if (fs.existsSync(p)) return fs.realpathSync(p);
  const parent = path.dirname(p);
  if (parent === p) return p;
  return path.join(realPlace(parent), path.basename(p));
}
function outsideRepo(p, name) {
  const actual = realPlace(p), rel = path.relative(REPO, actual);
  if (rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel))) throw new Error(name + ' must be outside this repository');
  return p;
}
function readPrivate(file, max, name) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error(name + ' is not a file');
  if (st.size > max) throw new Error(name + ' is larger than ' + max + ' bytes');
  return fs.readFileSync(file, 'utf8');
}
export function readSecret(file) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error('secret file is not a file');
  if ((st.mode & 0o777) !== 0o600) throw new Error('secret file must have mode 600 (chmod 600)');
  const secret = readPrivate(file, SECRET_MAX, 'secret file').trim();
  if (!secret) throw new Error('secret file is empty');
  return secret;
}
export function sign(secret, t, body) {
  return 't=' + t + ',v1=' + crypto.createHmac('sha256', secret).update(t + '.' + body).digest('hex');
}
export function loadConfig(argv = process.argv.slice(2), env = process.env) {
  const cli = Object.create(null);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i], eq = arg.indexOf('=');
    const flag = eq < 0 ? arg : arg.slice(0, eq);
    const name = flag.startsWith('--') ? flag.slice(2) : '';
    if (!OPTIONS.includes(name)) throw new Error('unknown option; use --help to see the options');
    if (Object.hasOwn(cli, name)) throw new Error('--' + name + ' was given twice');
    const value = eq < 0 ? argv[++i] : arg.slice(eq + 1);
    if (typeof value !== 'string' || !value || (eq < 0 && value.startsWith('--'))) throw new Error('--' + name + ' needs a value');
    cli[name] = value;
  }
  const override = name => {
    if (Object.hasOwn(cli, name)) return cli[name];
    const v = env[envName(name)];
    if (v !== undefined) {
      if (!v) throw new Error(envName(name) + ' is empty');
      return v;
    }
    return undefined;
  };
  const configPath = outsideRepo(absolute(override('config') ?? path.join(os.homedir(), 'Exp7', 'send-watch', 'config.json'), 'config'), 'config');
  let config;
  try { config = JSON.parse(readPrivate(configPath, CONFIG_MAX, 'config')); }
  catch (e) {
    if (e instanceof SyntaxError) throw new Error('config is not valid JSON: ' + configPath);
    throw e;
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('config must be a JSON object');
  for (const k of [...Object.keys(config)]) {
    if (![...FIELDS, 'secretFile'].includes(k)) throw new Error('config has an unknown field; allowed fields: ' + [...FIELDS, 'secretFile'].join(', '));
  }
  const out = { config: configPath };
  for (const k of FIELDS) {
    const v = override(k) ?? (Object.hasOwn(config, k) ? config[k] : undefined);
    if (typeof v !== 'string' || !v.trim()) throw new Error('missing setting: ' + k);
    if (v.length > 8192) throw new Error(k + ' is longer than 8192 characters');
    out[k] = v;
  }
  for (const k of ['server', 'home', 'gh', 'node']) out[k] = absolute(out[k], k);
  let u;
  try { u = new URL(out.url); } catch { throw new Error('url is not a valid URL'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error('url must use https (http is allowed only on this computer)');
  if (u.username || u.password || u.hash) throw new Error('url must not contain a username, password or fragment');
  out.dir = outsideRepo(path.dirname(configPath), 'config folder');
  const secretValue = override('secret-file') ?? (Object.hasOwn(config, 'secretFile') ? config.secretFile : path.join(out.dir, 'secret'));
  out.secret = outsideRepo(absolute(secretValue, 'secret file'), 'secret file');
  return out;
}

export const keyOf = (layout, box, at) => layout + '\u0000' + box + '\u0000' + at;
export function entriesOf(layouts) {
  const entries = [];
  for (const l of layouts) for (const s of (l.sent || [])) entries.push({ layout: l.id, name: l.name, box: s.box, do: s.do, at: s.at });
  return entries;
}
export const freshOf = (entries, state) => entries.filter(e => !(keyOf(e.layout, e.box, e.at) in state.reported));
export function payloadOf(fresh) {
  const byLayout = new Map();
  for (const e of fresh) { if (!byLayout.has(e.layout)) byLayout.set(e.layout, { layout: e.layout, name: e.name, boxes: [] }); byLayout.get(e.layout).boxes.push({ box: e.box, do: e.do, at: e.at }); }
  return { sent: [...byLayout.values()] };
}

async function run() {
const cfg = loadConfig();
const DIR = cfg.dir;
const STATE = path.join(DIR, 'state.json');
const LOG = path.join(DIR, 'watch.log');
const SECRET = cfg.secret;
const NODE = cfg.node;
const SERVER_ARGS = [cfg.server, '--home', cfg.home, '--platform', cfg.platform, '--gh', cfg.gh];
const HOOK = cfg.url;
readSecret(SECRET);

function log(msg) {
  try {
    try { const s = fs.statSync(LOG); if (s.size > LOG_MAX) fs.renameSync(LOG, LOG + '.1'); } catch {}
    fs.appendFileSync(LOG, new Date().toISOString() + ' ' + String(msg).replace(/\s+/g, ' ').slice(0, 500) + '\n');
  } catch {}
}

// ---- MCP child over stdio ----
let child = null, childReady = null, nextId = 1, buf = '';
const pending = new Map();
function startChild() {
  buf = '';
  const c = spawn(NODE, SERVER_ARGS, { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, PATH: [...new Set(['/opt/homebrew/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin', path.dirname(NODE), path.dirname(cfg.gh)])].join(path.delimiter) } });
  child = c;
  c.stdout.on('data', d => {
    if (child !== c) return;
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (!line.trim()) continue;
      let m; try { m = JSON.parse(line); } catch { continue; }
      if (m.id !== undefined && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p.ok(m); }
    }
  });
  c.stderr.on('data', d => { const s = String(d).trim(); if (s) log('composer server: ' + s.slice(0, 300)); });
  c.on('exit', (code, sig) => {
    if (child !== c) return;
    log('composer server stopped (code ' + code + ', signal ' + sig + '); it will be started again');
    child = null; childReady = null;
    for (const [, p] of pending) p.fail(new Error('composer server stopped'));
    pending.clear();
  });
  c.on('error', e => log('composer server could not start: ' + e.message));
  childReady = (async () => {
    const init = await rpc(c, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'exp7-send-watch', version: '1' } });
    if (init.error) throw new Error('initialize failed: ' + init.error.message);
    c.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  })();
  childReady.catch(() => {});
  log('composer server started (pid ' + c.pid + ')');
}
function rpc(c, method, params) {
  return new Promise((ok, fail) => {
    const id = nextId++;
    const t = setTimeout(() => { pending.delete(id); fail(new Error(method + ' took longer than ' + CALL_WAIT / 1000 + ' s')); }, CALL_WAIT);
    pending.set(id, { ok: m => { clearTimeout(t); ok(m); }, fail: e => { clearTimeout(t); fail(e); } });
    c.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function listSent() {
  if (!child) startChild();
  const c = child;
  await childReady;
  const r = await rpc(c, 'tools/call', { name: 'list_sent', arguments: {} });
  if (r.error) throw new Error('list_sent error: ' + r.error.message);
  const res = r.result || {};
  if (res.isError) throw new Error('list_sent failed: ' + ((res.content || []).map(x => x.text).join(' ') || 'no reason given'));
  let layouts = res.structuredContent && Array.isArray(res.structuredContent.layouts) ? res.structuredContent.layouts : null;
  if (!layouts) {
    const t = (res.content || []).map(x => x.text).join('');
    if (/^Nothing waits/.test(t)) layouts = [];
    else { try { layouts = JSON.parse(t).layouts; } catch { throw new Error('list_sent gave an answer that could not be read'); } }
  }
  if (!Array.isArray(layouts)) throw new Error('list_sent gave no layouts list');
  return layouts;
}
function stopChild() { const c = child; child = null; childReady = null; if (c) try { c.kill('SIGTERM'); } catch {} }

// ---- state ----
function loadState() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }
function saveState(s) { const tmp = STATE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(s, null, 1) + '\n', { mode: 0o600 }); fs.renameSync(tmp, STATE); }

// ---- webhook ----
async function post(bodyObj) {
  const body = JSON.stringify(bodyObj);
  const secret = readSecret(SECRET);
  const t = Math.floor(Date.now() / 1000);
  const signature = sign(secret, t, body);
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(HOOK, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Exp7-Signature': signature }, body, signal: ctl.signal });
    return r.status;
  } finally { clearTimeout(to); }
}

// ---- loop ----
let state = loadState();
let errors = 0, postFails = 0, nextPostAt = 0, polls = 0, lastBeat = 0, stopping = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tick() {
  const layouts = await listSent();
  polls++;
  const entries = entriesOf(layouts);
  if (!state) {
    state = { baselineAt: new Date().toISOString(), reported: {} };
    for (const e of entries) state.reported[keyOf(e.layout, e.box, e.at)] = e.at || state.baselineAt;
    saveState(state);
    log('first start: ' + entries.length + ' send(s) already waiting taken as the baseline' + (entries.length ? ': ' + entries.map(e => e.layout + '/' + e.box).join(', ') : ''));
    return;
  }
  const fresh = freshOf(entries, state);
  try { fs.writeFileSync(path.join(DIR, 'last-poll'), new Date().toISOString() + ' checks=' + polls + ' waiting=' + entries.length + '\n', { mode: 0o600 }); } catch {}
  if (Date.now() - lastBeat > 600000) { lastBeat = Date.now(); log('polling: ' + polls + ' checks so far, ' + entries.length + ' waiting'); }
  if (!fresh.length) return;
  if (Date.now() < nextPostAt) return;
  const payload = payloadOf(fresh);
  const names = fresh.map(e => e.layout + '/' + e.box + ' (' + e.do + ')').join(', ');
  let status;
  try { status = await post(payload); } catch (e) { status = 'no answer: ' + (e.cause?.code || e.name || e.message); }
  if (typeof status === 'number' && status >= 200 && status < 300) {
    for (const e of fresh) state.reported[keyOf(e.layout, e.box, e.at)] = e.at || new Date().toISOString();
    const keys = Object.keys(state.reported);
    if (keys.length > KEEP_REPORTED) for (const k of keys.slice(0, keys.length - KEEP_REPORTED)) delete state.reported[k];
    saveState(state);
    postFails = 0;
    log('new send: ' + names + '; webhook answered ' + status);
  } else {
    postFails++;
    const wait = Math.min(SLOW * 10, 5000 * 2 ** Math.min(postFails, 6));
    nextPostAt = Date.now() + wait;
    log('new send: ' + names + '; webhook did not take it (' + status + '), try ' + postFails + ', next try in ' + Math.round(wait / 1000) + ' s');
  }
}

async function main() {
  log('send-watch starting (pid ' + process.pid + ')');
  while (!stopping) {
    let wait = EVERY;
    try { await tick(); errors = 0; }
    catch (e) {
      errors++;
      const why = e && e.message ? e.message : String(e);
      log('check failed (' + errors + ' in a row): ' + why);
      if (child && /took longer|stopped/.test(why)) stopChild();
      if (errors >= 2 || /rate limit|limit for a minute|takes no more/i.test(why)) wait = SLOW;
    }
    if (postFails > 0) wait = Math.max(wait, Math.min(SLOW, nextPostAt - Date.now()));
    if (wait < 1000) wait = 1000;
    await sleep(wait);
  }
}
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { stopping = true; log('send-watch stopping (' + sig + ')'); stopChild(); setTimeout(() => process.exit(0), 300); });
main();

}
const HELP = [
  'Usage: node watch.mjs [--config /absolute/path/config.json] [options]',
  'Default config: ~/Exp7/send-watch/config.json',
  'Options: --url --server --home --platform --gh --node --secret-file',
  'Each option has an environment variable, for example EXP7_SEND_WATCH_URL.',
  'Command-line options come before environment variables, which come before the config file.'
].join(String.fromCharCode(10));

function isMain() {
  if (!process.argv[1]) return false;
  try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); }
  catch { return false; }
}
if (isMain()) {
  if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) console.log(HELP);
  else run().catch(e => { console.error('send-watch could not start: ' + (e && e.message ? e.message : String(e))); process.exitCode = 1; });
}
