# v25: joint alternative/start construction (research module)

Original JFactor_exp6.js and the v24 strict-selected-DAG-twin adapter are byte-exact. No engine/scoring-callback algorithms changed. Native Best still evaluates real non-atomic transactional whole-calendar candidate groups, with rollback/identity/resource relations and exact global lex order. It does not generate the external construction proposals.

## Failure mechanism and new external construction
v24's first-fit task/ordinal loop spends scarce machine capacity before coordinating alternative choices. Randomly forcing only a few choices cannot coordinate the >=20 machine-avoiding choices required by tight128's necessary work bound. No full valid seed means zero Best calls.

v25 first preserves valid previous input, then tries unchanged greedy construction. On failure it tries:
1. Parallel schedule generation: evaluate ready task/option earliest feasible starts against discrete resource ledgers, windows/deadlines, selected conditional identity needs, pins and picks. Select the task with earliest prerequisite-ready time, then deadline/start tie breaks. Option guidance is earliest finish plus capacity-normalized resource-work opportunity cost only for resources with high cheapest-option work/capacity pressure. Deterministic RNG jitter diversifies proposal trajectories. This heuristic is NOT the benchmark lex objective and is never used to claim a score.
2. Work-cut repair fallback: allocate complete alternative choices against prefix resource-work cuts, then selected-DAG latest-start scheduling. Cuts are guidance, not sufficient feasibility or infeasibility tests. Initial work-cut-only pilot failed tight128 and is preserved. No witness or dataset-ID checks exist in either constructor.

Every complete external seed is independently checked by the frozen scheduler contract before acceptance; a separate neutral validator checks every benchmark output. A seed is explicitly external and does not count as a native improvement. Subsequent modes0/5 create full adaptive joint reconstructions; original Best chooses them alongside incumbent/other unscreened proposals. Native-selected improvements from these origins are labeled external reconstruction/Best selection, never engine-native construction.

## Search/cancellation limits
Dynamic microbatches retain at most8 calendars but have no total lifetime candidate ceiling. This remains a heuristic trajectory through finite domains, not unrestricted/completeness/optimality search. JSON snapshots carry RNG/cursor/incumbent/elapsed counters; failed construction retries across resumes. In-progress local construction is discarded on cancellation, not a serialized search frontier. Full incumbent survives cancellation and stale-model snapshots are rejected. A constructor call is synchronous with cooperative polls; no browser/Worker responsiveness guarantee is established.

No generic optimizer is hidden in a score callback. Original native score, independent contract, constraints and exact lex priorities [rank, preference misses, changed appointments, displacement minutes] remain unchanged. No lower-priority constructor heuristic can override accepted incumbent lex order.
