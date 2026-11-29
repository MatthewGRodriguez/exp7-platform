# The Exp7 circuit language

**Status:** built in 1.8.97 (2026-11-21); Verse's surface syntax (phase V1 of matching real Verse) in 1.8.125
(2026-11-29). Language version 2, `Exp7Lang` in the lean, `circuit_version() = 2`.

Exp7's own text language for rules over an app's atlas. It is Verse-like: failure is part of the language, as Verse's
`<decides>` is, so strict fail and carry on (Rule 1 of `design-system.md`, Matthew's rule of 2026-11-16) is how every
circuit works, not something each app writes by hand. In Matthew's words: "if there is a fail point that fail point will
fail, the rest will carry on as if that fail point never existed."

It starts from the v0 design in `lore/jeditor/docs/design/45-exp7-circuit-language.md` (ADR 0110) and keeps its `score` and
`on` rules, rebuilt from scratch ("rebuild it entirely", Matthew, 2026-11-16). The Exp7 demo's Circuit tab still runs the v0
parser inside the demo package (`atlas/circuit_lang.js`, global `Exp7Circuit`); moving it, Budget's rules and the node-graph
blueprints onto this language are later steps, decided with Matthew.

## Matching real Verse, and stricter than it

Exp7's language is being matched to real Verse in phases (the gap list and plan are in the project files,
`exp7-verse/verse-gap-plan.md`, from Epic's Book of Verse, which is CC0; no Epic code or tests are copied into Exp7).
Phase V1, Verse's surface syntax, is this version. V2 (Verse-shaped declarations and effects), V3 (state like Verse), V4
(static types) and V5 (the rest of control flow) come later, each on Matthew's go.

Matthew, 2026-11-29: "we will have even more strict fail first and carry on philosophy than the official verse". So Exp7
follows Verse's spelling and meaning, and wherever Verse is looser about failing, Exp7 keeps the stricter way:

| Where | Official Verse | Exp7 |
|---|---|---|
| a fault at run time (a wrong type, a bound) | ends the whole program (only a spawned task alone) | fails only the rule or score it is in; the other rules carry on |
| dividing a float by zero | gives infinity or NaN, which flows on through sums | fails (`DIV_ZERO`); saved data is JSON, which holds neither |
| `Floor[]`, `Ceil[]`, `Round[]`, `Int[]` | fail only on infinity or NaN | fail too when the answer is past 2^53, where a number can't hold every whole number exactly |
| comparisons | chain (`A < B < C`) | one at a time, joined with `and` |
| `{}` empty in text | ignored | refused at load |
| `<# ... #>` inside text | silently taken out of the text as a comment | refused at load; write `\<#` to keep it as text |
| text over several lines with `{` `}` | allowed | text stays on one line |
| `not A = B` | a type error | refused at load (`NOT_OPERAND`) |
| loops and ranges | unbounded | every `for`, `first` and range counts steps (200,000 at most); a range longer than that is refused before it starts |
| default values for parameters | allowed | none, and a missing value stays missing |
| `X? or Default` to fill in what is missing | a common idiom | `or` is there, as Verse has it, but Exp7 apps don't use it to fill in missing data |
| the old spellings (`==`, `!=`, `[a, b]`, `len`, lowercase built-ins) | n/a | gone, with no second spelling and no hint (Matthew, 2026-11-29: "the will fail no hint (strict fail and carry on)"): a declaration that uses one fails to load like any other mistake, and the error doesn't name the new spelling |

The atlas evaluator's five kept fallbacks (Matthew's choice, 2026-11-21) are a separate thing and stay as they are.

## Where it runs

The language is Rust compiled to WebAssembly: parser, checker and evaluator, with no imports. Exp7 requires WebAssembly
and WebGPU, so there is no JavaScript copy of it and nothing stands in when it can't run.

- Source and tests: `exp7-jrender/rust/lang` (`cargo test`), built by `exp7-jrender/rust/tools/build_lang.sh` to
  `rust/web/circuit.wasm` (cargo at opt-level z, then `wasm-opt -Oz`), about 163 KB.
- In the lean: `<script type="text/plain" id="circuit-wasm" data-enc="b91">`, written by
  `exp7-jrender/tools/embed_lang.py`, and the host `<script data-exp7-shared="circuit-lang">`, which defines `Exp7Lang`.
