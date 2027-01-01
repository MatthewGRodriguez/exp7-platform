/* Layer sendwatch: the optional Send watcher, with a made-up composer server and a webhook on this computer. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Checks } from './lib/check.mjs';

const watcher = fileURLToPath(new URL('../../exp7-composer-mcp/send-watch/watch.mjs', import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const v = fn(); if (v) return v; } catch {}
    await sleep(50);
  }
  throw new Error('timed out waiting for the watcher');
}

export async function layerSendWatch() {
  const C = Checks('sendwatch');
  const w = await import(pathToFileURL(watcher).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-sendwatch-'));
  const configPath = path.join(tmp, 'config.json'), secretPath = path.join(tmp, 'secret');
  const dataPath = path.join(tmp, 'data.json'), startsPath = path.join(tmp, 'starts'), server = path.join(tmp, 'server.mjs');
  const secret = 'made-up-secret-for-testing';
  const requests = [];
  let response = 500, child = null, errors = '';
  const webhook = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => body += d);
    req.on('end', () => {
      requests.push({ method: req.method, body, signature: req.headers['x-exp7-signature'], type: req.headers['content-type'], status: response });
      res.writeHead(response); res.end();
    });
  });
  const putData = layouts => {
    fs.writeFileSync(dataPath + '.tmp', JSON.stringify(layouts));
    fs.renameSync(dataPath + '.tmp', dataPath);
  };
  const read = name => { try { return fs.readFileSync(path.join(tmp, name), 'utf8'); } catch { return ''; } };
  const state = () => JSON.parse(read('state.json'));
  const polls = () => Number(/checks=(\d+)/.exec(read('last-poll'))?.[1] || 0);
  const starts = () => read('starts').trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const make = (box, at, extra = {}) => ({ box, do: 'build', at, ...extra });
  const first = make('box1', '2030-01-01T00:00:00Z');
  const second = make('box2', '2030-01-01T00:01:00Z', { brief: 'private made-up brief', file: 'private-file' });
  const layout = sent => [{ id: 'demo', name: 'Demo layout', data: { private: 'made-up private data' }, sent }];
  const throws = fn => { try { fn(); return false; } catch { return true; } };
  function start() {
    return spawn(process.execPath, ['--import', pathToFileURL(path.join(tmp, 'fast.mjs')).href, watcher, '--config', configPath], {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('EXP7_SEND_WATCH_')))
    });
  }
  function launch() {
    child = start();
    child.stderr.on('data', d => errors += String(d));
  }
  async function stop() {
    const c = child; child = null;
    if (!c || c.exitCode !== null || c.signalCode !== null) return;
    await new Promise(resolve => {
      const t = setTimeout(() => c.kill('SIGKILL'), 3000);
      c.once('exit', () => { clearTimeout(t); resolve(); });
      c.kill('SIGTERM');
    });
  }
  try {
    const body = JSON.stringify({ sent: [] }), t = 1893456000;
    const expected = crypto.createHmac('sha256', secret).update(t + '.' + body).digest('hex');
    C.ok('signature is t=<unix>,v1=<hex HMAC-SHA256 of t.body>', w.sign(secret, t, body) === 't=' + t + ',v1=' + expected);
    const entries = w.entriesOf(layout([second]));
    C.ok('payload holds only layout id and name and box, do and at', JSON.stringify(w.payloadOf(entries)) === JSON.stringify({
      sent: [{ layout: 'demo', name: 'Demo layout', boxes: [{ box: 'box2', do: 'build', at: second.at }] }]
    }));
    const known = { reported: { [w.keyOf('demo', 'box2', second.at)]: second.at } };
    C.ok('a reported send is not sent again', w.freshOf(entries, known).length === 0);
    C.ok('sending the same box again at another time is new', w.freshOf(w.entriesOf(layout([make('box2', '2030-01-02T00:00:00Z')])), known).length === 1);
    C.ok('the same box in another layout is new', w.freshOf(w.entriesOf([{ ...layout([second])[0], id: 'other' }]), known).length === 1);

    await new Promise(resolve => webhook.listen(0, '127.0.0.1', resolve));
    const url = 'http://127.0.0.1:' + webhook.address().port + '/hook';
    const config = { url, server, home: path.join(tmp, 'home'), platform: 'example/demo-data', gh: path.join(tmp, 'gh'), node: process.execPath };
    fs.writeFileSync(configPath, JSON.stringify(config), { mode: 0o600 });
    fs.writeFileSync(secretPath, secret + '\n', { mode: 0o600 });
    const base = w.loadConfig([], { EXP7_SEND_WATCH_CONFIG: configPath });
    C.ok('config file is read, with the secret beside it', base.url === url && base.server === server && base.secret === secretPath);
    const overridden = w.loadConfig(['--config=' + configPath, '--platform', 'example/cli'], {
      EXP7_SEND_WATCH_PLATFORM: 'example/env', EXP7_SEND_WATCH_URL: 'https://example.com/other',
      EXP7_SEND_WATCH_SECRET_FILE: path.join(tmp, 'other-secret')
    });
    C.ok('command line comes before environment, and environment before the file',
      overridden.platform === 'example/cli' && overridden.url === 'https://example.com/other' &&
      overridden.home === config.home && overridden.secret === path.join(tmp, 'other-secret'));
    C.ok('unknown options are refused', throws(() => w.loadConfig(['--config', configPath, '--unknown', 'x'], {})));
    C.ok('a missing config is refused', throws(() => w.loadConfig(['--config', path.join(tmp, 'missing.json')], {})));
    C.ok('a config inside the repository is refused', throws(() => w.loadConfig(['--config', fileURLToPath(new URL('./config.example.json', pathToFileURL(watcher)))], {})));
    fs.chmodSync(secretPath, 0o644);
    C.ok('a secret readable by others is refused', throws(() => w.readSecret(secretPath)));
    fs.chmodSync(secretPath, 0o600);
    C.ok('a secret with mode 600 is read without its newline', w.readSecret(secretPath) === secret);
    fs.writeFileSync(path.join(tmp, 'bad.json'), JSON.stringify({ ...config, url: 'http://example.com/hook' }));
    C.ok('an unencrypted webhook on another computer is refused', throws(() => w.loadConfig(['--config', path.join(tmp, 'bad.json')], {})));
    fs.writeFileSync(path.join(tmp, 'bad.json'), JSON.stringify({ ...config, secret }));
    C.ok('a secret put into the config is refused', throws(() => w.loadConfig(['--config', path.join(tmp, 'bad.json')], {})));

    fs.writeFileSync(server, [
      "import fs from 'node:fs';",
      "import readline from 'node:readline';",
      "const dir = new URL('.', import.meta.url);",
      "fs.appendFileSync(new URL('starts', dir), JSON.stringify({pid: process.pid, args: process.argv.slice(2)}) + '\\n');",
      "const send = m => process.stdout.write(JSON.stringify(m) + '\\n');",
      "readline.createInterface({input: process.stdin}).on('line', line => {",
      "  const m = JSON.parse(line);",
      "  if (m.method === 'initialize') send({jsonrpc:'2.0', id:m.id, result:{}});",
      "  else if (m.method === 'tools/call' && m.params.name === 'list_sent') {",
      "    const layouts = JSON.parse(fs.readFileSync(new URL('data.json', dir), 'utf8'));",
      "    send({jsonrpc:'2.0', id:m.id, result:{structuredContent:{layouts}}});",
      "  }",
      "});",
      "process.stdin.on('end', () => process.exit(0));"
    ].join('\n'));
    fs.writeFileSync(path.join(tmp, 'fast.mjs'), [
      "const realTimeout = globalThis.setTimeout, realNow = Date.now, start = realNow();",
      "Date.now = () => Math.floor(start + (realNow() - start) * 10);",
      "globalThis.setTimeout = (fn, ms, ...args) => realTimeout(fn, ms >= 1000 ? ms / 10 : ms, ...args);"
    ].join('\n'));
    putData(layout([first]));
    fs.writeFileSync(path.join(tmp, 'watch.log'), 'x'.repeat(1024 * 1024 + 1));
    launch();
    await until(() => polls() >= 2);
    C.ok('first start takes existing sends as the baseline without posting',
      requests.length === 0 && Object.hasOwn(state().reported, w.keyOf('demo', first.box, first.at)));
    C.ok('the composer server gets the configured arguments',
      JSON.stringify(starts()[0]?.args) === JSON.stringify(['--home', config.home, '--platform', config.platform, '--gh', config.gh]));
    C.ok('a log over 1 MiB is rotated', fs.existsSync(path.join(tmp, 'watch.log.1')) && fs.statSync(path.join(tmp, 'watch.log')).size < 1024 * 1024);

    putData(layout([first, second]));
    await until(() => /webhook did not take it/.test(read('watch.log')));
    C.ok('a failed post does not mark the send as reported',
      requests.length === 1 && !Object.hasOwn(state().reported, w.keyOf('demo', second.box, second.at)));
    C.ok('a failed post waits before trying again', /try 1, next try in 10 s/.test(read('watch.log')));
    response = 204;
    await until(() => Object.hasOwn(state().reported, w.keyOf('demo', second.box, second.at)));
    const delivered = requests[requests.length - 1];
    C.ok('the retry delivers the new send and a 2xx marks it reported', requests.length === 2 && delivered.status === 204);
    const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(delivered.signature || '');
    C.ok('the webhook receives a correctly signed JSON POST',
      !!match && delivered.method === 'POST' && delivered.type === 'application/json' &&
      match[2] === crypto.createHmac('sha256', secret).update(match[1] + '.' + delivered.body).digest('hex'));
    C.ok('only the new send and no private data is posted', JSON.stringify(JSON.parse(delivered.body)) === JSON.stringify(w.payloadOf(entries)));

    let p = polls();
    await until(() => polls() >= p + 2);
    C.ok('later checks do not post the same send again', requests.length === 2);

    const pid = starts()[0].pid;
    process.kill(pid, 'SIGTERM');
    await until(() => starts().length >= 2);
    p = polls();
    await until(() => polls() >= p + 1);
    C.ok('a stopped composer server is started again', starts().length === 2 && starts()[1].pid !== pid);

    await stop();
    fs.rmSync(path.join(tmp, 'last-poll'), { force: true });
    launch();
    await until(() => polls() >= 2);
    C.ok('restarting the watcher remembers reported sends without posting again', requests.length === 2);
    C.ok('the watcher started without errors and its logs do not contain the secret',
      !errors && !read('watch.log').includes(secret), errors);
  } catch (e) {
    C.ok('send watcher test completed', false, (e && e.stack ? e.stack : String(e)) + '\n' + errors + '\n' + read('watch.log').slice(-2000));
  } finally {
    await stop();
    for (const s of starts()) {
      try { process.kill(s.pid, 'SIGTERM'); } catch {}
    }
    webhook.closeAllConnections?.();
    await new Promise(resolve => webhook.close(() => resolve()));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return C;
}
