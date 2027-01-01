/* --import: the layouts of a folder on this computer (what --dir works on), put in the data repo once, each read back and compared. The folder is only read, and a layout that is in the repo already is
 * never written over: when it is the same that is said, and when it is not, so is that. Strict fail and carry on: one that can't be taken is named with why, and the rest go on. */
import { createHash } from 'node:crypto';
import { Layouts } from './layouts.js';
import type { Geometry } from './parts.js';
import type { Local } from './local.js';
import { ruleOf, type Folder, type Result, type Store } from './store.js';

export interface Taken { id: string; was: 'imported' | 'same' | 'not'; files: number; why?: string; older: number; other: string[] }
/* what of the folder goes: every file of a layout, but the built files no result.json names any more (older). other: what is no file of a layout */
function wanted(d: Folder): { names: string[]; older: number; other: string[] } {
  const all = d.files().filter(n => !n.split('/').some(p => p.startsWith('.'))), known = all.filter(n => ruleOf(n)), shown = new Set(known.filter(n => n.endsWith('/result.json')).map(n => { try { return n.slice(0, -11) + String((JSON.parse(d.text(n)) as { file?: unknown }).file); } catch { return ''; } }));
  const names = known.filter(n => !/\/result-[^/]*$/.test(n) || shown.has(n)); return { names, older: known.length - names.length, other: all.filter(n => !ruleOf(n) && n !== d.id + '.exp7-app.json') };
}
/* differs(a, names, b) -> null when b has those files and no other, byte for byte, or what is not the same */
async function differs(a: Folder, names: string[], b: Folder): Promise<string | null> {
  const there = b.files(); if (there.join() !== [...names].sort().join()) return 'the files there are others: ' + [...names.filter(n => !there.includes(n)), ...there.filter(n => !names.includes(n))].join(', ');
  const sum = (x: Buffer) => createHash('sha256').update(x).digest('hex'); await b.ready(names);
  for (const n of names) if (sum(await a.bytes(n)) !== sum(await b.bytes(n))) return n + ' is not the same there'; return null;
}

/* importAll(G, from, to, again, say) -> what became of each layout, and what else is in the folder (left: no name of a layout). again(): the same place with nothing known of it yet, so what is read back comes out of the repo and not out of memory */
export async function importAll(G: Geometry, from: Local, to: Store, again: () => Store, say: (s: string) => void): Promise<Result<{ taken: Taken[]; left: string[] }>> {
  const ids = await from.ids(); if (!ids.ok) return ids; const old = new Layouts(G, from), out: Taken[] = [], has = await to.ids(); if (!has.ok) return has;
  for (const id of ids.value.filter(n => G.IDS.test(n))) {
    const t: Taken = { id, was: 'not', files: 0, older: 0, other: [] }; out.push(t); const not = (why: string) => { t.was = 'not'; t.why = why; say(id + ': NOT imported: ' + why); };
    try {
      const r = await old.read(id), d = await from.look(id); if (!d.ok) { not(d.why); continue; } if (!r.ok) { not(r.why); continue; } const { names, older, other } = wanted(d.value); t.files = names.length; t.older = older; t.other = other;
      if (has.value.includes(id)) { const here = await to.look(id); if (!here.ok) { not(here.why); continue; } const w = await differs(d.value, names, here.value); if (w) { not('there is a layout ' + id + ' in the repo already, and it is not the same (' + w + '). Neither was changed'); continue; } t.was = 'same'; say(id + ': in the repo already, and the same (' + names.length + ' files)'); continue; }
      const made = await to.make<null>(id, async n => { for (const f of names) { const w = n.put(f, await d.value.bytes(f)); if (w) return { ok: false, why: w }; } return { ok: true, value: null }; }); if (!made.ok) { not(made.why); continue; }
      const place = again(), back = await place.look(id), w = back.ok ? await differs(d.value, names, back.value) : back.why, l = await new Layouts(G, place).read(id);
      if (w || !l.ok || JSON.stringify(l.value) !== JSON.stringify(r.value)) { not('it was written, and what is read back is not the same: ' + (w || (l.ok ? 'it reads otherwise' : l.why)) + '. Delete it there before you try again'); continue; }
      t.was = 'imported'; say(id + ': imported, and read back the same (' + names.length + ' files' + (r.value.failed.length ? '; boxes that did not read before do not now: ' + r.value.failed.map(f => f.box).join(', ') : '') + ')');
    } catch (e) { not((e as Error).message); }
  }
  return { ok: true, value: { taken: out, left: ids.value.filter(n => !n.startsWith('.') && !G.IDS.test(n)) } };
}
