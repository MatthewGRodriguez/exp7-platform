/* The composer's agent bridge as an Unreal MCP toolset (ue/Plugins/Exp7Composer): Exp7's own plugin for the independently
 * maintained Unreal Engine fork exp7-platform. It offers an agent, through the editor's Unreal MCP server, what the bridge
 * script (the lean's composer-bridge block, exp7-bridge.py) lets it do today: the composer's view and app drafts and a
 * layer's art files in the drafts folder on this computer, never the atlas repo, never a delete. Made-up data only.
 *
 * 1. Same bridge: the plugin's composer version, draft formats, limits, names and code file are the bridge script's, so a
 *    composer update that changes the bridge fails here until the plugin follows it.
 * 2. The plugin's own rules: exactly six tools, every one but Bridge takes the composer version, reads are read and writes
 *    write, no delete, no Epic code in the plugin's files, and the EULA fork notice in its sources.
 * 3. The core (Exp7BridgeCore.cpp, standard C++), built with this computer's C++ compiler (CXX, default c++) with
 *    -fno-exceptions as the engine builds it: SHA-256, ids, path parts and UTF-8 against Node; then the same folder driven
 *    through the core and through the real bridge script, which must agree on every answer and on the bytes.
 * 4. Live, only with EXP7_UE_MCP (the editor's MCP address, e.g. http://127.0.0.1:8000/mcp) and EXP7_UE_DRAFTS (a throwaway
 *    folder, the one exp7.Composer.DraftsFolder names in the editor): the tools through the UE6 editor on Matthew's Mac, with
 *    the bridge script reading what Unreal wrote and Unreal reading what the bridge took.
 *   node tests/run.mjs uecomposer */
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';
import { leanPath, leanText, blocksOf } from './lib/lean.mjs';
import { scriptOnStandIn, STANDIN, bodyFromStandIn } from './lib/bridge_port.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, '../ue/Plugins/Exp7Composer');
const SRC = path.join(PLUGIN, 'Source/Exp7Composer/Private');
const sha = b => createHash('sha256').update(b).digest('hex');
const read = p => fs.readFileSync(p, 'utf8');

