# Current official Timefold research — 2026-11-07 CST

Official current docs/release search still identifies2.8.0 (releasedNov3) as current; existing actual installed2.8.0 retained. No dependency download/signup/license purchase. Actual M3 JVM runs, same constraints/objective, one search thread/512MiB.

Sources opened this stage:
- https://docs.timefold.ai/timefold-solver/latest/optimization-algorithms/neighborhoods
- https://docs.timefold.ai/timefold-solver/latest/optimization-algorithms/move-selector-reference
- https://docs.timefold.ai/timefold-solver/latest/upgrading-timefold-solver/upgrade-to-latest
- https://docs.timefold.ai/timefold-solver/latest/commercial-editions/commercial-editions
- https://github.com/timefoldai/timefold-solver/releases

Official guidance: domain-specific custom moves can coordinate many entities; generate lazily JIT rather than preallocating a move list, retain generic change moves, use MutableSolutionView.changeVariable for automatic score notifications/undo, develop under FULL_ASSERT/MoveTester. MoveIteratorFactory selectors remain supported throughout2.x but are not stable public API; our actual Move and MutableSolutionView are public preview APIs. Neighborhoods preview is recommended for new development but its lack of probability weighting would prevent controlled preservation of the existing tuned generic/RR distribution. Therefore keep supported JIT move selectors and add a custom atomic batch move with explicit trainable probability; original generic DLA/RR configurations retained as comparators.

Community custom moves affecting many entities ARE available. Enterprise MultistageMoveSelector/nearby/multithread/partitioned features remain untested and unlicensed; do not confuse our ordinary custom batch move with paid Enterprise multistage API, or claim Community universally highest. No per-case hindsight config/portfolio deployment.

Our external/domain move: greedy branch coherence, higher-cost prerequisite options, beneficiary cohort, resource competitors and selected-descendant/start repair; no score calls in generator. Real Timefold incremental score/acceptor chooses it alongside full existing neighborhoods. Unlike native v28, unlocked competitors can change options. Generated no-op/failure/20ms-bound/64task-limit attempts are counted; actual execute invocations include evaluations/assertions, NOT necessarily accepted steps. Timefold source and full neutral validation/score recomputation/MoveTester+FULL_ASSERT evidence included.
