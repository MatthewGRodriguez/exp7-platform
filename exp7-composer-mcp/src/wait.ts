/* Waiting for what the person changes, so an agent sees it while it works with them (wait_for_change). Nothing is sent to an agent by itself over MCP that every host would pass on, so it asks, and the
 * answer comes when there is something new, or when the time is up. What is new is told from what the agent saw: every read of a layout has a name for that (seen), and what was read under it is kept here.
 * Its own work is no news: what it built, a mark, and what is off the list of what was sent. */
import { LIVE, sleep } from './github.js';
import type { Layouts, Read } from './layouts.js';
import { model } from './parts.js';
import { fail, type Result } from './store.js';

/* bound driven: one wait is at most 50 s (a host gives a tool a minute), and 4 wait at once; of 32 reads it is known what was in them */
export const LONGEST = 50, ATONCE = 4, KNOWN = 32;
export interface News { read: Read; /* what: each thing that changed, in words. null: it changed, and what is not known */ what: string[] | null }

export class Waits {
  private known = new Map<string, Read>(); private on = 0;
  constructor(private layouts: Layouts, private longest = LONGEST * 1000) {}
  /* saw(r): the agent was given this */
  saw(r: Read): void { const k = r.layout.id + ' ' + r.seen; this.known.delete(k); this.known.set(k, r); if (this.known.size > KNOWN) this.known.delete(this.known.keys().next().value!); }
  /* wait(id, seen, ms, gone) -> what is new since, or null when nothing was in that time. What can't be read ends it, and says why */
  async wait(id: string, seen: string, ms: number, gone?: AbortSignal): Promise<Result<News | null>> {
    if (this.on >= ATONCE) return fail(ATONCE + ' are waiting already, which is the most'); this.on++; const end = Date.now() + Math.min(this.longest, ms);
    try {
      for (;;) {
        this.layouts.store.refresh(); const r = await this.layouts.read(id); if (!r.ok) return r; const now = r.value, was = this.known.get(id + ' ' + seen);
        if (now.seen !== seen) { const what = was ? news(was, now) : null; if (!what || what.length) { this.saw(now); return { ok: true, value: { read: now, what } }; } } else if (!was) this.saw(now);
        const left = end - Date.now(); if (left <= 0) return { ok: true, value: null }; if (gone?.aborted) return fail('the one who waited is gone'); await sleep(Math.min(left, this.layouts.store.every(), LIVE.most));
        if (gone?.aborted) return fail('the one who waited is gone');
      }
    } finally { this.on--; }
  }
}
/* news(a, b): what somebody else did between two reads: in the layout, sent, or failed */
function news(a: Read, b: Read): string[] {
  const name = (id: string) => (b.layout.boxes.find(x => x.id === id)?.name ?? id) + ' (' + id + ')', key = (s: NonNullable<Read['sent']>[number]) => JSON.stringify([s.box, s.do, s.at, s.file]), had = new Set((a.sent ?? []).map(key)), out = model().differs(a.layout, b.layout).map(x => (x.id ? x.name + ' (' + x.id + ')' : x.name) + ': ' + x.what.join(', '));
  for (const s of b.sent ?? []) if (!had.has(key(s))) out.push(name(s.box) + ': sent, to ' + s.do);
  for (const [id, e] of Object.entries(b.errors)) if (JSON.stringify(a.errors[id]) !== JSON.stringify(e)) out.push(name(id) + ': fails, ' + e[0]);
  return out;
}
const all = new WeakMap<Layouts, Waits>();
/* waitsOf(layouts): the one there is for them, whichever session asks */
export function waitsOf(layouts: Layouts): Waits { let w = all.get(layouts); if (!w) all.set(layouts, w = new Waits(layouts)); return w; }
