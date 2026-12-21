/* Layer host (exp7-platform 1.8.185, follow-up step 2): <suspends> circuit functions await tier 2 and tier 3 work.
 * - HostFloats(Job) / HostInts(Job) in a <suspends> function: Exp7Lang.scoreAsync and proposeAsync run the jobs the answer
 *   names (needs) and send the request again with their answers, round by round, on the request's own clock; the same
 *   answers give the same run;
 * - Exp7Exec.jobs: a scoreColumns job (3,000 rows, past SMALL: the worker pool where the page has one, tier 1 here, Node
 *   having no Worker), a bits job and a life job (tier 3 with a JRender GPU, tier 1 here) answer what the tiers answer;
 * - a job that fails (not in the table, a row NaN, the job function throwing) fails only the task awaiting it: CIRCUIT_FAILED
 *   recorded in the handler's or score's context, the rest carries on; the main task's own job failing fails the call;
 * - more than MAX_HOST_ROUNDS rounds of new jobs is CIRCUIT_FAILED for the call, not a silent stop.
 * Made-up data. Node has no Worker and no WebGPU: tier 2/3 routing on hardware is [USER-HW]. */
import { Checks } from './lib/check.mjs';

export async function layerHost(load) {
  const C = Checks('host'), W = await load(), F = W.Exp7Fail, L = W.Exp7Lang, E = W.Exp7Exec;
  await L.ready;
  C.ok('the lean has Exp7Lang.scoreAsync, proposeAsync and Exp7Exec.jobs', typeof L.scoreAsync === 'function' && typeof L.proposeAsync === 'function' && typeof E.jobs === 'function' && L.MAX_HOST_ROUNDS === 8);
  const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
  const chain = []; for (let i = 1; i <= 9; i++) chain.push('  A' + i + ' := HostFloats("j' + i + '")');
  const SRC = 'atlas := struct{total:float, log:[]string}\n' +
    'Job(K:string)<computes><suspends>:float =\n  V := HostFloats(K)\n  Sum(V)\n' +
    'Both()<computes><suspends>:float =\n  T := sync:\n    Job("a")\n    Job("b")\n  T(0) + T(1)\n' +
    'Words(K:string)<computes><suspends>:int =\n  V := HostInts(K)\n  Sum(V)\n' +
    'Chain()<computes><suspends>:float =\n' + chain.join('\n') + '\n  Sum(A1) + Sum(A9)\n' +
    'Put(X:float)<transacts><decides>:void =\n  set Atlas.total = X\n' +
    'Save()<transacts><suspends>:void =\n  spawn{ Job("bad") }\n  V := HostFloats("ok")\n  if (Put[Sum(V)]) {}\n' +
    'Twice(X:float)<computes>:float = X * 2.0\n' +
    'Pos(X:float)<computes><decides>:float =\n  X > 0.0\n  X\n' +
    'E.Subscribe(Save)\n';
  F.clear();
  const c = L.load('hosttest', SRC, [], ['total', 'log'], []);
  C.ok('the test circuit loads whole', c !== F.FAIL && c.invalid.length === 0, c === F.FAIL ? JSON.stringify(F.records()) : JSON.stringify(c.invalid));
  /* plain jobs */
  const asked = []; const plain = job => { asked.push(job); return job === 'a' ? [1.5, 2] : job === 'b' ? Promise.resolve(new Float64Array([3])) : Promise.reject(new Error('no ' + job)); };
  F.clear();
  let v = await L.scoreAsync(c, 'Both', {}, {}, plain);
  C.ok('a sync of two arms that each await a host job gives the sum (6.5); each job asked once', v === 6.5 && asked.slice().sort().join() === 'a,b' && F.records().length === 0, JSON.stringify([v, asked, recs()]));
  const asked1 = asked.length; v = await L.scoreAsync(c, 'Both', {}, {}, plain);
  C.ok('the same answers, the same run', v === 6.5 && asked.length === asked1 * 2);
  /* Exp7Exec jobs: tier 2 scoreColumns, tier 3 bits and life (tier 1 here) */
  const n = 3000, xs = new Float64Array(n).map((_, i) => (i % 11) - 2.5), want = xs.reduce((s, x) => s + 2 * x, 0);
  const a32 = new Uint32Array(100).map((_, i) => (i * 2654435761) >>> 0), b32 = new Uint32Array(100).map((_, i) => (i * 40503 + 7) >>> 0);
  const andSum = a32.reduce((s, x, i) => s + ((x & b32[i]) >>> 0), 0);
  const g = new Uint32Array(32); g[0] = 1 << 1; g[1] = 1 << 2; g[2] = (1 << 0) | (1 << 1) | (1 << 2);
  let lc = g; for (let i = 0; i < 4; i++) lc = E.lifeCpu(lc, 32, 32);
  const lifeSum = lc.reduce((s, x) => s + x, 0);
  const r1 = E.stats().routes[1];
  const J = E.jobs({ cols: { scoreColumns: [c, 'Twice', ['X'], ['float'], [xs], {}] }, half: { scoreColumns: [c, 'Pos', ['X'], ['float'], [xs], {}] },
    and: { bits: ['and', a32, b32] }, life: { life: [32, 32, g, 4] } });
  F.clear();
  v = await L.scoreAsync(c, 'Job', { K: 'cols' }, {}, J);
  C.ok('a scoreColumns job of 3,000 rows (past SMALL ' + E.SMALL + ') answers the column scores; awaited, summed in the circuit', v === want && E.stats().routes[1] > r1 && F.records().length === 0, JSON.stringify([v, want, recs()]));
  v = await L.scoreAsync(c, 'Words', { K: 'and' }, {}, J);
  C.ok('a bits job (and over 100 words) answers the words as ints', v === andSum, JSON.stringify([v, andSum]));
  v = await L.scoreAsync(c, 'Words', { K: 'life' }, {}, J);
  C.ok('a life job (a glider, 4 steps on 32 x 32) answers the words lifeCpu gives', v === lifeSum && lifeSum > 0, JSON.stringify([v, lifeSum]));
  /* failures */
  F.clear();
  v = await L.scoreAsync(c, 'Job', { K: 'half' }, {}, J);
  C.ok('a scoreColumns job with failing rows fails the job: the score fails (CIRCUIT_FAILED, circuit:hosttest:Job) and the rows are recorded by scoreColumns', v === F.FAIL && recs().some(r => /^CIRCUIT_FAILED circuit:hosttest:Job .*HOST.*failed \(recorded by scoreColumns\)/.test(r)) && recs().some(r => /^CIRCUIT_FAILED exec:hosttest:Pos /.test(r)), JSON.stringify(recs().slice(0, 3)));
  F.clear();
  const p = await L.proposeAsync(c, 'E', {}, { total: 0, log: [] }, E.jobs({ ok: { bits: ['or', new Uint32Array([1, 2]), new Uint32Array([0, 0])] } }));
  C.ok('a spawned task whose job is not in the table fails alone (recorded in the handler\'s context); the handler keeps its op', p !== F.FAIL && p.done === 1 && p.tasks === 1 && JSON.stringify(p.ops) === JSON.stringify([{ op: 'set', path: 'total', value: 3 }]) && recs().some(r => /^CIRCUIT_FAILED circuit:hosttest:E:\d+ a task failed alone .*HOST.*no job bad in the table/.test(r)), JSON.stringify([p, recs()]));
  F.clear();
  v = await L.scoreAsync(c, 'Job', { K: 'x' }, {}, () => { throw new Error('the job function broke'); });
  C.ok('a job function that throws is a failed job, not a throw: the score fails, recorded', v === F.FAIL && recs().some(r => /the job function broke/.test(r)), JSON.stringify(recs()));
  F.clear();
  v = await L.scoreAsync(c, 'Job', { K: 'x' }, {});
  C.ok('no jobs given: the job fails with that reason', v === F.FAIL && recs().some(r => /the call was given no jobs/.test(r)), JSON.stringify(recs()));
  F.clear();
  v = await L.scoreAsync(c, 'Job', { K: 'x' }, {}, () => [1, NaN]);
  C.ok('a job answering NaN fails the job (the language holds no NaN)', v === F.FAIL && recs().some(r => /answered NaN at 1/.test(r)), JSON.stringify(recs()));
  F.clear(); const ch = [];
  v = await L.scoreAsync(c, 'Chain', {}, {}, j => { ch.push(j); return [1]; });
  C.ok('nine jobs each found only once the one before is answered need nine rounds: past MAX_HOST_ROUNDS (8) the call fails, recorded', v === F.FAIL && ch.length === 7 && recs().some(r => /^CIRCUIT_FAILED circuit:hosttest:Chain host jobs still pending after 8 rounds: j8/.test(r)), JSON.stringify([ch, recs()]));
  F.clear();
  v = F.context('test.host.sync', () => L.score(c, 'Job', { K: 'a' }, {}), () => {});
  C.ok('the synchronous score of a function that awaits a job fails (PENDING), recorded: it never waits', v === F.FAIL && recs().some(r => /^CIRCUIT_FAILED test\.host\.sync .*PENDING, host job a has no answer yet/.test(r)), JSON.stringify([v, recs()]));
  /* 1.8.200 (Matthew 2026-12-20, his brief's step 2): a kept atlas's scoreAsync and proposeAsync answer exactly as the
   * whole-atlas ones do, and send the atlas whole once, not on every round */
  { const A0 = { total: 1.5, log: ['x'] }, K = L.keep(c, JSON.parse(JSON.stringify(A0))), J2 = job => job === 'ok' ? [2, 3] : job === 'a' ? [1.5, 2] : job === 'b' ? [3] : Promise.reject(new Error('no ' + job));
    F.clear(); const w1 = await L.scoreAsync(c, 'Both', {}, A0, J2), wr = recs();
    F.clear(); const k1 = await K.scoreAsync('Both', {}, J2), kr = recs(), s1 = K.stats();
    const k2 = await K.scoreAsync('Both', {}, J2), s2 = K.stats();
    C.ok('1.8.200: K.scoreAsync answers as scoreAsync (6.5, the same records) over several rounds, with the atlas sent whole once; a second call sends none', w1 === 6.5 && k1 === 6.5 && k2 === 6.5 && JSON.stringify(wr) === JSON.stringify(kr)
      && s1.sends === 1 && s1.calls >= 2 && s2.sends === 1 && s2.calls > s1.calls, JSON.stringify([w1, k1, k2, s1, s2, wr, kr]));
    F.clear(); const wp = await L.proposeAsync(c, 'E', {}, A0, J2), wpr = recs();
    F.clear(); const kp = await K.proposeAsync('E', {}, J2), kpr = recs(), s3 = K.stats();
    C.ok('...K.proposeAsync gives the same ops, counts and records as proposeAsync (a spawned job that fails fails only its task), still with one whole send', wp !== F.FAIL && JSON.stringify(wp) === JSON.stringify(kp) && JSON.stringify(wpr) === JSON.stringify(kpr)
      && kp.ops.length === 1 && kp.ops[0].path === 'total' && s3.sends === 1, JSON.stringify([wp, kp, wpr, kpr, s3]));
    const A1 = JSON.parse(JSON.stringify(K.atlas())), put = L.apply(A1); kp.ops.forEach(o => put(o)); K.adopt(A1, kp.ops);
    const k3 = await K.scoreAsync('Both', {}, J2), s4 = K.stats();
    C.ok('...after adopt (the host\'s new atlas, the same ops) the kept copy is still in step: equal to the host\'s, no whole send', k3 === 6.5 && K.atlas() === A1 && K.check() === true && s4.sends === 1 && A1.total === 5, JSON.stringify([s4, A1]));
    F.clear(); const bad = await K.scoreAsync('Both', undefined, J2);
    C.ok('...a call with no args fails, recorded, as the whole-atlas one does', bad === F.FAIL && recs().some(x => /score needs args/.test(x))); }
  return C;
}