- Tests of the module the lean carries and of the host: `exp7-jrender/tests/layer-lang.mjs` (`node tests/run.mjs lang`).

## A circuit

A circuit is a text file of declarations. Each starts at column 1 with `score`, `fn` or `on`; indented lines and a line
starting with `}` continue the one above. `#` starts a line comment; `<# ... #>` is a block comment, which can sit inside a
line or span lines, and nests. Names are PascalCase, as in Verse (`Bill`, `Left`); atlas keys stay as the atlas has them.

```
# Budget-like example (made-up data)
fn Over(X, Limit) <decides> = X > Limit
score Left(Joy) = @joys[Joy].value - @joys[Joy].spent
score Summary(Joy) = "{Joy}: {@joys[Joy].value} left"

on Paid(Bill, Amount) when Amount > 0 {
  delta @joys.cash.value -= Amount
  add @items[Bill].notes "paid"
}
on Pick(Alt, Opt) {
  @alts[Alt].opts[Opt]
  not @alts[Alt].opts[Opt].unavail?   <# not binds tight: this is not (the read ?) #>
  ref @alts[Alt].pick = Opt
}
on Tick when @clock.on?, not @clock.paused? {
  J := @clock.joy
  delta @joys[J].value += 1
}
```

- `score Name = Expr` or `score Name(Params) = Expr`: a value read from the atlas. A score can fail.
- `fn Name(Params) = Expr`: a pure function, which cannot fail. `fn Name(Params) <decides> = Expr`: one that can.
- `on Event(Params) when Cond, Cond { ... }`: a rule. When an event fires, every rule for it runs against the same atlas.
- Ops, inside a rule: `set @path = E`, `ref @path = Id`, `delta @path += E` (or `-=`), `add @path E`, `remove @path E`.
- `X := E` names a value; `if (Conds) { ... } else if (Conds) { ... } else { ... }`.
- `for (X : List, Filters) { ... }` gives a list of what its body gives for each item whose filters work;
  `for (I -> X : List)` also names each item's index (from 0); `for (I := From..To)` goes through whole numbers, both ends
  included (none when `To` is below `From`).
- `first(X : List, Filters) { Body }` (also with `I -> X` or `I := From..To`): the body's value for the first item whose
  filters work. It fails when none does (`NONE`), so it belongs in a failure context.
- `array{A, B, C}` is a list (it may span lines); lists join with `+`. `L[I]` reads an item; the last is `L[L.Length - 1]`.
- `.Length`: how many items a list or record holds, or characters a text holds. A field named `Length` is read with
  `R["Length"]`.
