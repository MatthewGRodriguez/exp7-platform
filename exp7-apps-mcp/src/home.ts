/* What is kept on this computer, in one folder that only its user can open: the key of the person's apps' backups, and which apps an agent may ask.
 *   key.json    { format, code }      typed by the person in a terminal, unseen (--set-key); never an answer, a message or a log
 *   apps.json   { format, on: [ids], change: [ids] }   an app is off till it is switched on (--on), and only read till changes are (--on id --changes)
 *   changes.log a line for each change made: when, which app, what was asked; not what it was asked with */
import fs from 'node:fs';
import path from 'node:path';
import { parseCode, type Key } from './backup.js';

export class Home {
  readonly dir: string;
  constructor(dir: string) {
    this.dir = path.resolve(dir); fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); const s = fs.lstatSync(this.dir);
    if (!s.isDirectory()) throw new Error('--home is a folder'); if (process.platform !== 'win32' && (s.mode & 0o077)) throw new Error(this.dir + ' can be opened by others: chmod 700 it');
  }
  private file(n: string) { return path.join(this.dir, n); }
  private read(n: string): Record<string, unknown> | null { try { return JSON.parse(fs.readFileSync(this.file(n), 'utf8')) as Record<string, unknown>; } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw new Error(this.file(n) + ' does not read'); } }
  private write(n: string, v: unknown) { const t = this.file(n + '.new'); fs.writeFileSync(t, JSON.stringify(v), { mode: 0o600 }); fs.renameSync(t, this.file(n)); }
  key(): Key | null { const v = this.read('key.json'); return v && typeof v.code === 'string' ? parseCode(v.code) : null; }
  setKey(code: string): string | null { if (!parseCode(code)) return 'that is not a whole key code (exp7-apps-key-1.…)'; this.write('key.json', { format: 'exp7-apps-mcp-key/1', code: code.trim() }); return null; }
  forget() { fs.rmSync(this.file('key.json'), { force: true }); }
  private ids(k: 'on' | 'change'): string[] { const v = this.read('apps.json'), l = v && v[k]; return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []; }
  on(): string[] { return this.ids('on'); }
  change(): string[] { const on = this.on(); return this.ids('change').filter(x => on.includes(x)); }
  turn(id: string, on: boolean, change = false) { const w = (l: string[], yes: boolean) => [...l.filter(x => x !== id), ...(yes ? [id] : [])].sort(); this.write('apps.json', { format: 'exp7-apps-mcp-apps/1', on: w(this.on(), on), change: w(this.change(), on && change) }); }
  log(app: string, name: string) { fs.appendFileSync(this.file('changes.log'), JSON.stringify({ at: new Date().toISOString(), app, asked: name }) + '\n', { mode: 0o600 }); }
}
