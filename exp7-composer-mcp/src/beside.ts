/* exp7-apps-mcp, beside this one and built: what the two servers share is its code, and not a copy. The key and how it is kept (home.ts), how an app's data is sealed and opened (backup.ts), the
 * platform's own way of writing it down (lean.ts), and the person's apps (apps.ts). */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import type { RealApps } from './real.js';

export const BESIDE = fileURLToPath(new URL('../../exp7-apps-mcp/dist/', import.meta.url));
export interface Key { raw: Uint8Array; id: string }
export interface Keys { readonly dir: string; key(): Key | null; setKey(code: string): string | null }
export interface Beside {
  Apps: new (lean: unknown, repo: unknown, home: Keys) => RealApps; Repo: new (name: string, gh: string) => unknown; Home: new (dir: string) => Keys; Lean: { load(): Promise<unknown> };
  sealBackup(lean: unknown, id: string, data: unknown, key: Key, shell: string, app: string): Promise<{ text: string; savedAt: string }>;
  openBackup(lean: unknown, id: string, text: string, key: Key, app: string): Promise<{ data: Record<string, unknown> }>;
}
/* beside(what, at) -> its parts; throws, saying what is missing. what: the word on the command line that needs it */
export async function beside(what: string, at = BESIDE): Promise<Beside> {
  const names = ['apps.js', 'lean.js', 'repo.js', 'home.js', 'backup.js'];
  for (const n of names) if (!fs.existsSync(path.join(at, n))) throw new Error(what + ' needs exp7-apps-mcp beside this one, built: ' + path.join(at, n) + ' is missing');
  return Object.assign({}, ...await Promise.all(names.map(n => import(pathToFileURL(path.join(at, n)).href)))) as Beside;
}
