#!/usr/bin/env node
/* exp7-composer-mcp: the Exp7 composer as an MCP app. Where its layouts are is chosen here, and there is no default:
 *   node dist/server.js --home /path/to/apps-mcp --platform owner/name --gh /path/to/gh
 *       in the person's own data repo, sealed (sealed.ts, computer.ts). --home is the folder of exp7-apps-mcp with the key of the person's apps; apps can be pushed to that repo too (platform.ts)
 *   node dist/server.js --dir /path/to/composer-layouts
 *       in a folder on this computer, and nowhere else. It must already exist. With --platform and --gh apps can be pushed
 * Either is over stdio, for an agent on this computer. With both it does not start: neither stands in for the other. And with either:
 *   --online https://composer.example.com/mcp --port 47931 --door /path/to/door
 *       over HTTP on this computer instead, behind a sign-in, for a tunnel to bring to that address (door.ts, online.ts)
 *   --apps /path/to/apps-mcp      Preview can run on the person's real data (real.ts). With --online too only when --online-real says so
 *   --trash /path/to/program      another program than /usr/bin/trash puts a deleted layout in the Trash
 * Run in a terminal, and then it ends:
 *   --home ... --set-key                                          asks for the key code, unseen (Exp7, an app's account menu, Copy key code). exp7-apps-mcp's own --set-key does the same
 *   --home ... --platform ... --gh ... --import /path/to/composer-layouts      puts the layouts of that folder in the repo, and reads them back (import.ts)
 *   --door ... --set-passcode      asks for the passcode, unseen, twice; ends every sign-in
 *   --door ... --sign-out          ends every sign-in
 * The screen (dist/composer.html) and the composer's functions (dist/composer-geometry.js) come from npm run build. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';
import { loadGeometry } from './geometry.js';
import { Layouts } from './layouts.js';
import type { Store } from './store.js';
import { Local } from './local.js';
import { Sealed } from './sealed.js';
import { openSealed } from './computer.js';
import { importAll } from './import.js';
import { beside } from './beside.js';
import { Gh } from './gh.js';
import { makeServer } from './composer.js';
import { Door, setPasscode, signOut } from './door.js';
import { serveOnline } from './online.js';
import { Platform } from './platform.js';
import { pushEngine } from './engine.js';
import { realApps, type RealApps } from './real.js';
import type { Reach } from './research.js';

const log = (s: string) => process.stderr.write(new Date().toISOString() + ' exp7-composer-mcp: ' + s + '\n');
function stop(why: string): never { process.stderr.write('exp7-composer-mcp: ' + why + '\n'); process.exit(1); }
const args = process.argv.slice(2), has = (k: string) => args.includes(k), value = (k: string) => { const i = args.indexOf(k), v = i < 0 ? undefined : args[i + 1]; return v === undefined || v.startsWith('--') ? undefined : v; };
const attempt = <T>(f: () => T): T => { try { return f(); } catch (e) { return stop((e as Error).message); } };

/* unseen(ask) -> a line typed in the terminal, not shown */
function unseen(ask: string): Promise<string> {
  if (!process.stdin.isTTY) stop((has('--set-key') ? '--set-key' : '--set-passcode') + ' asks in a terminal');
  process.stderr.write(ask); process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
  return new Promise(ok => {
    let s = ''; const on = (d: string) => { for (const c of d.replace(/\u001b\[20[01]~/g, '')) {
      if (c === '\r' || c === '\n') { process.stdin.off('data', on); process.stdin.setRawMode(false); process.stdin.pause(); process.stderr.write('\n'); ok(s); return; }
      if (c === '\u0003') { process.stdin.setRawMode(false); process.stderr.write('\n'); process.exit(1); } if (c === '\u007f') s = s.slice(0, -1); else if (c >= ' ') s += c; } };
    process.stdin.on('data', on);
  });
}

if (has('--set-passcode') || has('--sign-out')) {
  const door = value('--door'); if (!door) stop('name the door folder with --door');
  if (has('--sign-out')) { const w = attempt(() => signOut(door)); if (w) stop(w); process.stderr.write('Every sign-in is over.\n'); }
  else { const a = await unseen('New passcode (12 characters or more, not shown): '), b = await unseen('Again: '); if (a !== b) stop('the two are not the same, so nothing changed'); const w = attempt(() => setPasscode(door, a)); if (w) stop(w); process.stderr.write('The passcode is set, and every sign-in before it is over.\n'); }
  process.exit(0);
}

const home = has('--home') ? path.resolve(value('--home') || stop('--home names the folder of exp7-apps-mcp, where the key is')) : undefined, waits = async <T>(p: Promise<T>): Promise<T> => p.catch((e: Error) => stop(e.message));
if (has('--set-key')) {
  if (!home) stop('name the folder the key is kept in with --home'); const keys = new (await waits(beside('--set-key'))).Home(home), w = keys.setKey(await unseen('Key code of your apps\' backups (not shown): ')); if (w) stop(w);
  process.stderr.write('The key is kept in ' + keys.dir + '.\n'); process.exit(0);
}
if (has('--home') && has('--dir')) stop('--home keeps layouts in your data repo and --dir in a folder on this computer: start it with one of them');
if (!has('--home') && !has('--dir')) stop('start it with --home <folder>, --platform and --gh, for layouts in your data repo, sealed; or with --dir <folder>, for layouts in a folder on this computer and nowhere else');
if (home && !has('--platform')) stop('--home needs --platform and --gh, the data repo the layouts are in');

/* with no --platform there is no push: no tool for it, and no button */
const gh = has('--platform') ? attempt(() => new Gh(value('--platform') || '', value('--gh') || '')) : null, platform = gh && new Platform(gh, id => fs.readFileSync(new URL('./' + id + '-screens.json', import.meta.url), 'utf8'));
const G = await waits(loadGeometry()), trash = has('--trash') ? path.resolve(value('--trash') || stop('--trash names a program')) : undefined;
const store: Store = home ? await waits(openSealed(home, gh!, { trash, log })) : attempt(() => new Local(value('--dir') || stop('--dir names the folder the layouts live in'), trash));

if (has('--import')) {
  if (!home) stop('--import puts layouts in your data repo: it needs --home, --platform and --gh'); const from = attempt(() => new Local(value('--import') || stop('--import names the folder the layouts are in')));
  const say = (s: string) => { process.stdout.write(s + '\n'); }, r = await importAll(G, from, store, () => (store as Sealed).anew(), say); if (!r.ok) stop('nothing was imported: ' + r.why);
  const { taken, left } = r.value, n = (w: string) => taken.filter(t => t.was === w).length, older = taken.reduce((a, t) => a + t.older, 0), other = [...left, ...taken.flatMap(t => t.other.map(o => t.id + '/' + o))];
  if (older) say(older + ' older built files, which nothing shows any more, were left in the folder.'); if (other.length) say('Left in the folder, since they are no part of a layout: ' + other.slice(0, 20).join(', ') + (other.length > 20 ? ' and ' + (other.length - 20) + ' more' : '') + '.');
  say(n('imported') + ' imported, ' + n('same') + ' there already, ' + n('not') + ' not imported. ' + from.root + ' was only read, and is as it was: keep it until you are satisfied.'); process.exit(n('not') ? 1 : 0);
}
if (home && !attempt(() => (store as Sealed).ground.key())) log('there is no key in ' + home + ' yet: every layout says so till its owner types it, with --set-key');
const layouts = new Layouts(G, store);
const screenFile = fileURLToPath(new URL('./composer.html', import.meta.url));
if (!fs.existsSync(screenFile)) stop(screenFile + ' is missing: run npm run build');
const screen = fs.readFileSync(screenFile, 'utf8');
/* optional topic skills stay next to the package (skills/), loaded once and offered on demand; they are not packed into the platform */
const skillsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills');
if (!fs.existsSync(skillsDir)) stop(skillsDir + ' is missing: the composer\'s optional topic skills');
const skills = await waits(loadSkills(skillsDir, { strict: true, onWarning: w => log('skills: ' + w.path + ': ' + w.message) }));
if (!skills.entries.length) stop(skillsDir + ' has no skills');
/* find_prior_work looks in the skills and in docs/research of this copy of the repo, and on the web: each fails alone when it can't (research.ts) */
const repoRoot = fileURLToPath(new URL('../../', import.meta.url)), ghPath = value('--gh');
const research: Reach = { folders: [skillsDir, path.join(repoRoot, 'docs', 'research')], root: repoRoot, fetch: globalThis.fetch, gh: ghPath && fs.statSync(ghPath, { throwIfNoEntry: false })?.isFile() ? ghPath : null };

/* real data leaves this computer only when it is said outright: the online composer does not start with --apps alone */
if (has('--apps') && has('--online') && !has('--online-real')) stop('--apps alone is for the composer on this computer. Online, real data goes to each screen that is signed in, over the internet: say so with --online-real');
if (has('--online-real') && !(has('--online') && has('--apps'))) stop('--online-real goes with --online and --apps');
if (has('--apps') && !platform) stop('--apps needs --platform and --gh, the app repo the backups are in');
const real: RealApps | null = has('--apps') ? await realApps(path.resolve(value('--apps') || stop('--apps names the --home folder of exp7-apps-mcp')), value('--platform')!, value('--gh')!).catch((e: Error) => stop(e.message)) : null;

/* the copy of the Exp7 repo this runs from */
const engine = gh && ((back: boolean) => pushEngine(gh, fileURLToPath(new URL('../../', import.meta.url)), back));

if (has('--online')) {
  const at = value('--online'), port = Number(value('--port')), door = value('--door');
  const address = attempt(() => new URL(at || '')); if (address.protocol !== 'https:' || address.pathname === '/' || address.search || address.hash) stop('--online is the public https address with a path, such as https://composer.example.com/mcp');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) stop('--port is a port from 1024 to 65535'); if (!door) stop('name the door folder with --door');
  if (!fs.existsSync(door)) stop('there is no passcode yet: run it with --set-passcode first');
  const inside = store instanceof Local ? path.relative(store.root, attempt(() => fs.realpathSync(path.resolve(door)))) : '..'; if (!inside.startsWith('..') && !path.isAbsolute(inside)) stop('the door folder can\'t be in the layouts\' folder');
  const s = serveOnline(() => makeServer(G, layouts, screen, platform, real, true, skills, engine, research), attempt(() => new Door(door, address.href, log)), address, port, log);
  s.on('error', e => stop(e.message)); s.on('listening', () => log('online at ' + address.href));
} else serveStdio(() => makeServer(G, layouts, screen, platform, real, false, skills, engine, research), { onerror: e => process.stderr.write('exp7-composer-mcp: ' + e.message + '\n') });
