# The Exp7 circuit language

**Status:** built in 1.8.97 (2026-11-21); Verse's surface syntax (phase V1 of matching real Verse) in 1.8.125
(2026-11-29); Verse's declarations, effects and `Event.Subscribe` (phase V2) in 1.8.126 (2026-11-29); Verse's state
(phase V3: the Atlas as a named value, `set`, `var`, options, maps and tuples) in 1.8.127 (2026-11-29). Language version 4,
`Exp7Lang` in the lean, `circuit_version() = 4`.

Exp7's own text language for rules over an app's atlas. It is Verse-like: failure is part of the language, as Verse's
`<decides>` is, so strict fail and carry on (Rule 1 of `design-system.md`, Matthew's rule of 2026-11-16) is how every
circuit works, not something each app writes by hand. In Matthew's words: "if there is a fail point that fail point will
fail, the rest will carry on as if that fail point never existed."

It started from the v0 design in `lore/jeditor/docs/design/45-exp7-circuit-language.md` (ADR 0110), rebuilt from scratch
("rebuild it entirely", Matthew, 2026-11-16). Its `score` and `on` declarations became Verse-shaped functions and
subscriptions in phase V2. The Exp7 demo's Circuit tab still runs the v0
parser inside the demo package (`atlas/circuit_lang.js`, global `Exp7Circuit`); moving it, Budget's rules and the node-graph
blueprints onto this language are later steps, decided with Matthew.

## Matching real Verse, and stricter than it

Exp7's language is being matched to real Verse in phases (the gap list and plan are in the project files,
`exp7-verse/verse-gap-plan.md`, from Epic's Book of Verse, which is CC0; no Epic code or tests are copied into Exp7).
Phase V1 gave it Verse's surface syntax; phase V2 gave it Verse's declarations (functions with effect specifiers, named
parameters, and handlers subscribed to events in place of rules); phase V3, this version, gives it Verse's state: the atlas
is the named value `Atlas`, read like any record and changed with `set`, `var` names a value that `set` changes and a
failed context puts back, and there are options, maps and tuples. V4 (static types) and V5 (the rest of control flow) come
later, each on Matthew's go.

Matthew, 2026-11-29: "we will have even more strict fail first and carry on philosophy than the official verse". So Exp7
follows Verse's spelling and meaning, and wherever Verse is looser about failing, Exp7 keeps the stricter way:

| Where | Official Verse | Exp7 |
|---|---|---|
| a fault at run time (a wrong type, a bound) | ends the whole program (only a spawned task alone) | fails only the handler or score it is in; the other handlers carry on |
| dividing a float by zero | gives infinity or NaN, which flows on through sums | fails (`DIV_ZERO`); saved data is JSON, which holds neither |
| `Floor[]`, `Ceil[]`, `Round[]`, `Int[]` | fail only on infinity or NaN | fail too when the answer is past 2^53, where a number can't hold every whole number exactly |
| comparisons | chain (`A < B < C`) | one at a time, joined with `and` |
| `{}` empty in text | ignored | refused at load |
| `<# ... #>` inside text | silently taken out of the text as a comment | refused at load; write `\<#` to keep it as text |
| text over several lines with `{` `}` | allowed | text stays on one line |
| `not A = B` | a type error | refused at load (`NOT_OPERAND`) |
| loops and ranges | unbounded | every `for`, `first` and range counts steps (200,000 at most); a range longer than that is refused before it starts |
| default values for parameters | allowed (`?By:int = 1`) | none: every named parameter is given at every call, once (`ARITY` otherwise), and `?By = 1` doesn't parse; a missing value stays missing |
| a function with no effect specifier | `<transacts>`, the default | no default: every function says `<computes>`, `<reads>` or `<transacts>`, and one with none is left out (`EFFECT`) |
| `<writes>`, `<allocates>`, `<suspends>`, `<converges>`, `<predicts>` | allowed | refused at load (`EFFECT`); a `var` lives only for one call and changing it needs no effect, the Atlas is changed only by `<transacts>`, and there is no async and no client prediction |
| `set L += array{X}` on a list | adds `X` even when it is there already | in the Atlas, fails (`IN_LIST`) when `X` is already in the list, and nothing is added |
| `set L -= array{X}` on a list | n/a (Exp7's own) | takes `X` out of an Atlas list, and fails (`MISSING`) when it isn't there |
| options and tuples | values like any other | never go into the Atlas or out as a score (a `TYPE` fault); they live inside one call |
| map keys | any comparable type | text only, each key given once (`KEY_TWICE` otherwise) |
| a failure inside an event handler | depends on the handler | a `<transacts><decides>` handler that fails proposes nothing (rollback), and the other handlers subscribed to the event carry on |
| `when` on a rule, and a rule "skipped" | n/a (Exp7's own) | gone with the rules: a handler tests with `if`, and runs or fails |
| `X? or Default` to fill in what is missing | a common idiom | `or` is there, as Verse has it, but Exp7 apps don't use it to fill in missing data |
| the old spellings (`==`, `!=`, `[a, b]`, `len`, lowercase built-ins, since V2 `score`, `fn`, `on` and `when`, and since V3 `@` atlas reads and the `delta`, `add`, `remove` and `ref` ops) | n/a | gone, with no second spelling and no hint (Matthew, 2026-11-29: "the will fail no hint (strict fail and carry on)"): a declaration that uses one fails to load like any other mistake, and the error doesn't name the new spelling |

The atlas evaluator's five kept fallbacks (Matthew's choice, 2026-11-21) are a separate thing and stay as they are.

## Where it runs

The language is Rust compiled to WebAssembly: parser, checker and evaluator, with no imports. Exp7 requires WebAssembly
and WebGPU, so there is no JavaScript copy of it and nothing stands in when it can't run.

- Source and tests: `exp7-jrender/rust/lang` (`cargo test`), built by `exp7-jrender/rust/tools/build_lang.sh` to
  `rust/web/circuit.wasm` (cargo at opt-level z, then `wasm-opt -Oz`), about 184 KB.
- In the lean: `<script type="text/plain" id="circuit-wasm" data-enc="b91">`, written by
  `exp7-jrender/tools/embed_lang.py`, and the host `<script data-exp7-shared="circuit-lang">`, which defines `Exp7Lang`.
- Tests of the module the lean carries and of the host: `exp7-jrender/tests/layer-lang.mjs` (`node tests/run.mjs lang`).

## A circuit

A circuit is a text file of declarations. Each starts at column 1; indented lines and a line starting with `}` continue the
one above. `#` starts a line comment; `<# ... #>` is a block comment, which can sit inside a line or span lines, and nests.
Names are PascalCase, as in Verse (`Bill`, `Left`); atlas keys stay as the atlas has them (`Atlas.joys.cash`).

```
# Budget-like example (made-up data)
Over(X, Limit)<computes><decides> = X > Limit
Left(Joy)<reads><decides> = Atlas.joys[Joy].value - Atlas.joys[Joy].spent
Summary(Joy)<reads><decides> = "{Joy}: {Atlas.joys[Joy].value} left"
Scale(X, ?By)<computes> = X * By
Total(L)<computes> = {
  var T := 0
  for (X : L) { set T += X }
  T
}
Spent()<reads><decides> = for (Name -> Joy : Atlas.joys, Joy.spent > 0) { Name }

PayBill(Bill, Amount)<transacts><decides> = {
  if (Amount > 0) {
    set Atlas.joys.cash.value -= Amount
    set Atlas.items[Bill].notes += array{"paid"}
  }
}
Paid.Subscribe(PayBill)

PickOption(Alt, Opt)<transacts><decides> = {
  Atlas.alts[Alt].opts[Opt]
  not Atlas.alts[Alt].opts[Opt].unavail?   <# not binds tight: this is not (the read ?) #>
  set Atlas.alts[Alt].pick = Opt
}
Pick.Subscribe(PickOption)

CountTick()<transacts><decides> = {
  if (Atlas.clock.on?, not Atlas.clock.paused?) {
    J := Atlas.clock.joy
    set Atlas.joys[J].value += 1
  }
}
Tick.Subscribe(CountTick)
```

- `Name(Params)<effects> = Expr`: a function. The body is one expression, often a `{ ... }` block. A function with no
  parameters is written `Name()`.
- Effects, in any order, each once:
  - exactly one of `<computes>` (it doesn't touch the Atlas), `<reads>` (it reads the Atlas) and `<transacts>` (it reads
    it and changes it with `set`). There is no default: a function with none of the three is left out.
  - `<decides>` when it can fail. Its body is a failure context, and it is called with brackets: `Over[X, 10]`.
  - A function may call only functions whose effect is the same as its own or smaller: computes, then reads, then transacts.
- Named parameters: `?By` among the parameters, after the positional ones, and `Scale(4, ?By := 2)` at the call, after the
  positional arguments. Every named parameter is given at every call, once; none has a default value.
- `Event.Subscribe(Handler)`: when the platform fires `Event`, `Handler` runs. The handler is a `<transacts>` function of
  the circuit; its parameters, named ones too, come by name from the event's arguments. Every handler subscribed to an
  event runs against the same atlas, in file order. A handler is subscribed to an event once.
- A score is any `<computes>` or `<reads>` function the platform asks for by name (`Exp7Lang.score`); its parameters come
  by name from the arguments too.
- `Atlas.a.b`, `Atlas.items[Bill]`: the atlas, a named value read like any record. Reading it needs `<reads>` or
  `<transacts>`, and a read can fail (`MISSING`).
- `set Atlas.path Op E`, inside a `<transacts>` function and a failure context, proposes ops to the platform:

  | `set` | at a number | at a list | at a text |
  |---|---|---|---|
  | `= E` | `set` | `set` | `set` |
  | `+= E`, `-= E` | `delta` by `E` or `-E` | `+= array{...}`: an `add` per item, failing (`IN_LIST`) when one is there; `-= array{...}`: a `remove` per item, failing (`MISSING`) when one isn't | `+=` joins the texts (`set`) |
  | `*= E`, `/= E` | `set` with the result (`/=` by zero fails `DIV_ZERO`) | a fault | a fault |

  The place must be in the Atlas (`MISSING` otherwise), and an option, a tuple or nothing can't be put there (a fault).
- `X := E` names a value; `var X := E` names one that `set X = E` (and `+=`, `-=`, `*=`, `/=`) changes. Only a var can be
  set (`NOT_VAR`). Setting a var needs no effect; setting a part of one (`set M[K] = V`, `set R.f += 1`) can fail
  (`MISSING`), so it sits in a failure context, as does `/=` by anything but a number written out.
- `if (Conds) { ... } else if (Conds) { ... } else { ... }`.
- `for (X : List, Filters) { ... }` gives a list of what its body gives for each item whose filters work;
  `for (I -> X : List)` also names each item's index (from 0); `for (I := From..To)` goes through whole numbers, both ends
  included (none when `To` is below `From`).
- `first(X : List, Filters) { Body }` (also with `I -> X` or `I := From..To`): the body's value for the first item whose
  filters work. It fails when none does (`NONE`), so it belongs in a failure context.
- `array{A, B, C}` is a list (it may span lines); lists join with `+`. `L[I]` reads an item; the last is `L[L.Length - 1]`.
- `map{"a" => 1, K => V}` is a map: a record whose keys are text, each given once (`KEY_TWICE`). `M[K]` reads it, and
  `for (K -> V : M)` (or `for (V : M)`) goes over it in order.
- `option{ Body }` is an option: the body's value, or the empty option (`false`) when the body fails. It is a failure
  context. `O?` gives what the option holds and fails (`FALSE`) when it is empty.
- `(A, B)` is a tuple; `T(0)` reads its first item (the index is a whole number written out).
- `.Length`: how many items a list or record holds, or characters a text holds. A field named `Length` is read with
  `R["Length"]`.
- Text: `"Score: {X}"` puts a number's or a text's value in (as Verse's `ToString`); `\{` and `\}` are braces. Escapes:
  `\"` `\\` `\n` `\t` `\r` `\'` `\{` `\}` `\<` `\>` `\&` `\#` `\~`.
- `.field` and `[index]` read a record or a list.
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
| `X?` when `X` is false or the empty option | `FALSE` |
| `not E` when `E` works | `NOT` |
| dividing by zero | `DIV_ZERO` |
| `first(...)` when no item passes | `NONE` |
| `Floor[X]`, `Ceil[X]`, `Round[X]`, `Int[X]` when the answer is past 2^53 | `NUMBER` |
| `AsNumber[X]`, `AsString[X]`, `AsArray[X]` when `X` isn't one | `NOT_NUMBER`, `NOT_TEXT`, `NOT_LIST` |
| text with `{X}` in it, when `X` fails | whatever failed in `X` (nothing is put in its place) |
| calling a `<decides>` function | whatever failed inside it |
| a `set` whose place isn't in the Atlas, or a part of a var that isn't there | `MISSING` |
| `set ... += array{X}` on an Atlas list that already holds `X`; `-=` when it doesn't | `IN_LIST`, `MISSING` |

A failable call is written with brackets, `Over[X, 10]`, and a call that cannot fail with parentheses, `Min(A, B)`, as in
Verse; the checker refuses the wrong one (`CALL_BRACKETS`).

**Failure contexts.** A failable step may only be used inside one: a `<decides>` function's body, an `if (...)`
condition, a `for (...)` or `first(...)` filter, `option{ ... }`, the operand of `not` and the left side of `or`, as in
Verse. A function without `<decides>` is not a context: it can't fail on data, so its callers rely on its value, and a `set`
on the Atlas in it sits inside an `if`. This is checked when the circuit loads, not when it runs. A failure ends the innermost context around it and goes no
further:

- `if (C) { ... } else { ... }`: when `C` fails, the next arm runs.
- `A or B`: `A`, or when `A` fails, `B`.
- `for (X : L, Filter)`: an item whose filter fails is left out of the list.
- `option{ ... }`: when the body fails, the option is empty.
- `first(X : L, Filter) { ... }`: an item whose filter fails is passed over; when none is left, `first` fails.
- a `<decides>` handler's body: the handler proposes nothing, and the other handlers subscribed to the event carry on. A
  handler that only means to act sometimes says so with `if`: when the condition fails, the handler works and proposes
  nothing, and nothing is recorded.

**Rollback.** What a context changed is put back when it fails, as in Verse: its `set`s on the Atlas and on vars alike.
Inside a handler, reads see its own earlier changes; a handler's ops are proposed only when its whole body works. A handler
that fails after `set Atlas.a = 5` leaves `Atlas.a` as it was, and `if (set T += 1, T > 9) {...}` leaves `T` as it was
when `T > 9` fails. `not E` always puts back what `E` changed.

**Faults.** A wrong type (adding text to a number, `set += 1` on a list, a logic value put into text, a range between
numbers that aren't whole, an option or a tuple put into the Atlas or given as a score, a map key that isn't text or is
given twice, a tuple item past its end) and passing a bound are faults, not decisions. Until the language has static types (phase V4), a fault
fails the whole handler or score it is in, past any `or` or `if`, and the failure says "fault". It still fails alone: the
other handlers carry on (Verse would end the program here; Exp7 is stricter about carrying on).

**Missing stays missing.** Nothing fills in a value that isn't there; there is no default. A handler or score that needs
it fails, and so does one whose argument (a named one too) isn't given.

## Loading: each declaration fails alone

When a circuit loads, each declaration is parsed and checked on its own. One that doesn't parse or fails a check is left
out, with its line, column and code, and the rest of the circuit loads:

| Code | Why |
|---|---|
| `PARSE` | it doesn't parse, including an old spelling (`==`, `!=`, `[a, b]`, `first[l]`, `score`, `fn`, `on`, `when`, `@a`, `delta`, `add`, `remove`, `ref`), a named parameter with a default and a `<#` with no closing `#>` (which leaves out only the declaration it is in) |
| `EFFECT` | effects that aren't one of computes, reads or transacts (none, two, or one Exp7 refuses), a `<computes>` function that reads the Atlas, a `set` on the Atlas in a function that isn't `<transacts>`, a call to a function with a larger effect, a handler that isn't `<transacts>` |
| `NAME_TAKEN` | a name declared twice (the first is kept), a built-in's name, a parameter named twice, a handler subscribed to the same event twice |
| `FAILABLE_OUTSIDE` | a failable step outside a failure context, such as `F(X)<reads> = Atlas.a.b`, `set Atlas.a = 1` outside one, or `G(L)<computes> = first(X : L) { X }` |
| `SET_IN_FILTER` | a `set` in a `for` or `first` filter |
| `NOT_VAR` | a `set` on a name bound with `:=` or a parameter, not with `var` |
| `UNKNOWN_NAME`, `UNKNOWN_FUNCTION`, `NOT_A_FUNCTION`, `ARITY` | a name with no value, a call to (or a subscription of) nothing (an old built-in name is just unknown), a wrong count of arguments, a named argument not given, given twice or not the function's |
| `NOT_OPERAND` | `not` used as a value in a comparison or arithmetic (`not A = B`); write `not (A = B)` |
| `CALL_BRACKETS` | a failable call written with `( )`, or a pure one with `[ ]` |
| `CALLS_LEFT_OUT` | it calls (or subscribes) a function that was left out, so it is left out too, found at load |

A failure's message says what is wrong and nothing more: "Peek is <computes> and reads the Atlas", "T isn't a var", "?By isn't given",
"expected \"(\", found S".

## Bounds

Bound driven, as the design system is: every evaluation has known limits, and passing one is a `LIMIT` fault for that
handler or score alone.

| Bound | Value |
|---|---|
| steps in one handler or score (every pass of a `for` or `first` counts) | 200,000 |
| numbers in one range | 200,000 |
| text inside `{...}` inside text | 16 deep |
| whole numbers from `Floor` `Ceil` `Round` `Int` and a range's ends | up to 2^53 - 1 either way |
| calls nested | 64 |
| nesting in the text (brackets, blocks) | 64 |
| JSON depth of the atlas and arguments | 256 |
| circuit text | 1 MiB |
| one request (circuit, atlas and arguments) | 64 MiB |
| WebAssembly stack | 8 MiB |

A 20,000-item atlas: a score over all of it takes about 60 ms in Node, a handler on one item about 40 ms, each including
passing the atlas in as JSON.

## Exp7Lang

```js
await Exp7Lang.ready;                    // true, or false when the module did not start (recorded, CIRCUIT_FAILED)
const c = Exp7Lang.load('budget', src);  // a circuit; each bad declaration recorded as CIRCUIT_INVALID and left out
const n = Exp7Lang.fire(c, 'Paid', { Bill: 'i7', Amount: 12 }, atlas, Exp7Lang.apply(atlas)); // { done, failed }
const v = Exp7Lang.score(c, 'Left', { Joy: 'fun' }, atlas);  // a <computes> or <reads> function's value, or Exp7Fail.FAIL
Exp7Lang.check(src);                     // { decls, invalid }, recording nothing
```

- Each handler subscribed to the event runs in its own `Exp7Fail` context, named `circuit:NAME:EVENT:LINE` with the
  subscription's line, so a test can force one to fail. A handler that works stages its ops; `apply(op)` runs for each only
  when its context and every context around it succeed.
  Called inside a larger context that then fails, the ops are dropped with it.
- An op is `{ op, path, value }` with `op` one of `set`, `delta`, `add`, `remove` and `path` as `a/b/c`; `delta` carries
  the signed amount, and `add` and `remove` one item each. `Exp7Lang.apply(atlas)`
  applies ops to a plain JSON atlas. An op that no longer fits when it is applied (an earlier handler's op replaced its place)
  is recorded and left out alone.
- `check`, `load`, `fire` and `score` are failable steps: they return `Exp7Fail.FAIL` when the language can't answer (the
  module did not start, a request over 64 MiB), recorded in the context around the call.
- `check` lists each declaration: `{ kind: 'function', name, line, params, named, effects, decides }` or
  `{ kind: 'subscribe', name, line, event, handler }` (`name` is the event).
- Failure codes added to `Exp7Fail`: `CIRCUIT_INVALID` (a declaration left out at load) and `CIRCUIT_FAILED` (a handler or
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

Version 3 (1.8.126, Verse's declarations): checked in Chrome on Matthew's Mac (2026-11-29, the lean by its sha at
3506653, which matches release.json, made-up data only). The platform booted with no failure recorded and no page error,
and `Exp7Lang` started at version 3 with WebGPU present. A circuit in V2 syntax did what it says: a named argument given at
the call (`Scale(4, ?By := 2)` gave 8) and taken by name as a score (15), a missing one failing with `ARG_MISSING`, a
`<reads><decides>` score reading the atlas, a `<transacts>` function refused as a score, and the subscribed `PayBill`
applying its ops, proposing nothing when its `if` decided no, and failing alone with nothing applied when the bill was
missing. The old `score` and `on`, a function with no effect, a `<computes>` one reading the atlas, a named argument not
given and a `<reads>` handler were each left out with a plain message, and the rest of the circuit worked. The test page's
storage was cleared after.

Version 4 (1.8.127, Verse's state): checked in Chrome on Matthew's Mac (2026-11-29, the lean by its sha at 7857cf0, which
matches release.json, made-up data only). The platform booted with no page error, and `Exp7Lang` started at version 4 with
WebGPU present. A circuit in V3 syntax did what it says: a `var` summed with `set +=` in a `for` (6.5), a failed `if`
condition putting its var back (3, and 10 when it held), `option{}` and `?` reading a name and nothing filling in a missing
one, a `for` over a `map{}`, a tuple's item, and text reading `Atlas`. `Left` failed alone on a missing field and an option
given as a score failed as a fault. The subscribed `PayBill` took 12 from cash and added "paid" to the notes; fired again,
it failed with `IN_LIST` because "paid" was already there and nothing it did was applied; `PickOption` set the pick and
failed alone on an option ruled out. An `@` read, the old `delta` op and a `set` on a name that isn't a var were each left
out with a plain message, and the rest of the circuit worked. The test page's storage was cleared after.
