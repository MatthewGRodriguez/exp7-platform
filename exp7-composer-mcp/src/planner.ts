/* What a built box asks of Exp7 itself (exp7.ask), answered here as the platform answers it: its own circuit language, taken out of its lean file by the
 * build (dist/planner/), runs in a context of its own with nothing of this process in it, and screen/planner.js asks it. It starts at the first question. */
import fs from 'node:fs';
import vm from 'node:vm';

type Answer = Record<string, unknown>;
interface Planner { ask(L: unknown, F: unknown, what: string, x: unknown, src?: string): Answer; read(L: unknown, F: unknown, src: string): Answer }
interface Lang { ready: Promise<boolean> }
let started: Promise<((what: string, json: string, src?: string) => string) | null> | null = null;

const READ = '\u0000read';
const file = (name: string) => new URL('./planner/' + name, import.meta.url);
async function start() {
  if (['language.js', 'circuit.wasm', 'planner.js'].some(n => !fs.existsSync(file(n)))) return null;
  const wasm = fs.readFileSync(file('circuit.wasm'));
  const c = vm.createContext({ TextEncoder, TextDecoder, performance, document: { getElementById: () => ({}) }, JRender: { embedded: () => wasm } });
  vm.runInContext(fs.readFileSync(file('language.js'), 'utf8'), c, { filename: 'language.js' }); vm.runInContext(fs.readFileSync(file('planner.js'), 'utf8'), c, { filename: 'planner.js' });
  const g = c as unknown as { Exp7Lang: Lang; Exp7Fail: unknown; Exp7Planner: Planner };
  if (!await g.Exp7Lang.ready) return null;
  /* JSON in and out: what is made in there stays in there */
  return (what: string, json: string, src?: string) => JSON.stringify(what === READ ? g.Exp7Planner.read(g.Exp7Lang, g.Exp7Fail, src || '') : g.Exp7Planner.ask(g.Exp7Lang, g.Exp7Fail, what, JSON.parse(json), src));
}
/* ask(what, x, src) -> the answer, or { why }; src: the layout's own circuit */
export async function ask(what: string, x: unknown, src?: string): Promise<Answer> {
  const f = await (started ||= start()); if (!f) return { why: 'the planner is not here: run npm run build' };
  return JSON.parse(f(what === READ ? '' : what, JSON.stringify(x === undefined ? null : x), src));
}
export interface Circuit { calls: { name: string; params: Record<string, string>; result: string }[]; invalid: string[] }
/* readCircuit(src) -> what can be called in it and what is wrong with it, as the platform would load it */
export async function readCircuit(src: string): Promise<Circuit | { why: string }> {
  const f = await (started ||= start()); return f ? JSON.parse(f(READ, 'null', src)) : { why: 'the planner is not here: run npm run build' };
}
