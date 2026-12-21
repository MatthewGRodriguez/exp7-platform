# Exp7 v16: richer synthetic example

Separate candidate: `exp7-demo-rich-example-v16-candidate.html` (1,496,976 bytes).
SHA256 `7cc80dd66ab12d3ca7edb98b898f97b589c1737b174e0d193d4a6607e3f437f8`.
Authoritative Mac JRender base `6d3e8382909f548a980449bdfe21adf81e0917e9`; new local revision recorded in REVISION.json. JEditor Lore111 untouched. v13 accepted main, v14 light and v15 experimental candidates are preserved, not promoted or replaced.

## What became richer
| Real constructor/model count | v15 | v16 |
|---|---:|---:|
| Items | 13 | 69 |
| Alternative groups | 1 | 10 |
| Named alternative members | 3 | 50 (5 per group) |
| Editable flattened paths | 291 | 1137 |
| Maximum editable path segments | 6 | 9 |

The original trip now branches into home-base, local mobility, heritage discovery, shared meals, craft learning, coastal exploration, evening activities, return connections and keepsakes. Names and cost/comfort/fun/hours tradeoffs are individually authored in example-data.json, not numbered duplicate filler.

Actual engine-resolved chain (six prerequisite edges):
`packing -> getthere -> hotel -> stay -> mobility -> coast -> return_route`.
Seven real branch points, no cycles or dangling model references. Most choices are immediately usable:49/50 eligible; sailing is explicitly unavailable for this synthetic date. Existing resources and Plan formulas consume the new groups' real cost/hours as before.

**No invented dependency capability:** jreq supports one prerequisite per item. Reconvergence is represented by two genuine multi-input `values.needs` conjunctions (departure group and scenic-return member), interpreted by the original pickAlt gate. These are selection gates, not fictional multi-parent jreq arrows. Public-transport and early-evening key prefixes are real existing engine semantics. All are initially met; choosing walking makes public-only coastal options genuinely ineligible. Dependency graph remains the existing jreq graph, not a newly invented gate-edge diagram.

Representative editable paths:
- `items/trip/values/itinerary/preparation/documents/tickets/outbound/reference`
- `items/trip/values/itinerary/preparation/packing/day_bag/water_litres`
- `items/stay/values/plan/resources/budget/reserve_usd`
- `items/return_route/values/needs`

Itinerary/logistics nested leaves are real typed atlas data, editable by the original proposal checker and visible in Paths. They do not magically become extra scoring axes or resource constraints. Ranking still uses the actual original compiler and live joy inputs. Native Matrix has all10 groups; What-if offers their real members; original Calendar, Board, Plan and dependency graph share the same live group items.

Initial bunk/tram/pottery/early-music choices and market-supper preference are explicitly synthetic example state. Their Best is computed, not assigned to match selection. Actual tests confirm independent Best differs from seed selection where expected. No fake users, proposal history, timestamps, owners or path revisions are seeded. Fresh boot audit/log counts are zero.

## Persistence and source boundary
Seed is invoked only by mkAtlas on newly constructed demo/blank replica worlds, following the original lifecycle. It does not patch an existing atlas, migrate a loaded file, clear localStorage or overwrite saved data. Sentinel-storage preservation is tested. Original import/storage/sync behavior is otherwise unchanged.

Only existing script19 changed: fresh-example construction and a narrow performance fix. Hidden Paths/Atlas/Console/Sync path inspectors are no longer rebuilt on every tab change. Visible inspectors cache by world revision, last proposal and filters; real proposals/rejections invalidate them and original direct filter/tree controls still work. No ranking, compiler, JGroup dispatch, proposal checker, merge, renderer, theme, geometry, motion or experimental-view module changed. Contract tests remove these declared patches and restore the ENTIRE v15 controller byte-exact; all other embedded scripts are byte-exact.

## Exact payload verification
- 354 rich-example checks: actual model/compiler for every new group/member, complete rankings, gates, feasible choices, seed-versus-Best, no fake audit, deep checked proposals/path revisions, six-edge chains/branches/joins, no dangling refs, real joy-driven reorderings, isolated preview with downstream gate change, all ten native matrices, five native branch hit/selection paths, visible nested tree/cache invalidation, real native alternative proposal and storage preservation.
- 145 prior experimental checks, 147 original motion checks, 76 slab checks /13,200 phase samples, 14 original native regression groups.
- 20 original full-app checks each for default reduced motion, allowed motion and matchMedia absent. Actual14 tabs, calendar full-text/equal-cell/nav, Board textfield/forms, real circuit action and two-writer binary convergence.
- 31 source/payload contract checks. Existing v15 light/alpha/motion code is exact; inherited numerical text contrast minimum5.964:1 unchanged. No claim of new GPU worst-pixel/clip/IME validation.

All final reports listed in DELIVERY_FILES.json carry the exact candidate SHA. Before-lazy benchmark evidence intentionally carries its own separate preserved SHA and is not production code.

## Actual CPU timings, not GPU proof
The first rich build rebuilt hidden inspectors: boot~918ms; most tab switches~198-369ms; circuit action~508ms. After the narrow cache, final default boot~443ms. Full timing samples are in PERFORMANCE.json, with both exact artifacts/reports retained.

[
  {
    "action": "rich mobility alternative + joy isolated preview",
    "ms": 137.28650000000016
  },
  {
    "action": "native rich alternative selection through original proposal + view refresh",
    "ms": 165.9900000000007
  },
  {
    "action": "native graph selection stay",
    "ms": 66.7299579999999
  },
  {
    "action": "native graph selection learning",
    "ms": 46.1616669999994
  },
  {
    "action": "native graph selection coast",
    "ms": 45.18695799999932
  },
  {
    "action": "native graph selection return_route",
    "ms": 46.347375000000284
  },
  {
    "action": "native graph selection keepsakes",
    "ms": 48.3316249999998
  },
  {
    "action": "real deep path proposal + original native view refresh",
    "ms": 251.50304099999994
  }
]

Other experimental stress run:250 additional real items through original controller/all-view refresh/native graph~368ms;350-node hierarchy computation~22ms. Preview samples vary~137-240ms. These are Node24 + actual embedded app/native wasm + GPU command recorder, not browser frame/pixel timings. Full alternative/deep-path refreshes exceed the100ms Apply target; no performance gate or GPU pass is claimed. No idle animation or altered algorithm was added to disguise latency.

## Minimal desktop review
Open candidate locally in a WebGPU-capable browser; no server/network. Verify all10 Matrix groups and50 names; switch needs-dependent mobility from public tram to walking, inspect coast eligibility, and try What-if without Apply. Graph: pan/zoom along the six-edge chain and select side branches. Paths: expand itinerary/preparation/documents/tickets/outbound; edit a typed leaf through Console and inspect its genuine Timeline record. Check richer Calendar full text, Board resources/alts/forms, Plan joy rows, original motion/reduced/hidden behavior, light alpha, long labels, native hit alignment and IME. GPU visuals/browser p95 remain unverified. Parent/user chooses promotion; main is untouched.