- Text: `"Score: {X}"` puts a number's or a text's value in (as Verse's `ToString`); `\{` and `\}` are braces. Escapes:
  `\"` `\\` `\n` `\t` `\r` `\'` `\{` `\}` `\<` `\>` `\&` `\#` `\~`.
- `@a.b`, `@items[Bill]`: the atlas. `.field` and `[index]` read a record or list.
- Comparisons: `=` equal, `<>` not equal, `<` `<=` `>` `>=`. A comparison that holds gives its left side.
- Precedence, tightest first, as in Verse: `.` `[ ]` `?`; prefix `-` and `not`; `*` `/`; `+` `-`; comparisons; `and`; `or`.
  So `not A = B` would be `(not A) = B`, which is refused at load; write `not (A = B)`.
- Built-ins that cannot fail, called with `( )`: `Min(A, B)`, `Max(A, B)`, `Abs(X)`, `ToString(X)` (Verse's), and Exp7's
  library `Clamp01(X)`, `Sum(L)`, `Keys(R)`. Built-ins that can fail, called with `[ ]`: `Floor[X]`, `Ceil[X]`,
  `Round[X]` (ties to even: `Round[2.5] = 2`), `Int[X]` (toward zero: `Int[-1.5] = -1`), which are Verse's, and Exp7's
  `AsNumber[X]`, `AsString[X]`, `AsArray[X]`, which succeed with `X` when it is that kind of value.

## Failure

**Failable steps.** These fail instead of giving a value:

| Step | Fails with |
|---|---|
| reading an atlas path, a field or an index that isn't there (a JSON `null` counts as not there) | `MISSING` |
| a comparison that is false (`A < B` gives `A` when it holds; one comparison at a time, joined with `and`) | `FALSE` |
| `X?` when `X` is false | `FALSE` |
| `not E` when `E` works | `NOT` |
| dividing by zero | `DIV_ZERO` |
| `first(...)` when no item passes | `NONE` |
| `Floor[X]`, `Ceil[X]`, `Round[X]`, `Int[X]` when the answer is past 2^53 | `NUMBER` |
| `AsNumber[X]`, `AsString[X]`, `AsArray[X]` when `X` isn't one | `NOT_NUMBER`, `NOT_TEXT`, `NOT_LIST` |
| text with `{X}` in it, when `X` fails | whatever failed in `X` (nothing is put in its place) |
| calling a `<decides>` function or a score | whatever failed inside it |

A failable call is written with brackets, `Over[X, 10]`, and a call that cannot fail with parentheses, `Min(A, B)`, as in
Verse; the checker refuses the wrong one (`CALL_BRACKETS`).

**Failure contexts.** A failable step may only be used inside one: a rule's `when` and body, a score's body, a `<decides>`
function's body, an `if (...)` condition, a `for (...)` or `first(...)` filter, the operand of `not` and the left side of
`or`. This is checked when the circuit loads, not when it runs. A failure ends the innermost context around it and goes no
further:

- `if (C) { ... } else { ... }`: when `C` fails, the next arm runs.
- `A or B`: `A`, or when `A` fails, `B`.
- `for (X : L, Filter)`: an item whose filter fails is left out of the list.
- `first(X : L, Filter) { ... }`: an item whose filter fails is passed over; when none is left, `first` fails.
- `when`: a rule whose `when` fails is skipped. That is a decision, not a failure, and nothing is recorded.
- a rule's body: the rule proposes nothing, and the other rules carry on.

**Rollback.** What a context wrote is dropped when it fails, as in Verse. Inside a rule, reads see the rule's own earlier
writes; a rule's ops are proposed only when its whole body works. A rule that fails after `set @a = 5` leaves `@a` as it was.

**Faults.** A wrong type (adding text to a number, `delta` on a list, a logic value put into text, a range between numbers
that aren't whole) and passing a bound are faults, not decisions. Until the language has static types (phase V4), a fault
fails the whole rule or score it is in, past any `or` or `if`, and the failure says "fault". It still fails alone: the
other rules carry on (Verse would end the program here; Exp7 is stricter about carrying on).

**Missing stays missing.** Nothing fills in a value that isn't there; there is no default. A rule that needs it fails.

## Loading: each declaration fails alone

When a circuit loads, each declaration is parsed and checked on its own. One that doesn't parse or fails a check is left
out, with its line, column and code, and the rest of the circuit loads:

| Code | Why |
|---|---|
| `PARSE` | it doesn't parse, including an old spelling (`==`, `!=`, `[a, b]`, `first[l]`) and a `<#` with no closing `#>` (which leaves out only the declaration it is in) |
| `NAME_TAKEN` | a name declared twice (the first is kept), a built-in's name, a parameter named twice |
| `FAILABLE_OUTSIDE` | a failable step outside a failure context, such as `fn F(X) = @a.b` or `fn G(L) = first(X : L) { X }` |
| `OP_OUTSIDE`, `OP_IN_WHEN`, `OP_IN_FILTER` | an op outside a rule's body, or in its `when` or a `for` or `first` filter |
| `UNKNOWN_NAME`, `UNKNOWN_FUNCTION`, `NOT_A_FUNCTION`, `ARITY` | a name with no value, a call to nothing (an old built-in name is just unknown), a wrong count of arguments |
| `NOT_OPERAND` | `not` used as a value in a comparison or arithmetic (`not A = B`); write `not (A = B)` |
| `CALL_BRACKETS` | a failable call written with `( )`, or a pure one with `[ ]` |
| `CALLS_LEFT_OUT` | it calls a declaration that was left out, so it is left out too, found at load |

## Bounds

Bound driven, as the design system is: every evaluation has known limits, and passing one is a `LIMIT` fault for that rule
or score alone.

| Bound | Value |
|---|---|
| steps in one rule or score (every pass of a `for` or `first` counts) | 200,000 |
| numbers in one range | 200,000 |
| text inside `{...}` inside text | 16 deep |
| whole numbers from `Floor` `Ceil` `Round` `Int` and a range's ends | up to 2^53 - 1 either way |
| calls nested | 64 |
| nesting in the text (brackets, blocks) | 64 |
| JSON depth of the atlas and arguments | 256 |
| circuit text | 1 MiB |
| one request (circuit, atlas and arguments) | 64 MiB |
| WebAssembly stack | 8 MiB |

A 20,000-item atlas: a score over all of it takes about 80 ms in Node, a rule on one item about 40 ms, each including
passing the atlas in as JSON.

## Exp7Lang

```js
await Exp7Lang.ready;                    // true, or false when the module did not start (recorded, CIRCUIT_FAILED)
const c = Exp7Lang.load('budget', src);  // a circuit; each bad declaration recorded as CIRCUIT_INVALID and left out
const n = Exp7Lang.fire(c, 'Paid', { Bill: 'i7', Amount: 12 }, atlas, Exp7Lang.apply(atlas)); // { done, skipped, failed }
const v = Exp7Lang.score(c, 'Left', { Joy: 'fun' }, atlas);  // the value, or Exp7Fail.FAIL
Exp7Lang.check(src);                     // { decls, invalid }, recording nothing
```

- Each rule runs in its own `Exp7Fail` context, named `circuit:NAME:EVENT:LINE`, so a test can force one to fail. A rule
  that works stages its ops; `apply(op)` runs for each only when the rule's context and every context around it succeed.
  Called inside a larger context that then fails, the ops are dropped with it.
- An op is `{ op, path, value }` with `path` as `a/b/c`; `delta` carries the signed amount. `Exp7Lang.apply(atlas)`
  applies ops to a plain JSON atlas. An op that no longer fits when it is applied (an earlier rule's op replaced its place)
  is recorded and left out alone.
- `check`, `load`, `fire` and `score` are failable steps: they return `Exp7Fail.FAIL` when the language can't answer (the
  module did not start, a request over 64 MiB), recorded in the context around the call.
- Failure codes added to `Exp7Fail`: `CIRCUIT_INVALID` (a declaration left out at load) and `CIRCUIT_FAILED` (a rule or
  score that failed, an op left out, the module not running).
- Nothing in the host throws. The one `try` is the WebAssembly boundary: a trap there, which the language's bounds are meant
  to make impossible, fails that one call, and a fresh instance serves the calls after it. A page with no `circuit-wasm`
  still loads; only `Exp7Lang` fails.

The circuit's text goes into WebAssembly with every request, so the host keeps no parsed state between calls.

## Checked

Version 1 (1.8.97): checked in Chrome 157 on Matthew's Mac (2026-11-21, the lean by its sha at ab65d36, which matches release.json, made-up
data only): the platform booted with no failure recorded and no page error, and `Exp7Lang` started (version 1, WebGPU
present). The doc's `paid`, `pick` and `tick` rules did what they say; a bill not in the atlas and an unavailable option
each failed their rule alone with nothing applied; a declaration that didn't parse and the one calling it were left out and
the rest of the circuit worked; a rule fired inside a context that then failed applied nothing. A score over a
20,000-item atlas took 42 ms and a rule on one item 14 ms. The test page's storage was cleared after.

Version 2 (1.8.125, Verse's surface syntax): checked in Chrome on Matthew's Mac (2026-11-29, the lean by its sha at
9148acd, which matches release.json, made-up data only). The platform booted with no failure recorded and no page error,
`Exp7Lang` started at version 2 with WebGPU present, and Budget drew its calendar. A circuit in the new syntax did what it
says: text with `{X}` in it, `array{}` with `<>` and an indexed `for`, `Round` taking a tie to the even number, `first`
picking a match and failing with NONE when none passed, `.Length` on text, and division by zero failing its rule. The `Paid`
and `Pick` rules applied when they could and applied nothing when the bill was missing or the option unavailable. `==`, `[`
lists and an old lowercase name were each left out, as was `not` as an operand of `<`, and the rest of the circuit worked.
The test page's storage was cleared after. Checked again the same day after old spellings lost their hints (the lean at
696f07d, matching release.json): `==`, `!=`, `[1, 2]`, `len`, `min` and `first[...]` each failed to load with an error that
names no new spelling, the rest of the circuit did what it says, nothing else was recorded and the page had no error.
