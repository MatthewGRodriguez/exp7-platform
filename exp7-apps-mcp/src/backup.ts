/* An app's sealed backup, opened as the platform opens it (ubOpen, 1.8.200): AES-GCM under the one key of the person's apps, the header bound in, gzip when it is smaller,
 * E7C2 inside; and sealed again the same way (ubSeal) when an agent changed the app. */
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash, webcrypto } from 'node:crypto';
import type { Lean } from './lean.js';

const FMT = 'exp7-app-backup/1', SEALED = 'exp7-sealed/2', MAX = 33554432;
export interface Key { raw: Uint8Array; id: string }
export interface Backup { savedAt: string; device: string; shell: string; data: Record<string, unknown> }

/* what the platform says a change made here was made on */
export const DEVICE = 'an agent\'s computer';

/* parseCode(s) -> the key in a key code (exp7-apps-key-1.KEY.ID6), or null when it is not a whole one */
export function parseCode(s: string): Key | null {
  const m = /^\s*exp7-apps-key-1\.([A-Za-z0-9_-]{43})\.([0-9a-f]{6})\s*$/.exec(s); if (!m) return null;
  const raw = new Uint8Array(Buffer.from(m[1], 'base64url')); if (raw.length !== 32) return null;
  const id = createHash('sha256').update(raw).digest('hex').slice(0, 16); return id.slice(0, 6) === m[2] ? { raw, id } : null;
}
export const backupPath = (id: string) => 'exp7-app-v1/apps/layout_' + id + '/atlas.sealed.json';

/* openBackup(lean, id, text, key) -> what the app kept; throws, saying why, with nothing of it in the words */
export async function openBackup(lean: Lean, id: string, text: string, key: Key, app = 'layout_' + id): Promise<Backup> {
  type Head = { format: string; app: string; key: { id: string }; cipher: { name: string; iv: string }; z?: string; ct: string };
  let h: Head | null = null; try { h = JSON.parse(text) as Head; } catch { /* said below */ }
  if (!h || h.format !== SEALED || h.app !== 'userapp:' + app || !h.key || !h.cipher || typeof h.ct !== 'string') throw new Error('the file in your app repo is not a sealed backup of this app');
  if (h.key.id !== key.id) throw new Error('the backup was made with another key than the one here');
  if (h.z && h.z !== 'gzip') throw new Error('the backup uses a format this version can\'t read');
  const aad = new TextEncoder().encode([h.format, h.app, h.key.id, h.cipher.name, h.cipher.iv].concat(h.z ? [h.z] : []).join('|'));
  let plain: Uint8Array;
  try {
    const k = await webcrypto.subtle.importKey('raw', key.raw, 'AES-GCM', false, ['decrypt']);
    plain = new Uint8Array(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(h.cipher.iv, 'base64'), additionalData: aad }, k, Buffer.from(h.ct, 'base64')));
  } catch { throw new Error('the key here does not open the backup'); }
  const v = lean.record(FMT, h.z ? new Uint8Array(gunzipSync(plain, { maxOutputLength: MAX })) : plain) as Record<string, unknown> | null;
  if (!v || v.format !== FMT || v.app !== app || v.atlas === null || typeof v.atlas !== 'object' || Array.isArray(v.atlas)) throw new Error('the backup did not read whole');
  return { savedAt: String(v.savedAt), device: String(v.device), shell: String(v.shell), data: v.atlas as Record<string, unknown> };
}

/* sealBackup(lean, id, data, key, shell, app) -> the sealed file's text and when it says it was made. app: what it is sealed as, when that is no app's own data (the composer's layouts) */
export async function sealBackup(lean: Lean, id: string, data: unknown, key: Key, shell: string, app = 'layout_' + id): Promise<{ text: string; savedAt: string }> {
  const savedAt = new Date().toISOString(), plain = lean.bytes(FMT, { format: FMT, app, savedAt, device: DEVICE, shell, atlas: data }); if (!plain) throw new Error('its data could not be written as a backup');
  const z = gzipSync(plain), small = z.length < plain.length, iv = webcrypto.getRandomValues(new Uint8Array(12)), b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
  const h = { format: SEALED, app: 'userapp:' + app, key: { id: key.id }, cipher: { name: 'AES-GCM', iv: b64(iv) }, ...(small ? { z: 'gzip' } : {}) };
  const aad = new TextEncoder().encode([h.format, h.app, h.key.id, h.cipher.name, h.cipher.iv].concat(small ? ['gzip'] : []).join('|')), k = await webcrypto.subtle.importKey('raw', key.raw, 'AES-GCM', false, ['encrypt']);
  return { text: JSON.stringify({ ...h, ct: b64(new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, k, small ? z : plain))) }), savedAt };
}