/* ---- the real bridge script, on a folder, on the stand-in port (lib/bridge_port.mjs), since the editor holds 47807 ---- */
async function startBridge(script, folder) {
  const standin = scriptOnStandIn(script);
  if (!standin) return { ok: false, said: 'the bridge script\'s PORT line is not PORT = 47807', code: undefined, ask: async () => ({ status: 0, body: Buffer.alloc(0) }), stop: async () => {} };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-uebridge-')), py = path.join(dir, 'exp7-bridge.py');
  fs.writeFileSync(py, standin);
  const proc = spawn('python3', [py, '--dir', folder], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  proc.stdout.on('data', d => { said += d; }); proc.stderr.on('data', d => { said += d; });
  const t0 = Date.now(); while (!/Listening on/.test(said) && proc.exitCode === null && Date.now() - t0 < 10000) await new Promise(r => setTimeout(r, 50));
  const code = (/Bridge code: ([0-9A-F]{4}-[0-9A-F]{4})/.exec(said) || [])[1];
  const ask = (p, o = {}) => new Promise(res => {
    const body = o.body;
    const rq = http.request({ host: '127.0.0.1', port: STANDIN, path: p, method: o.method || 'GET',
      headers: Object.assign({ Host: '127.0.0.1:' + STANDIN, 'X-Exp7-Bridge': code }, body !== undefined ? { 'Content-Length': Buffer.byteLength(body) } : {}) },
      r => { const parts = []; r.on('data', d => parts.push(d)); r.on('end', () => res({ status: r.statusCode, body: bodyFromStandIn(Buffer.concat(parts)) })); });
    rq.on('error', e => res({ status: 0, body: Buffer.from(String(e)) }));
    if (body !== undefined) rq.write(body);
    rq.end();
  });
  const stop = async () => { proc.kill('SIGINT'); const t = Date.now(); while (proc.exitCode === null && proc.signalCode === null && Date.now() - t < 5000) await new Promise(r => setTimeout(r, 50)); fs.rmSync(dir, { recursive: true, force: true }); };
  return { ok: !!code, said, code, ask, stop };
}

/* ---- the core harness ---- */
function buildCore(C) {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-uecore-')), 'core_harness');
  const cxx = process.env.CXX || 'c++';
  const r = spawnSync(cxx, ['-std=c++20', '-O1', '-Wall', '-Wextra', '-Werror', '-fno-exceptions', '-I' + SRC,
    path.join(HERE, 'ue/core_harness.cpp'), path.join(SRC, 'Exp7BridgeCore.cpp'), path.join(SRC, 'Exp7BridgeServe.cpp'), '-o', out], { encoding: 'utf8' });
  C.ok('the core builds alone with ' + cxx + ' (standard C++20, no exceptions, every warning an error)', r.status === 0, (r.stderr || '') + (r.error ? String(r.error) : ''));
  if (r.status !== 0) return null;
  return (folder, args, input) => {
    const x = spawnSync(out, [folder].concat(args), { input: input === undefined ? Buffer.alloc(0) : input, maxBuffer: 1 << 26 });
    try { return JSON.parse(x.stdout.toString('utf8')); } catch (e) { return { status: -1, why: x.stdout.toString('utf8') + x.stderr.toString('utf8') }; }
  };
}

export async function layerUeComposer() {
  const C = Checks('uecomposer');
  const lean = leanPath();
  const script = (blocksOf(leanText(lean)).find(b => b.key === 'composer-bridge') || {}).code || '';
  C.ok('the lean has the bridge script (its composer-bridge block)', /^#!\/usr\/bin\/env python3/m.test(script), lean);
  const core = read(path.join(SRC, 'Exp7BridgeCore.h')), coreCpp = read(path.join(SRC, 'Exp7BridgeCore.cpp'));
  const tool = read(path.join(SRC, 'Exp7ComposerToolset.cpp')), mod = read(path.join(SRC, 'Exp7ComposerModule.cpp'));
  const uplugin = JSON.parse(read(path.join(PLUGIN, 'Exp7Composer.uplugin'))), build = read(path.join(PLUGIN, 'Source/Exp7Composer/Exp7Composer.Build.cs'));

  /* 1. same bridge */
  const py = name => { const m = new RegExp('^' + name + ' = (.+?)\\s*(#.*)?$', 'm').exec(script); return m ? m[1] : null; };
  const pyInt = name => { const v = py(name); return v === null ? NaN : Function('"use strict";return (' + v + ');')(); };
  const cc = name => { const m = new RegExp('constexpr [^=]*\\b' + name + ' = ([^;]+);').exec(core); return m ? m[1].trim() : null; };
  const ccInt = name => { const v = cc(name); return v === null ? NaN : Function('"use strict";return (' + v.replace(/u\b/g, '') + ');')(); };
  const ccStr = name => { const v = cc(name); return v && /^"[^"]*"$/.test(v) ? v.slice(1, -1) : null; };
  C.ok('the plugin is for the bridge script\'s composer (COMPOSER)', ccInt('Composer') === pyInt('COMPOSER') && Number.isInteger(ccInt('Composer')), cc('Composer') + ' vs ' + py('COMPOSER'));
  C.ok('the same limits: a draft at most 1 MiB, 64 drafts, an art file at most 2 MiB', ccInt('MaxFile') === pyInt('MAX_FILE') && ccInt('MaxDrafts') === pyInt('MAX_DRAFTS') && ccInt('MaxArt') === pyInt('MAX_ART'),
    [cc('MaxFile'), py('MAX_FILE'), cc('MaxDrafts'), py('MAX_DRAFTS'), cc('MaxArt'), py('MAX_ART')].join(' '));
  C.ok('the same bridge format and draft formats', script.includes("'format': '" + ccStr('BridgeFormat') + "'") && script.includes("'" + ccStr('ViewDraftFormat') + "' if got[2] == 'drafts' else '" + ccStr('AppDraftFormat') + "'"),
    [ccStr('BridgeFormat'), ccStr('ViewDraftFormat'), ccStr('AppDraftFormat')].join(' '));
  C.ok('the same art path limit and code file', script.includes('len(self.path) > ' + ccInt('MaxArtPath')) && script.includes("'" + ccStr('CodeFile') + "'"), cc('MaxArtPath') + ' ' + cc('CodeFile'));
  const idSrc = (/^ID = re\.compile\(r'(.+)'\)$/m.exec(script) || [])[1], partSrc = (/^PART = re\.compile\(r'(.+?)'\)/m.exec(script) || [])[1];
  C.ok('the core names the bridge\'s id and path part patterns', !!idSrc && !!partSrc && core.includes(idSrc) && core.includes(partSrc.replace('\\-', '\\-')), idSrc + ' ' + partSrc);

  /* 2. the plugin's own rules */
  const tools = [...tool.matchAll(/Tool\(TEXT\("([A-Za-z]+)"\),/g)].map(m => m[1]);
  C.ok('exactly six tools: Bridge, ListDrafts, ReadDraft, WriteDraft, ReadArt, WriteArt (no delete)', JSON.stringify(tools) === JSON.stringify(['Bridge', 'ListDrafts', 'ReadDraft', 'WriteDraft', 'ReadArt', 'WriteArt']) && !/Delete|Remove/.test(tools.join()), tools.join());
  const req = [...tool.matchAll(/TEXT\("(read|write)"\), (?:P|Art\((?:true|false)\)|FProps\(\)), (\{[^}]*\}|TArray<FString>\(\))\)/g)].map(m => ({ access: m[1], req: m[2] }));
  C.ok('reads are marked read and writes write', req.map(r => r.access).join() === 'read,read,read,write,read,write', JSON.stringify(req));
  C.ok('every tool but Bridge takes the composer version, and a version other than this one fails', req.slice(1).every(r => r.req.includes('TEXT("composer")')) && req[0].req === 'TArray<FString>()'
    && /V->AsNumber\(\) != static_cast<double>\(exp7bridge::Composer\)/.test(tool));
  C.ok('arguments are exactly the tool\'s (no other key), each its own type', (tool.match(/OnlyKeys\(Args,/g) || []).length === 5 /* ReadArt and WriteArt share one */ && /additionalProperties"\), false/.test(tool));
  C.ok('nothing in the plugin touches the network, git or the atlas repo', ![core, coreCpp, tool, mod].some(s => /\b(HttpModule|FHttpServer|IHttpRequest|socket\(|git |GitHub)\b/.test(s)) && /Never the atlas repo/.test(tool) && /never reads or writes the atlas repo/.test(core));
  const files = []; const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))); walk(PLUGIN);
  C.ok('no Epic code in the plugin: no file carries Epic\'s copyright', files.length > 0 && files.every(f => !/Copyright Epic Games/.test(read(f))), files.filter(f => /Copyright Epic Games/.test(read(f))).join());
  C.ok('the sources say they are built only in the independently maintained fork, under the EULA that ships with it', /independently maintained Unreal Engine fork/.test(read(path.join(SRC, 'Exp7ComposerToolset.h'))) && /independently maintained/.test(build) && /independently maintained/.test(uplugin.Description) && /EULA/.test(build));
  C.ok('an editor module only, needing the Toolset Registry and Unreal MCP', uplugin.Modules.length === 1 && uplugin.Modules[0].Type === 'Editor' && JSON.stringify(uplugin.Modules[0].TargetAllowList) === '["Editor"]'
    && ['ToolsetRegistry', 'ModelContextProtocol'].every(n => uplugin.Plugins.some(p => p.Name === n && p.Enabled === true)) && /"ToolsetRegistry"/.test(build));
  C.ok('a registry that is missing or refuses the toolset is logged and nothing else stops', /Registry == nullptr\)[\s\S]*?return;/.test(mod) && /RegisterToolsetForPlugin[\s\S]*?return;/.test(mod));
  C.ok('the core throws nothing: every filesystem call takes an error code', !/\bthrow\b|\btry\b|\bcatch\b/.test(coreCpp) && !/fs::(file_size|exists|rename|create_directories|is_regular_file|is_directory|weakly_canonical|remove)\([^)]*\)(?!\s*;\s*\/\/)/.test(coreCpp.replace(/fs::\w+\([^()]*(\([^()]*\))?[^()]*,\s*(Ec|Ignored)\)/g, '')));

  /* 3. the core */
  const run = buildCore(C);
  if (run) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp7-uecore-run-'));
    const lens = [0, 1, 55, 56, 63, 64, 65, 119, 120, 127, 128, 1000];
    for (let i = 0; i < 40; i++) lens.push(Math.floor(Math.random() * 3000));
    const bad = lens.map(n => randomBytes(n)).concat([Buffer.alloc(1 << 20, 7)]).filter(b => run(tmp, ['sha'], b).sha !== sha(b));
    C.ok('SHA-256 is Node\'s, on ' + (lens.length + 1) + ' inputs (0 B to 1 MiB, every padding edge)', bad.length === 0, bad.length + ' differ');
    const idRe = new RegExp(idSrc), partRe = new RegExp(partSrc);
    const ids = ['a', 'A', 'a1', 'view1', 'a_b', 'Z' + 'z'.repeat(39), 'Z' + 'z'.repeat(40), '', '1a', '_a', 'a-b', 'a.b', 'a b', 'é', 'aé', 'a/b', '..', 'a\u0000'.slice(0, 1) + 'b'];
    const parts = ['a', 'a.svg', 'a-b.c', '1', '_x', 'x'.repeat(200), 'x'.repeat(201), '', '.', '..', '.a', '-a', 'a/b', 'a b', 'é.svg', 'a..b', 'a.'];
    const badId = ids.filter(s => run(tmp, ['id', s]).ok !== idRe.test(s)), badPart = parts.filter(s => run(tmp, ['part', s]).ok !== partRe.test(s));
    C.ok('ids and path parts match exactly what the bridge\'s patterns match', badId.length === 0 && badPart.length === 0, JSON.stringify({ badId, badPart }));
    const utf = [Buffer.from('plain'), Buffer.from('Café Ñandú 😀'), Buffer.from([0xC0, 0x80]), Buffer.from([0xE0, 0x80, 0x80]), Buffer.from([0xED, 0xA0, 0x80]), Buffer.from([0xF4, 0x90, 0x80, 0x80]),
      Buffer.from([0xE2, 0x82]), Buffer.from([0x80]), Buffer.from([0xF0, 0x9F, 0x98, 0x80])];
    for (let i = 0; i < 300; i++) utf.push(randomBytes(1 + (i % 12)));
    const dec = new TextDecoder('utf-8', { fatal: true }), isU = b => { try { dec.decode(b); return true; } catch (e) { return false; } };
    const badU = utf.filter(b => run(tmp, ['utf8'], b).ok !== isU(b));
    C.ok('UTF-8 is checked as a fatal decoder checks it (' + utf.length + ' inputs)', badU.length === 0, badU.map(b => b.toString('hex')).slice(0, 5).join(' '));

    const folder = path.join(tmp, 'drafts');
    const r0 = run(folder, ['ready']);
    C.ok('a folder the bridge has not made yet fails alone, saying to start the bridge once with it', r0.status === 404 && /start the Exp7 bridge once with --dir/.test(r0.why), JSON.stringify(r0));
    C.ok('a path that is not whole fails', run('drafts', ['ready']).status === 404 && run('', ['ready']).status === 404);
    const b = await startBridge(script, folder);
    C.ok('the real bridge script starts on the made-up folder', b.ok, b.said);
    if (b.ok) {
      try {
        C.ok('the folder the bridge made is ready for the core', run(folder, ['ready']).status === 200);
        const draft = (id, more) => JSON.stringify(Object.assign({ format: 'exp7-view-draft/6', id, layers: [{ id: 'l1', name: 'Café' }] }, more || {}));
        const app = id => JSON.stringify({ format: 'exp7-app-draft/5', id, run: null });
        const listOf = async kind => { const r = await b.ask(kind === 'view' ? '/drafts' : '/apps'); return JSON.parse(r.body.toString('utf8')); };
        const same = async kind => { const p = await listOf(kind), c = run(folder, ['list', kind]); return c.status === 200 && JSON.stringify(p.drafts) === JSON.stringify(c.drafts) && p.left === c.left; };
        C.ok('an empty folder lists the same, view drafts and app drafts', await same('view') && await same('app'));

        const d1 = Buffer.from(draft('view1'));
        const w1 = run(folder, ['write', 'view', 'view1'], d1), g1 = await b.ask('/drafts/view1');
        C.ok('a draft written through the core is what the bridge gives the composer, byte for byte', w1.status === 200 && w1.sha === sha(d1) && g1.status === 200 && g1.body.equals(d1), JSON.stringify(w1));
        const d2 = Buffer.from(draft('view2', { note: 'from the composer' })), p2 = await b.ask('/drafts/view2', { method: 'PUT', body: d2 }), r2 = run(folder, ['read', 'view', 'view2']);
        C.ok('a draft the composer put through the bridge reads the same through the core', p2.status === 200 && r2.status === 200 && r2.sha === sha(d2) && r2.size === d2.length, JSON.stringify(r2));
        const a1 = Buffer.from(app('app1')), wa = run(folder, ['write', 'app', 'app1'], a1);
        C.ok('app drafts go in apps/, the same for both', wa.status === 200 && (await b.ask('/apps/app1')).body.equals(a1) && await same('app') && await same('view'));
        const d1b = Buffer.from(draft('view1', { edited: true })), w1b = run(folder, ['write', 'view', 'view1'], d1b);
        C.ok('writing a draft again replaces it whole, and leaves no .tmp behind', w1b.status === 200 && (await b.ask('/drafts/view1')).body.equals(d1b) && !fs.readdirSync(folder).some(n => n.endsWith('.tmp')));

        for (const id of ['1view', 'a-b', 'x'.repeat(41)]) {
          const c = run(folder, ['write', 'view', id], Buffer.from(draft(id))), cr = run(folder, ['read', 'view', id]), pg = await b.ask('/drafts/' + id), pp = await b.ask('/drafts/' + id, { method: 'PUT', body: draft(id) });
          C.ok('a bad id (' + id.slice(0, 12) + ') is no such draft for both', c.status === 404 && cr.status === 404 && pg.status === 404 && pp.status === 404, JSON.stringify([c, cr, pg.status, pp.status]));
        }
        C.ok('an empty id is no such draft', run(folder, ['write', 'view', ''], Buffer.from('{}')).status === 404 && run(folder, ['read', 'view', '']).status === 404);
        const missing = run(folder, ['read', 'view', 'nothere']);
        C.ok('a draft that is not there: 404 for both', missing.status === 404 && (await b.ask('/drafts/nothere')).status === 404);
        const big = Buffer.alloc((1 << 20) + 1, 0x20), wb = run(folder, ['write', 'view', 'bigone'], big), pb = await b.ask('/drafts/bigone', { method: 'PUT', body: big });
        C.ok('a draft over 1 MiB: 413 for both, nothing written', wb.status === 413 && pb.status === 413 && !fs.existsSync(path.join(folder, 'bigone.json')), JSON.stringify([wb, pb.status]));
        const head = Buffer.from('{"format":"exp7-view-draft/6","id":"exact","pad":"'), tail = Buffer.from('"}');
        const exact = Buffer.concat([head, Buffer.alloc((1 << 20) - head.length - tail.length, 0x61), tail]);
        C.ok('a draft of exactly 1 MiB is taken', exact.length === 1 << 20 && run(folder, ['write', 'view', 'exact'], exact).status === 200 && (await b.ask('/drafts/exact')).status === 200, exact.length);
        fs.writeFileSync(path.join(folder, 'huge.json'), big);
        C.ok('a file over 1 MiB put there some other way reads as 413 for both', run(folder, ['read', 'view', 'huge']).status === 413 && (await b.ask('/drafts/huge')).status === 413);

        // 64 names ending .json, of any kind, fill the folder
        fs.writeFileSync(path.join(folder, 'not-an-id.json'), '{}');
        const have = () => fs.readdirSync(folder).filter(n => n.endsWith('.json')).length;
        for (let i = 0; have() < 64; i++) fs.writeFileSync(path.join(folder, 'fill' + String(i).padStart(2, '0') + '.json'), draft('fill' + i));
        const full = run(folder, ['write', 'view', 'onemore'], Buffer.from(draft('onemore'))), fullPy = await b.ask('/drafts/onemore', { method: 'PUT', body: draft('onemore') });
        C.ok('a folder holding 64 drafts takes no new one, for both (every name ending .json counts)', full.status === 413 && fullPy.status === 413, JSON.stringify([full, fullPy.status, have()]));
        C.ok('but a draft already there can still be written', run(folder, ['write', 'view', 'view2'], d2).status === 200 && (await b.ask('/drafts/view2', { method: 'PUT', body: d2 })).status === 200);
        for (let i = 64; i < 80; i++) fs.writeFileSync(path.join(folder, 'fill' + i + '.json'), draft('fill' + i));
        const lc = run(folder, ['list', 'view']);
        C.ok('past 64 the listing is the first 64 by name and says how many are left, the same for both', lc.drafts.length === 64 && lc.left > 0 && await same('view'), JSON.stringify({ n: lc.drafts.length, left: lc.left }));

        const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#E6E0F5"/></svg>');
        const wa1 = run(folder, ['writeart', 'view1', 'l1', 'run1', 'shapes/a.svg'], svg), ga1 = await b.ask('/art/view1/l1/run1/shapes/a.svg');
        C.ok('an art file written through the core is what the bridge gives the composer', wa1.status === 200 && wa1.sha === sha(svg) && wa1.size === svg.length && ga1.status === 200 && ga1.body.equals(svg), JSON.stringify(wa1));
        const ra1 = run(folder, ['readart', 'view1', 'l1', 'run1', 'shapes/a.svg']);
        C.ok('and reads back through the core', ra1.status === 200 && ra1.sha === sha(svg));
        const png = randomBytes(5000); fs.mkdirSync(path.join(folder, 'art/view1/l1/run2'), { recursive: true }); fs.writeFileSync(path.join(folder, 'art/view1/l1/run2/p.png'), png);
        C.ok('bytes the agent left there read the same through both', run(folder, ['readart', 'view1', 'l1', 'run2', 'p.png']).sha === sha(png) && (await b.ask('/art/view1/l1/run2/p.png')).body.equals(png));
        const bads = [['view1', 'l1', 'run1', '../x.svg'], ['view1', 'l1', 'run1', 'a/../../x'], ['view1', 'l1', 'run1', '.hidden'], ['view1', 'l1', 'run1', ''], ['view1', 'l1', 'run1', 'a//b'],
          ['1v', 'l1', 'run1', 'a.svg'], ['view1', 'l-1', 'run1', 'a.svg'], ['view1', 'l1', 'run1', 'a.svg/'], ['view1', 'l1', 'run1', 'x'.repeat(200) + '/' + 'y'.repeat(200) + '/' + 'z'.repeat(200)]];
        const badArt = [];
        for (const a of bads) {
          const w = run(folder, ['writeart'].concat(a), svg), r = run(folder, ['readart'].concat(a)), p = await b.ask('/art/' + a.join('/'));
          if (!(w.status === 404 && r.status === 404 && p.status === 404)) badArt.push([a.join('/').slice(0, 40), w.status, r.status, p.status]);
        }
        C.ok('art paths the bridge would not serve are refused by the core too (.., hidden, empty, bad ids, over 600 characters)', badArt.length === 0, JSON.stringify(badArt));
        const bigArt = Buffer.alloc(2 * 1024 * 1024 + 1, 1);
        C.ok('an art file over 2 MiB is not written (413)', run(folder, ['writeart', 'view1', 'l1', 'run1', 'big.bin'], bigArt).status === 413 && !fs.existsSync(path.join(folder, 'art/view1/l1/run1/big.bin')));
        fs.writeFileSync(path.join(folder, 'art/view1/l1/run2/big.bin'), bigArt);
        C.ok('one put there some other way reads as 413 for both', run(folder, ['readart', 'view1', 'l1', 'run2', 'big.bin']).status === 413 && (await b.ask('/art/view1/l1/run2/big.bin')).status === 413);
        const outside = path.join(tmp, 'outside'); fs.mkdirSync(outside); fs.writeFileSync(path.join(outside, 'secret.txt'), 'made-up');
        fs.symlinkSync(outside, path.join(folder, 'art/view1/l1/run2/link'));
        C.ok('a link out of the art folder is no art file, for both, and nothing is written through it',
          run(folder, ['readart', 'view1', 'l1', 'run2', 'link/secret.txt']).status === 404 && (await b.ask('/art/view1/l1/run2/link/secret.txt')).status === 404
          && run(folder, ['writeart', 'view1', 'l1', 'run2', 'link/new.txt'], svg).status === 404 && !fs.existsSync(path.join(outside, 'new.txt')));
        fs.mkdirSync(path.join(folder, 'art/view1/l1/run1/adir'));
        C.ok('a folder in an art file\'s place is not overwritten', run(folder, ['writeart', 'view1', 'l1', 'run1', 'adir'], svg).status === 400);
        const codeBefore = read(path.join(folder, '.exp7-bridge-code'));
        C.ok('the bridge code file is left as it was', codeBefore.trim() === b.code);
      } finally { await b.stop(); }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  /* 4. live, through the UE6 editor's Unreal MCP server */
  const mcpUrl = process.env.EXP7_UE_MCP, liveFolder = process.env.EXP7_UE_DRAFTS;
  if (!mcpUrl) {
    C.info('live run through the UE6 editor', 'not run here: set EXP7_UE_MCP (the editor\'s MCP address) and EXP7_UE_DRAFTS (a throwaway folder set as exp7.Composer.DraftsFolder) on Matthew\'s Mac');
  } else {
    await live(C, mcpUrl, liveFolder, script);
  }
  return C;
}

