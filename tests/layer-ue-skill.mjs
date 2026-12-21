/* The composer's setup prompt as an agent skill in the UE6 editor (step 3 of the composer's UE6 integration, Matthew
 * 2026-12-21: "Do these"): ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md, which the editor's Toolset Registry
 * publishes to agents when AgentMarkdownSkills.Enabled is on. Made from the lean by tools/ue/make_skill.mjs.
 * 1. The file is exactly what the lean gives today, so a composer update fails here until the skill is made again.
 * 2. Its prompt part is the composer's own prompt word for word, for the composer version the plugin is for, and it carries
 *    no bridge script (the editor is the bridge); it names only tools the toolset has, and says there is no delete.
 * 3. Live, only with EXP7_UE_MCP (the editor's MCP address) and AgentMarkdownSkills.Enabled on: the editor publishes it.
 *   node tests/run.mjs ueskill */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';
import { loadLean, leanPath } from './lib/lean.mjs';
import { SKILL, expected } from '../tools/ue/make_skill.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../ue/Plugins/Exp7Composer/Source/Exp7Composer/Private');

async function mcp(url, method, params, state) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  if (state.session) headers['Mcp-Session-Id'] = state.session;
  if (state.version) headers['MCP-Protocol-Version'] = state.version;
  const id = ++state.id;
  const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
  const sid = r.headers.get('mcp-session-id'); if (sid) state.session = sid;
  const text = await r.text();
  const bodies = (r.headers.get('content-type') || '').includes('text/event-stream') ? text.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()) : [text];
  for (const b of bodies) { try { const j = JSON.parse(b); if (j.id === id) return j; } catch (e) { /* not this one */ } }
  return { error: { message: 'no answer to ' + method } };
}

export async function layerUeSkill() {
  const C = Checks('ueskill');
  const have = fs.existsSync(SKILL) ? fs.readFileSync(SKILL, 'utf8') : '';
  const want = await expected();
  C.ok('the skill is exactly what the lean gives (else run node tools/ue/make_skill.mjs)', have === want && have.length > 0);
  C.ok('it sits where the editor looks: the plugin\'s skills/<name>/SKILL.md', path.relative(path.resolve(HERE, '../ue/Plugins/Exp7Composer'), SKILL) === path.join('skills', 'exp7-composer', 'SKILL.md'));
  const m = /^---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n/.exec(have);
  C.ok('it opens with a name and a one-line description', !!m && m[1] === 'exp7-composer' && m[2].length > 40 && m[2].length < 400, have.slice(0, 200));
  const W = await loadLean(leanPath(), {});
  const steps = W.Exp7Composer.steps();
  const core = fs.readFileSync(path.join(SRC, 'Exp7BridgeCore.h'), 'utf8');
  const composer = Number((/constexpr int Composer = (\d+);/.exec(core) || [])[1]);
  const prompt = have.split('## The composer\'s setup prompt\n\n')[1] || '';
  C.ok('its prompt part is the composer\'s own prompt, word for word', prompt === steps.replace(/\s+$/, '') + '\n');
  C.ok('for the composer the plugin is for', new RegExp('^Exp7 composer ' + composer + ': agent setup').test(prompt) && have.includes('composer: ' + composer));
  C.ok('it carries no bridge script: the editor is the bridge', !/import argparse|BaseHTTPRequestHandler|def main\(/.test(have) && /The editor is the bridge/.test(have) && /Steps 1 and 2 below .* are the editor's part: skip them/.test(have.replace(/\s+/g, ' ')));
  const tools = fs.readFileSync(path.join(SRC, 'Exp7ComposerToolset.cpp'), 'utf8');
  const named = [...new Set([...have.matchAll(/Exp7Composer\.([A-Za-z]+)|\b(ListDrafts|ReadDraft|WriteDraft|ReadArt|WriteArt)\b/g)].map(x => x[1] || x[2]))];
  C.ok('it names only tools the toolset has, and says there is no delete', named.length >= 6 && named.every(n => new RegExp('Tool\\(TEXT\\("' + n + '"\\)').test(tools)) && /There is no delete/.test(have), named.join());
  C.ok('the console command it names is the module\'s', /exp7\.Composer\.Bridge status/.test(have) && /TEXT\("exp7\.Composer\.Bridge"\)/.test(fs.readFileSync(path.join(SRC, 'Exp7ComposerModule.cpp'), 'utf8')));

  const url = process.env.EXP7_UE_MCP;
  if (!url) {
    C.info('live run through the UE6 editor', 'not run here: set EXP7_UE_MCP on Matthew\'s Mac, with AgentMarkdownSkills.Enabled on in the editor');
  } else {
    const st = { id: 0 };
    const init = await mcp(url, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'exp7-jrender-tests', version: '1' } }, st);
    if (init.result) { st.version = init.result.protocolVersion; await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Session-Id': st.session || '', 'MCP-Protocol-Version': st.version }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) }); }
    C.ok('the editor\'s Unreal MCP server answers', !!init.result, JSON.stringify(init.error || {}));
    const list = init.result ? await mcp(url, 'resources/list', {}, st) : {};
    const res = ((list.result || {}).resources || []).find(r => /exp7-composer/.test(r.uri || '') || /exp7-composer/.test(r.name || ''));
    C.info('skills the editor publishes', ((list.result || {}).resources || []).map(r => r.uri).filter(u => /skill/i.test(u)).slice(0, 12).join(' ') || '(none listed)');
    const read = res ? await mcp(url, 'resources/read', { uri: res.uri }, st) : {};
    const text = ((read.result || {}).contents || []).map(c => c.text || '').join('');
    C.ok('the editor publishes the skill, with the composer\'s prompt in it', !!res && text.includes(steps.split('\n').slice(0, 6).join('\n')), JSON.stringify(res || list.error || {}).slice(0, 300));
  }
  return C;
}
