/* What an app says of a thing it gives, for an agent: exp7.offer(name, f, { says, takes, changes }). The platform takes the first two and leaves the third alone; here it is read.
 *   says     one or two sentences: what it does and what comes back
 *   takes    the one object it is asked with, as JSON Schema of the kinds below; not there when it takes nothing
 *   changes  true when it changes the app's data
 * It is the app's own text, given to an agent, so it is held to a size and a shape. Strict fail: one that is not whole is no description, and the thing is still given, by its name. */
export type Schema = { type: string | string[]; [k: string]: unknown };
export interface About { says: string; takes: Schema | null; changes: boolean }

/* bound driven */
const SAYS = 600, NOTE = 300, DEEP = 6, MANY = 200;
const TYPES = ['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'];
const plain = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v), own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
/* line(s): a text in one line, with nothing in it that is not shown */
const line = (s: string) => s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, ' ').trim();
const text = (v: unknown, max: number, what: string): string => { if (typeof v !== 'string' || !line(v) || v.length > max) throw new Error(what + ' is a text of 1 to ' + max + ' characters'); return line(v); };
const only = (o: Record<string, unknown>, ks: string[], what: string) => { const x = Object.keys(o).find(k => !ks.includes(k)); if (x !== undefined) throw new Error(what + ' knows no ' + x.slice(0, 40)); };

function schema(v: unknown, at: string, deep: number, count: { n: number }): Schema {
  if (!plain(v)) throw new Error(at + ' is an object'); if (deep > DEEP) throw new Error(at + ' is too deep'); if (++count.n > MANY) throw new Error('it has over ' + MANY + ' parts');
  only(v, ['type', 'description', 'enum', 'properties', 'required', 'items', 'additionalProperties', 'minimum', 'maximum', 'minItems', 'maxItems'], at);
  /* a list is for a part that can be one of a few plain types, null with them to clear it */
  if (!(typeof v.type === 'string' ? TYPES.includes(v.type) : Array.isArray(v.type) && v.type.length > 0 && v.type.length < 5 && v.type.every((x, i, l) => TYPES.slice(2).includes(x as string) && l.indexOf(x) === i))) throw new Error(at + ': type is one of ' + TYPES.join(', ') + ', or a list of the plain ones'); const out: Schema = { type: v.type as string | string[] };
  if (v.description !== undefined) out.description = text(v.description, NOTE, at + ': description');
  if (v.enum !== undefined) { if (!Array.isArray(v.enum) || !v.enum.length || v.enum.length > 50 || !v.enum.every(x => (typeof x === 'string' && x.length <= 80) || typeof x === 'number')) throw new Error(at + ': enum is 1 to 50 texts or numbers'); out.enum = v.enum; }
  for (const k of ['minimum', 'maximum', 'minItems', 'maxItems']) if (v[k] !== undefined) { if (typeof v[k] !== 'number' || !isFinite(v[k])) throw new Error(at + ': ' + k + ' is a number'); out[k] = v[k]; }
  if (v.items !== undefined) { if (v.type !== 'array') throw new Error(at + ': items are for an array'); out.items = schema(v.items, at + '[]', deep + 1, count); }
  if (v.type === 'object') {
    const p = v.properties === undefined ? {} : v.properties; if (!plain(p)) throw new Error(at + ': properties is an object');
    out.properties = Object.fromEntries(Object.keys(p).map(k => { if (!/^[A-Za-z_][\w-]{0,59}$/.test(k) || k === '__proto__') throw new Error(at + ': ' + k.slice(0, 40) + ' is not a name'); return [k, schema(p[k], at + '.' + k, deep + 1, count)]; }));
    if (v.required !== undefined) { if (!Array.isArray(v.required) || !v.required.every(k => typeof k === 'string' && own(p, k))) throw new Error(at + ': required names its properties'); if (v.required.length) out.required = [...new Set(v.required)]; }
    if (v.additionalProperties !== undefined) out.additionalProperties = typeof v.additionalProperties === 'boolean' ? v.additionalProperties : schema(v.additionalProperties, at + '.*', deep + 1, count);
  } else if (v.properties !== undefined || v.required !== undefined || v.additionalProperties !== undefined) throw new Error(at + ': properties are for an object');
  return out;
}
/* readAbout(v) -> the description, or why it is none */
export function readAbout(v: unknown): About | { why: string } {
  try {
    if (!plain(v)) throw new Error('it is { says, takes, changes }'); only(v, ['says', 'takes', 'changes'], 'it'); if (v.changes !== undefined && typeof v.changes !== 'boolean') throw new Error('changes is true or false');
    const takes = v.takes === undefined || v.takes === null ? null : schema(v.takes, 'takes', 1, { n: 0 }); if (takes && takes.type !== 'object') throw new Error('takes is an object: a thing is asked with one');
    return { says: text(v.says, SAYS, 'says'), takes, changes: v.changes === true };
  } catch (e) { return { why: (e as Error).message }; }
}
/* toolName(app, name) -> the name of its own tool, or null when it can't be one */
export const toolName = (app: string, name: string): string | null => { const t = app + '_' + name; return /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(t) && t !== 'list_apps' && t !== 'ask_app' ? t : null; };