/* ---- a small MCP client over Streamable HTTP ---- */
function mcpClient(url) {
  let session = null, version = null, id = 0, viaSearch = false;
  const post = async (msg) => {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
    if (session) headers['Mcp-Session-Id'] = session;
    if (version) headers['MCP-Protocol-Version'] = version;
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(msg) });
    const sid = r.headers.get('mcp-session-id'); if (sid) session = sid;
    const text = await r.text();
    if (!('id' in msg)) return { status: r.status };
    const kind = r.headers.get('content-type') || '';
    const bodies = kind.includes('text/event-stream') ? text.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()) : [text];
    for (const b of bodies) { try { const j = JSON.parse(b); if (j && j.id === msg.id) return j; } catch (e) { /* not this one */ } }
    return { error: { message: 'no answer to ' + msg.method + ' (HTTP ' + r.status + '): ' + text.slice(0, 300) } };
  };
  return {
    async init() {
      const r = await post({ jsonrpc: '2.0', id: ++id, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'exp7-jrender-tests', version: '1' } } });
      if (r.result) { version = r.result.protocolVersion; await post({ jsonrpc: '2.0', method: 'notifications/initialized' }); }
      return r;
    },
    /* With tool search on (Unreal MCP's default) a toolset's tools are reached through call_tool, which passes the tool's
     * own result back as it is; with it off they are top-level tools. */
    async route() {
      const r = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/list', params: {} });
      const names = ((r.result || {}).tools || []).map(t => t.name);
      viaSearch = !names.includes('Exp7Composer.Bridge') && names.includes('call_tool');
      return { names, viaSearch };
    },
    async call(name, args) {
      const [set, bare] = name.split('.');
      const params = viaSearch ? { name: 'call_tool', arguments: { toolset_name: set, tool_name: bare, arguments: args } } : { name, arguments: args };
      const r = await post({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params });
      if (r.error) return { error: r.error.message || JSON.stringify(r.error) };
      const res = r.result || {}, text = (res.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
      if (res.isError) return { error: text };
      try { return { value: res.structuredContent || JSON.parse(text) }; } catch (e) { return { error: 'not JSON: ' + text.slice(0, 200) }; }
    }
  };
}

