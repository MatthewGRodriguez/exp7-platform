/* My real data: Preview can run what is built on the person's own data, as their app repo has it backed up, instead of the composer's test data.
 * Matthew 2026-12-31: "further develop the platform / composer in a way where the composer can get the real data".
 * exp7-apps-mcp beside this one opens the backups, with the key its owner typed there, and only of the apps its owner switched on there (--on). Here they are only read: nothing
 * in this file can write, and the screen saves nothing while it runs on them. It is for the composer on this computer; the online one has it only when it is started with --online-real
 * (Matthew 2026-12-31: yes to real data in the online composer), and then it goes to each screen that is signed in.
 * What is read goes to the screen (read_real, visibility ["app"]). The agent is given no more than its shape (shape): how many, how long, and names that are in the app's own code. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

export type Real = { ok: true; data: Record<string, unknown>; saved: string } | { ok: false; why: string; no?: 'none' | 'off' };
export interface RealApps { data(id: string): Promise<Real>; end(): void }
const BESIDE = fileURLToPath(new URL('../../exp7-apps-mcp/dist/', import.meta.url));

/* realApps(home, platform, gh) -> what opens the apps' data; throws, saying what is missing. home: the folder of exp7-apps-mcp */
export async function realApps(home: string, platform: string, gh: string, beside = BESIDE): Promise<RealApps> {
  for (const n of ['apps.js', 'lean.js', 'repo.js', 'home.js']) if (!fs.existsSync(path.join(beside, n))) throw new Error('--apps needs exp7-apps-mcp beside this one, built: ' + path.join(beside, n) + ' is missing');
  if (!fs.statSync(home, { throwIfNoEntry: false })?.isDirectory()) throw new Error('--apps is the --home folder of exp7-apps-mcp: ' + home + ' is not there');
  const get = async (n: string) => await import(pathToFileURL(path.join(beside, n)).href) as Record<string, unknown>;
  const { Apps } = await get('apps.js') as { Apps: new (l: unknown, r: unknown, h: unknown) => RealApps }, { Lean } = await get('lean.js') as { Lean: { load(): Promise<unknown> } }, { Repo } = await get('repo.js') as { Repo: new (n: string, gh: string) => unknown }, { Home } = await get('home.js') as { Home: new (d: string) => unknown };
  const a = new Apps(await Lean.load(), new Repo(platform, gh), new Home(home)); if (typeof a.data !== 'function') throw new Error('exp7-apps-mcp beside this one is older than 0.5.0: build it again'); return a;
}

/* shape(v, code) -> what an agent may know of real data, to make what it builds fit it: kinds, how many, and how long a text is. No text, number, date or true or false of it is said.
 * A name of a part is said only when it is a word of the app's own code; under any other the parts are put together as '*', with how many there are. Bound driven: 6 deep */
interface Shape { kind: string; count?: [number, number]; long?: [number, number]; parts?: Record<string, Shape>; each?: Shape; some?: true }
export function shape(v: unknown, code: string): Shape {
  const words = new Set(code.match(/[A-Za-z_$][A-Za-z0-9_$.]*/g) || []); for (const w of [...words]) for (const p of w.split('.')) words.add(p);
  return of([v], 6);
  function range(l: number[]): [number, number] { return [Math.min(...l), Math.max(...l)]; }
  function of(l: unknown[], deep: number): Shape {
    const kinds = [...new Set(l.map(x => x === null ? 'nothing' : Array.isArray(x) ? 'list' : typeof x === 'object' ? 'parts' : typeof x === 'string' ? 'text' : typeof x === 'number' ? 'number' : 'yes or no'))].sort(), o: Shape = { kind: kinds.join(' or ') };
    const t = l.filter((x): x is string => typeof x === 'string'); if (t.length) o.long = range(t.map(x => x.length));
    const a = l.filter(Array.isArray) as unknown[][]; if (a.length) { o.count = range(a.map(x => x.length)); const all = a.flat(); if (all.length && deep) o.each = of(all, deep - 1); }
    const m = l.filter((x): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x));
    if (m.length && deep) {
      const said = new Map<string, unknown[]>(), rest: unknown[] = [], n = m.map(x => { let c = 0; for (const [k, y] of Object.entries(x)) if (words.has(k)) said.set(k, [...(said.get(k) || []), y]); else { c++; rest.push(y); } return c; });
      o.parts = {}; for (const [k, y] of [...said].sort((p, q) => p[0] < q[0] ? -1 : 1)) o.parts[k] = { ...of(y, deep - 1), ...(y.length < m.length ? { some: true as const } : {}) };
      if (rest.length) o.parts['*'] = { ...of(rest, deep - 1), count: range(n) };
    }
    return o;
  }
}
