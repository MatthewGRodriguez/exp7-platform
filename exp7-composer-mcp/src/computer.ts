/* The sealed layouts as the server on a computer has them (sealed.ts): the key and the sealing are exp7-apps-mcp's own code and folder (--home), and a deleted layout goes to this computer's Trash. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { beside } from './beside.js';
import type { GitHub } from './github.js';
import { atomicWrite, noTrash, toTrash, TRASH, writeAll } from './local.js';
import { Sealed, type Pace } from './sealed.js';
import { fail } from './store.js';

const SHELL = 'exp7-composer-mcp';
/* openSealed(home, gh) -> the place; throws, saying why, when it can't be used. home: the folder with the key, exp7-apps-mcp's own */
export async function openSealed(home: string, gh: GitHub, { trash = TRASH, log, pace }: { trash?: string; log?: (s: string) => void; pace?: Pace } = {}): Promise<Sealed> {
  const B = await beside('--home'), lean = await B.Lean.load(), key = { raw: new Uint8Array(32), id: createHash('sha256').update(new Uint8Array(32)).digest('hex').slice(0, 16) };
  /* an older one seals all it is given as an app's own data */
  if ((JSON.parse((await B.sealBackup(lean, '', {}, key, SHELL, 'composer')).text) as { app: string }).app !== 'userapp:composer') throw new Error('exp7-apps-mcp beside this one is older than 0.5.1: build it again');
  const keys = new B.Home(home);
  return new Sealed({
    key: () => keys.key(), noKey: 'Its owner types the key code in a terminal on this computer, with --set-key', otherKey: 'Its owner types the key code they were made with, with --set-key',
    seal: async (app, data, k) => (await B.sealBackup(lean, '', data, k, SHELL, app)).text, open: async (app, text, k) => (await B.openBackup(lean, '', text, k, app)).data,
    trash: { why: () => noTrash(trash), take(id, files) { const tmp = fs.mkdtempSync(path.join(keys.dir, 'trash-')), at = path.join(tmp, id); try { fs.mkdirSync(at, { mode: 0o700 }); return writeAll(at, files) || toTrash(trash, at); } finally { fs.rmSync(tmp, { recursive: true, force: true }); } } },
    /* in the key's folder, in finished/ */
    out(name, text) { const dir = path.join(keys.dir, 'finished'); try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); } catch (e) { return fail((e as Error).message); } const w = atomicWrite(dir, name, text); return w ? fail(w) : { ok: true, value: path.join(dir, name) }; }
  }, gh, log, pace);
}