async function live(C, url, folder, script) {
  const home = path.join(os.homedir(), 'Exp7', 'drafts');
  if (!folder || path.resolve(folder) === path.resolve(home)) {
    C.ok('the live run has a throwaway drafts folder (EXP7_UE_DRAFTS), never ~/Exp7/drafts', false, String(folder));
    return;
  }
  const m = mcpClient(url), init = await m.init();
  C.ok('the editor\'s Unreal MCP server answers', !!init.result, JSON.stringify(init.error || init));
  if (!init.result) return;
  const how = await m.route();
  C.ok('the Exp7Composer tools are offered, at the top level or through tool search', how.names.includes('Exp7Composer.Bridge') || how.viaSearch, how.names.join(' ').slice(0, 300));
  C.info('how the tools are reached', how.viaSearch ? 'through call_tool (tool search on)' : 'as top-level tools');
  const who = await m.call('Exp7Composer.Bridge', {});
  C.ok('Exp7Composer.Bridge says exp7-bridge/1 for the lean\'s composer, on the throwaway folder', who.value && who.value.format === 'exp7-bridge/1' && who.value.composer === Number(/^COMPOSER = (\d+)/m.exec(script)[1])
    && path.resolve(who.value.folder) === path.resolve(folder), JSON.stringify(who));
  if (!who.value || path.resolve(who.value.folder) !== path.resolve(folder)) return;
  const N = who.value.composer;
  const b = await startBridge(script, folder);
  C.ok('the bridge script starts on the same folder', b.ok, b.said);
  if (!b.ok) return;
  try {
    const draft = (id, more) => JSON.stringify(Object.assign({ format: 'exp7-view-draft/6', id, layers: [{ id: 'l1', name: 'Café' }] }, more || {}));
    const w = await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest1', text: draft('uetest1') }), g = await b.ask('/drafts/uetest1');
    C.ok('a draft written through Unreal is what the bridge gives the composer, byte for byte', w.value && w.value.sha === sha(Buffer.from(draft('uetest1'))) && g.status === 200 && g.body.toString('utf8') === draft('uetest1'), JSON.stringify(w));
    await b.ask('/drafts/uetest2', { method: 'PUT', body: draft('uetest2', { from: 'composer' }) });
    const r = await m.call('Exp7Composer.ReadDraft', { composer: N, kind: 'view', id: 'uetest2' });
    C.ok('a draft the composer put reads the same through Unreal', r.value && r.value.text === draft('uetest2', { from: 'composer' }) && r.value.sha === sha(Buffer.from(r.value.text)), JSON.stringify(r).slice(0, 300));
    const l = await m.call('Exp7Composer.ListDrafts', { composer: N, kind: 'view' }), lp = JSON.parse((await b.ask('/drafts')).body.toString('utf8'));
    C.ok('the listing is the bridge\'s', l.value && JSON.stringify(l.value.drafts) === JSON.stringify(lp.drafts) && l.value.left === lp.left, JSON.stringify(l).slice(0, 300));
    const refusals = {
      'another composer version': await m.call('Exp7Composer.WriteDraft', { composer: N + 1, kind: 'view', id: 'uetest3', text: draft('uetest3') }),
      'no composer version': await m.call('Exp7Composer.ListDrafts', { kind: 'view' }),
      'not JSON': await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest3', text: '{nope' }),
      'another format': await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest3', text: JSON.stringify({ format: 'exp7-view-draft/4', id: 'uetest3' }) }),
      'an app draft as a view': await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest3', text: JSON.stringify({ format: 'exp7-app-draft/5', id: 'uetest3' }) }),
      'another id': await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest3', text: draft('uetest4') }),
      'an extra argument': await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest3', text: draft('uetest3'), force: true }),
      'a bad kind': await m.call('Exp7Composer.ListDrafts', { composer: N, kind: 'atlas' }),
      'a bad id': await m.call('Exp7Composer.ReadDraft', { composer: N, kind: 'view', id: '../x' }),
      'over 1 MiB': await m.call('Exp7Composer.WriteDraft', { composer: N, kind: 'view', id: 'uetest3', text: draft('uetest3', { pad: 'a'.repeat(1 << 20) }) }),
      'a delete': await m.call('Exp7Composer.DeleteDraft', { composer: N, kind: 'view', id: 'uetest1' }),
      'art as both text and base64': await m.call('Exp7Composer.WriteArt', { composer: N, view: 'uetest1', layer: 'l1', run: 'r1', path: 'a.svg', text: 'x', base64: 'eA==' }),
      'art out of the art folder': await m.call('Exp7Composer.WriteArt', { composer: N, view: 'uetest1', layer: 'l1', run: 'r1', path: '../a.svg', text: 'x' })
    };
    const notRefused = Object.keys(refusals).filter(k => !refusals[k].error);
    C.ok('each wrong call fails alone with why (' + Object.keys(refusals).join(', ') + ')', notRefused.length === 0, notRefused.join(', '));
    C.ok('nothing a refused call named was written, and uetest1 is still there', !fs.existsSync(path.join(folder, 'uetest3.json')) && !fs.existsSync(path.join(folder, 'uetest4.json')) && fs.existsSync(path.join(folder, 'uetest1.json')));
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>', png = randomBytes(300);
    const wt = await m.call('Exp7Composer.WriteArt', { composer: N, view: 'uetest1', layer: 'l1', run: 'r1', path: 'shapes/a.svg', text: svg });
    const wb = await m.call('Exp7Composer.WriteArt', { composer: N, view: 'uetest1', layer: 'l1', run: 'r1', path: 'p.png', base64: png.toString('base64') });
    const gt = await b.ask('/art/uetest1/l1/r1/shapes/a.svg'), gb = await b.ask('/art/uetest1/l1/r1/p.png');
    C.ok('art written through Unreal, as text and as base64, is what the bridge gives the composer', wt.value && wb.value && gt.body.toString('utf8') === svg && gb.body.equals(png), JSON.stringify([wt, wb]));
    const ra = await m.call('Exp7Composer.ReadArt', { composer: N, view: 'uetest1', layer: 'l1', run: 'r1', path: 'p.png' });
    C.ok('and ReadArt gives the same bytes back', ra.value && Buffer.from(ra.value.base64, 'base64').equals(png) && ra.value.sha === sha(png));
  } finally { await b.stop(); }
}
