#!/usr/bin/env node
/* exp7-composer-mcp: the Exp7 composer as an MCP app.
 *   node dist/server.js --dir /path/to/composer-layouts
 *       over stdio, for Claude Desktop on this computer
 *   node dist/server.js --dir ... --online https://composer.example.com/mcp --port 47931 --door /path/to/door
 *       over HTTP on this computer, behind a sign-in, for a tunnel to bring to that address (door.ts, online.ts)
 *   node dist/server.js --door ... --set-passcode      asks for the passcode, unseen, twice; ends every sign-in
 *   node dist/server.js --door ... --sign-out          ends every sign-in
 *   node dist/server.js --dir ... --platform owner/name --gh /path/to/gh      with either: apps can be pushed to that repo (platform.ts)
 *   node dist/server.js --dir ... --platform owner/name --gh /path/to/gh --apps /path/to/apps-mcp      Preview can run on the person's real data (real.ts). With --online too only when --online-real says so
 *   node dist/server.js --dir ... --trash /path/to/program      with either: another program than /usr/bin/trash puts a deleted layout in the Trash
 * --dir is the folder the layouts live in; it must already exist. There is no default: without it the server does not start,
 * and says why on stderr. The screen (dist/composer.html) and the composer's functions (dist/composer-geometry.js) come from
 * npm run build. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadGeometry } from './geometry.js';
import { Layouts } from './layouts.js';
import { makeServer } from './composer.js';
import { Door, setPasscode, signOut } from './door.js';
import { serveOnline } from './online.js';
import { Platform } from './platform.js';
import { realApps, type RealApps } from './real.js';

const log = (s: string) => process.stderr.write(new Date().toISOString() + ' exp7-composer-mcp: ' + s + '\n');
function stop(why: string): never { process.stderr.write('exp7-composer-mcp: ' + why + '\n'); process.exit(1); }
const args = process.argv.slice(2), has = (k: string) => args.includes(k), value = (k: string) => { const i = args.indexOf(k), v = i < 0 ? undefined : args[i + 1]; return v === undefined || v.startsWith('--') ? undefined : v; };
const attempt = <T>(f: () => T): T => { try { return f(); } catch (e) { return stop((e as Error).message); } };

/* unseen(ask) -> a line typed in the terminal, not shown */
function unseen(ask: string): Promise<string> {
  if (!process.stdin.isTTY) stop('--set-passcode asks in a terminal');
  process.stderr.write(ask); process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
  return new Promise(ok => {
    let s = ''; const on = (d: string) => { for (const c of d) {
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

const dir = value('--dir'); if (!dir) stop('start it with --dir <folder>, the folder the layouts live in');
const G = await loadGeometry().catch((e: Error) => stop(e.message));
const layouts = attempt(() => new Layouts(G, dir, has('--trash') ? path.resolve(value('--trash') || stop('--trash names a program')) : undefined));
const screenFile = fileURLToPath(new URL('./composer.html', import.meta.url));
if (!fs.existsSync(screenFile)) stop(screenFile + ' is missing: run npm run build');
const screen = fs.readFileSync(screenFile, 'utf8');

/* with no --platform there is no push: no tool for it, and no button */
const platform = has('--platform') ? attempt(() => new Platform(value('--platform') || '', value('--gh') || '')) : null;

/* real data leaves this computer only when it is said outright: the online composer does not start with --apps alone */
if (has('--apps') && has('--online') && !has('--online-real')) stop('--apps alone is for the composer on this computer. Online, real data goes to each screen that is signed in, over the internet: say so with --online-real');
if (has('--online-real') && !(has('--online') && has('--apps'))) stop('--online-real goes with --online and --apps');
if (has('--apps') && !platform) stop('--apps needs --platform and --gh, the app repo the backups are in');
const real: RealApps | null = has('--apps') ? await realApps(path.resolve(value('--apps') || stop('--apps names the --home folder of exp7-apps-mcp')), value('--platform')!, value('--gh')!).catch((e: Error) => stop(e.message)) : null;

if (has('--online')) {
  const at = value('--online'), port = Number(value('--port')), door = value('--door');
  const address = attempt(() => new URL(at || '')); if (address.protocol !== 'https:' || address.pathname === '/' || address.search || address.hash) stop('--online is the public https address with a path, such as https://composer.example.com/mcp');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) stop('--port is a port from 1024 to 65535'); if (!door) stop('name the door folder with --door');
  if (!fs.existsSync(door)) stop('there is no passcode yet: run it with --set-passcode first');
  const inside = path.relative(layouts.root, attempt(() => fs.realpathSync(path.resolve(door)))); if (!inside.startsWith('..') && !path.isAbsolute(inside)) stop('the door folder can\'t be in the layouts\' folder');
  const s = serveOnline(() => makeServer(G, layouts, screen, platform, real, true), attempt(() => new Door(door, address.href, log)), address, port, log);
  s.on('error', e => stop(e.message)); s.on('listening', () => log('online at ' + address.href));
} else serveStdio(() => makeServer(G, layouts, screen, platform, real), { onerror: e => process.stderr.write('exp7-composer-mcp: ' + e.message + '\n') });
