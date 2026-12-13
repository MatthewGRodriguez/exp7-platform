
import { loadLean, leanPath } from './lib/lean.mjs';
const W = await loadLean(leanPath()); const L = W.Exp7Lang, F = W.Exp7Fail; await L.ready;
const c = L.load('t', 'Ok(X:float)<computes><decides>:float =\n  X = X\n  X\nS(A:float, B:float)<computes><decides>:float = Ok[A] + Ok[B]\nM(A:float)<computes><decides>:float = Min(Ok[A], 2.0)\n', [], [], []);
console.log(JSON.stringify(c.invalid));
const r = L.scoreRows(c, 'S', ['A', 'B'], [new Float64Array([1, NaN, 3]), new Float64Array([2, 2, NaN])], {});
console.log(Array.from(r.values), JSON.stringify(r.failed));
const r2 = L.scoreRows(c, 'M', ['A'], [new Float64Array([1, NaN, 3, Infinity])], {});
console.log(Array.from(r2.values), JSON.stringify(r2.failed));
