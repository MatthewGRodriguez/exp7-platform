# v21 short-budget / preference-stability experiment

Source parent: frozen v20 `7b17891ee628fe8cfed2e080f362aab253ef7cb0`. All changes are inside scheduler_v21. Original JEditor/JFactor, frozen v18/v20, Timefold2.8 LA/jointTabu, old datasets and accepted v13 remain unchanged. No promotion.

## Changes and truthful boundaries
- For total requested budget <=150ms, give the unchanged frozen v18 seed the entire budget (30k shipping node cap), then native Best only if actual unused time remains. Longer budgets retain v20's min45ms/14% reserve. This is allocation policy, not a new v18 algorithm or a guarantee against clock/JIT variability.
- Use at most24% of the generation slice for previous-intent, previous-time, preference/key and two-task start-swap/revert proposals. Remaining generator stays round-robin rank/key/retime/pair heuristic. Alternative ties prioritize preference and prior ref after rank. All score callbacks are unchanged and contain no CSP.
- Candidate calendars still go through actual original non-atomic JGroup.Best and atomic interval/resource/identity circuits. `jfactor-calendar.js` is byte-exact v20. Original engine is unchanged. This remains an external heuristic, RESTRICTED pool; no unrestricted calendar-search claim. Retained seed is explicitly labelled; original Best independence preserved. ZeroBest is not marketed as a native-engine gain.
- Real native preference/tied-rank and exact prior-slot swap improvements have independent neutral-validator tests; benchmark gains (if any) must be read from raw evidence, not inferred from mechanism tests.

## Unseen families frozen before outcomes
`generate-families.py`, `FAMILY_FREEZE.json`: four different structures, NOT reseeds of trip fixtures:
1.16-task parallel production:4chains, person capacity3, machine capacity2, duration/quality/demand tradeoffs.
2.12-task fragmented availability across3days, discontinuous windows, per-task deadlines and shared lab/machine.
3.20-task repeated conditional-key diamonds with AND reconvergence, shared resource coupling and long branch depth.
4.16-task rolling replan with legitimate previous slots, hard pins, shifted windows, tied-rank preference and displacement tradeoffs.
No solver witness is present. Previous slots are real synthetic input supplied identically to every solver, not hidden optima. New ranks are explicitly declared synthetic ordinal inputs0/1/2 (rolling0/0/1), NOT claims of live-atlas compiler output. Existing13-task ranks remain the unchanged original engine export. No parameter/model tuning after observing heldout results.

## Reproduce on authorized Mac
From `/Users/user-rodri/Home/Dev/JRender/scheduler_v21`:
```
python3 generate-families.py
python3 build_candidate.py
node engine-tests.mjs
node parity-tests.mjs
node broader-tests.mjs
node conformance.mjs
node family-tests.mjs
node oracle-timefold.mjs
node run_regressions.mjs
node test_entry.mjs ./worker-tests.mjs
node benchmark-v21.mjs
python3 report_v21.py
```
Only `benchmark-v21.mjs` is the current benchmark; older copied harness/report filenames are historical references, not v21 evidence. Current five methods: frozen v18, frozen v20 in separate process, v21, actual Timefold2.8 LA, actual Timefold2.8 jointTabu. Existing main6 at100/400/500/2000ms10repeats, existing heldout2 at400ms10repeats,4new families atall4budgets5repeats =1700measured outputs.120 discarded exact-workload warmups. Same M3/Node24.13/Java22.0.2;512MiB heaps, JVM ActiveProcessorCount2, no move threads; sequential alternating order. No CPU-heavy test competes with timed benchmark.

Same original hard constraints/lex `[rank regret,pref misses,moved count,displacement minutes]`; neutral.mjs checks every result and objective; Timefold's internal/recomputed scores cross-check independently. Actual overruns retained. Input build and warm RPC recorded separately; common postvalidation/cold startup not timed in this stage. First-incumbent fields retain earlier mixed publication provenance: frozen v18/Timefold internal detection, hybrid callback after seed return; internal seed first-feasible counters are separately available. Do not directly rank mixed first-incumbent fields. p95 uses nearest rank and equals maximum for10existing /5unseen samples.

## Preserved scope / limitations
Candidate is separate `exp7-demo-jfactor-calendar-v21-candidate.html`; embedded originals, native geometry/hits, transparent/light theme, motion, proposal/ownership and CRDT code remain unchanged except narrow method receipt. Browser production Worker is required; unavailable Worker returns UNKNOWN, not quiet fallback. Private scratch is discarded, preview cannot write atlas/history; applying still uses original authority. GPU pixels/browser visual contrast/IME unverified. New family micro-oracles verify extracted2-task mappings, NOT optimality of full families. No universal Timefold superiority or all-category win is promised.
