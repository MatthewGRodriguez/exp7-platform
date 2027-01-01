# The Exp7 circuit language

**Status:** built in 1.8.97 (2026-11-21); Verse's surface syntax (phase V1 of matching real Verse) in 1.8.125
(2026-11-29); Verse's declarations, effects and `Event.Subscribe` (phase V2) in 1.8.126 (2026-11-29); Verse's state
(phase V3: the Atlas as a named value, `set`, `var`, options, maps and tuples) in 1.8.127 (2026-11-29); Verse's types
(phase V4: `int` and `float` apart, typed lists, maps and options, structs and enums, the Atlas's shape) in 1.8.128
(2026-11-29); the rest of Verse's control flow (phase V5: indented and one-line blocks, `case`, `loop`, `break`,
`return`, `defer`) in 1.8.129 (2026-11-29); Verse's concurrency (phase V6: `<suspends>`, `Sleep`, `spawn` and `Await`,
`sync`, `race`, `rush`, `branch`) in 1.8.130 (2026-11-29); Verse's modules and access specifiers (phase V7:
`M<public> := module:`, `<public>` and `<internal>`, `M.F`, `using { /circuit/M }`) in 1.8.131 (2026-11-29); one owner
for each part of the atlas and shared write functions that other circuits list (phase A1 of the apps platform), with
`Exp7AtlasApps` for apps kept as data, in 1.8.132 (2026-11-29); apps read from the repos (phase A2) in 1.8.133
(2026-11-29); the composer, the first built-in app (phase A3), in 1.8.134 (2026-11-29); the bridge to drafts on the person's computer
(phase A4) in 1.8.135 (2026-11-30); established views in the atlas repo (phase A5) in 1.8.136 (2026-11-30); the art stages in the composer (phase A6) in 1.8.137 (2026-11-30); each layer's art in the atlas repo in 1.8.138 (2026-11-30); Budget in the app format (phase A7) in 1.8.139 (2026-11-30); Verse's option fields (phase O1: a struct's field may be `?t`, saved as its value or, when empty, as a missing key) in 1.8.140 (2026-11-30); a `set` that doesn't write over a map entry the circuit can't read, `Exp7Lang.propose`, and Budget's first own flow, a cash or owned entry, saved through Budget's circuit (phase B1) in 1.8.141 (2026-11-30); Budget's second own flow, an activity or cost, in 1.8.142 (2026-11-30); a `Sum` of floats that is a float even when the list is empty, and Budget's third own flow, pay with its deductions (phase B3), in 1.8.143 (2026-11-30); Budget's fourth own flow, a debt with its level payment (phase B4), in 1.8.144 (2026-11-30); a `set` that goes into a full option, a struct that holds itself through an option field, and the whole schedule editor saved through Budget's circuit (phase B5) in 1.8.145 (2026-11-30); the day record screen (phase B6) in 1.8.146 (2026-11-30); alternatives and their marks (phase B7) in 1.8.147 (2026-11-30); `-=` on a map in the Atlas, requirements (phase B8), and new items on their board and the plan again, in 1.8.148 (2026-11-30); the plan switch (phase B9) in 1.8.149 (2026-11-30); a new alternative from the panel (phase B10) in 1.8.150 (2026-11-30); an activity or cost added from a day in the views (phase B11) in 1.8.151 (2026-12-01); the views' occurrence form (phase B12) in 1.8.152 (2026-12-01); the views' pay, debt and cash form (phase B13) in 1.8.153 (2026-12-01); the boards' own saves (phase B14) in 1.8.154 (2026-12-01); the boards' remaining saves (phase B15) in 1.8.155 (2026-12-01); the calendar's saves (phase B16) in 1.8.156 (2026-12-01); the composer's stage, with each layer's box, live view and gizmo (composer 4, after Ash's Photoshop-style composer), in 1.8.157 (2026-12-02); the agent working a short brief through the stages itself (composer 5) in 1.8.160 (2026-12-05); layers sharing a depth, removing views, a layer's x and y, and the positioning grid (composer 6) in 1.8.161 (2026-12-05); the stage keeping its frame after a drag, and whole grid cells, in 1.8.163 (2026-12-05); a view saved as an app in 1.8.164 (2026-12-06); groups of layers, saved in the atlas repo and placed as instances or copies (composer 7), in 1.8.165 (2026-12-06); copies and instances of a built-in in 1.8.167 (2026-12-06); an instance's circuit and screens changed through the person's agent (composer 8) in 1.8.168 (2026-12-06); an instance's own art, changed the same way (composer 9), in 1.8.169 (2026-12-06); an app's layout, its sections as layers in free boxes, in 1.8.170 (2026-12-06); a section opened from the layout, its logic in the agent's brief (composer 10), in 1.8.171 (2026-12-06); art layers of your own in an app's layout in 1.8.172 (2026-12-06); a screen's facts from the app's circuit, starting with Budget's day actions screen, in 1.8.178 (2026-12-13); the cash list's facts from Budget's circuit in 1.8.179 (2026-12-13); days of the calendar (language 15) in 1.8.180 (2026-12-13). Language version 15, `Exp7Lang` in the lean,
`circuit_version() = 14`.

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
`exp7-verse/verse-gap-plan.md`, from Epic's Book of Verse).
Phase V1 gave it Verse's surface syntax; phase V2 gave it Verse's declarations (functions with effect specifiers, named
parameters, and handlers subscribed to events in place of rules); phase V3 gave it Verse's state: the atlas is the named
value `Atlas`, read like any record and changed with `set`, `var` names a value that `set` changes and a failed context
puts back, and there are options, maps and tuples; phase V4 gave it Verse's static types: every parameter, result and
`var` has a type, `int` and `float` are kept apart, lists, maps and options are typed, circuits declare structs and enums,
and the Atlas has the shape of the struct named `atlas`, so most mistakes that failed a handler when it ran are refused
when the circuit loads; phase V5 gave it the rest of Verse's control flow: a body can be braces, a `:` and indented
lines, or a `.` and one statement; `if (C) then A else B`, `if:`, `for:` and `case`; `loop` with `break`; `return`; and
`defer`; phase V6 gave it Verse's concurrency (Matthew, 2026-11-29: "do concurrency"): `<suspends>` functions, `Sleep`,
`spawn` and `Await`, `sync`, `race`, `rush` and `branch`, run on a clock of the request's own. Phase V7, this version,
gives it Verse's modules and access specifiers (Matthew, 2026-11-29: "pause here do the modules"), so pieces (functions,
structs, enums) can be shared between circuits, and so between apps working on the same atlas: "the same view using the
same data would be able to be used in multiple apps acting upon that data". See "Modules" below.

Matthew, 2026-11-29: "we will have even more strict fail first and carry on philosophy than the official verse". So Exp7
follows Verse's spelling and meaning, and wherever Verse is looser about failing, Exp7 keeps the stricter way:

| Where | Official Verse | Exp7 |
|---|---|---|
| a fault at run time (an int past 64 bits, a bound) | ends the whole program (only a spawned task alone) | fails only the handler or score it is in; the other handlers carry on |
| dividing a float by zero | gives infinity or NaN, which flows on through sums | fails (`DIV_ZERO`); saved data is JSON, which holds neither; a float that overflows to infinity is an `OVERFLOW` fault |
| dividing two ints | a `rational`, failing only on zero | a `rational`, and the division is always failable (in a failure context), even by a number written out; only `Floor[]` and `Ceil[]` take a rational |
| `Floor[]`, `Ceil[]`, `Round[]`, `Int[]` | fail only on infinity or NaN | fail too when the answer doesn't fit in a 64-bit int |
| an int written to the Atlas or given as a score | n/a | fails as a fault (`NUMBER`) past 2^53 - 1, the largest whole number a JSON reader holds exactly |
| default values for struct fields | allowed (`X:float = 0.0`) | none: every field is given when a struct is made (`FIELDS` otherwise), and `= 0.0` in a struct doesn't parse |
| a value read from the Atlas or a request | n/a | read as its declared type and never converted: one that doesn't fit isn't there (`SHAPE` from the Atlas, `ARG_TYPE` from a request); a map entry that doesn't fit is left out of the map, a list with an item that doesn't fit, or a struct with a field missing or wrong, doesn't fit as a whole |
| `.k` on a map | n/a (Verse has no records) | refused at load (`TYPE`); a map is read `M["k"]`, and `.k` reads a struct's field |
| `char`, classes, interfaces, `any`, `comparable`, parametric types | there | not in Exp7 (yet); their names are refused as type names |
| comparisons | chain (`A < B < C`) | one at a time, joined with `and` |
| `{}` empty in text | ignored | refused at load |
| `<# ... #>` inside text | silently taken out of the text as a comment | refused at load; write `\<#` to keep it as text |
| text over several lines with `{` `}` | allowed | text stays on one line |
| `not A = B` | a type error | refused at load (`NOT_OPERAND`) |
| loops and ranges | unbounded | every `for`, `first`, `loop` and range counts steps (200,000 at most); a range longer than that is refused before it starts, and a `loop` that never breaks is a `LIMIT` fault |
| a `loop` with no `break` or `return` in it | allowed (it runs until the program ends) | refused at load (`NO_EXIT`), as is a loop with nothing in it but `break` |
| the value of a `loop` | `true` | nothing (`void`); a loop that only a `return` ends never gives a value where it stands |
| `break` | ends the innermost loop | ends the innermost loop, and only from that loop's own blocks: never out of a `for` or `first` body inside the loop (`BREAK`) |
| `break` or `return` in a failure context (an `if` condition, a filter, `option`, the left of `or`, the operand of `not`) or in a `defer` | n/a | refused at load (`BREAK`, `RETURN`): leaving a context early would skip its rollback |
| a statement after `break` or `return` in the same block | allowed | refused at load (`UNREACHABLE`) |
| a `defer` whose body can fail | n/a | refused at load (`DEFER`), as is an empty `defer` or one in a condition; a `defer` runs when its block ends or a `break` or `return` leaves it, never when the block fails |
| `_` in a `case` that the other patterns already cover | a warning | refused at load (`CASE`), as is a pattern given twice or `_` before the last arm |
| a tab in a line's indent | allowed | refused (`PARSE`): an indent is spaces only, so a block's lines line up the same in every editor |
| `else`, `then` and `do` starting a line | lined up with the header by convention | must line up with the line its header starts on (`PARSE` otherwise) |
| default values for parameters | allowed (`?By:int = 1`) | none: every named parameter is given at every call, once (`ARITY` otherwise), and `?By = 1` doesn't parse; a missing value stays missing |
| a function with no effect specifier | `<transacts>`, the default | no default: every function says `<computes>`, `<reads>` or `<transacts>`, and one with none is left out (`EFFECT`) |
| `<writes>`, `<allocates>`, `<converges>`, `<predicts>` | allowed | refused at load (`EFFECT`); a `var` lives only for one call and changing it needs no effect, the Atlas is changed only by `<transacts>`, and there is no client prediction |
| time in a `<suspends>` function | real time, across frames, with no end | a clock of the request's own, from 0 seconds; nothing waits for real time, a run ends when every task has ended, and the clock stops at a day (86,400 seconds, a `LIMIT` fault past it) |
| a task that faults (an arm, a branch, a spawned call) | n/a | fails alone: it is listed in the answer's `failed_tasks` and recorded, what it changed in the Atlas is rolled back (and any change that needed it is left out, `UNDONE`), and the other tasks and the handler carry on; whoever needs its value faults with `TASK` (`sync` when an arm faults, `race` and `rush` when every arm has, `Await` on it) |
| how many tasks | no bound | 1,024 a run (a `LIMIT` fault past it); every step of every task counts toward the one bound on steps |
| a step that suspends inside a larger expression (`F() + 1`) | allowed | refused at load (`SUSPENDS`): it suspends only where a whole value stands, so a half-worked expression never waits while other tasks change what it read |
| `set` in an arm or a branch on a name from outside it | allowed | refused at load (`ARM_SET`): an arm sees the names as they are when it starts, as its own copies |
| `break` or `return` out of an arm or a branch | n/a | refused at load (`BREAK`, `RETURN`) |
| when a task started with `spawn` or `branch` first runs | at once, until it suspends | when the task that started it next suspends or ends; tasks then take their turns in a fixed order, so a run is the same every time |
| `Sleep` with seconds below 0 or not a number | n/a | a `TIME` fault |
| `set L += array{X}` on a list | adds `X` even when it is there already | in the Atlas, fails (`IN_LIST`) when `X` is already in the list, and nothing is added |
| `set L -= array{X}` on a list | n/a (Exp7's own) | takes `X` out of an Atlas list, and fails (`MISSING`) when it isn't there |
| `set M -= array{K}` on a map | n/a (Exp7's own) | from language 14, takes the entry `K` out of an Atlas map (a `drop`), and fails (`MISSING`) when it isn't there or (`SHAPE`) when it doesn't read as the map's type |
| `set M[K] = E` on an Atlas map whose entry `K` is there and doesn't fit the map's type | n/a (Exp7's own) | since 1.8.141 (language 11), fails (`SHAPE`) and writes nothing: a set doesn't write over what the circuit can't read. A set of one field inside that entry (`set M[K].F = E`) still writes that field alone. From language 13 the same holds for a `set` or a drop of a whole struct, list or map (or an option holding one) anywhere in the Atlas: what is there must read in full as the place's type, with no key the type doesn't name and no map entry that doesn't fit, so a set never drops saved data the circuit couldn't read |
| `set X?.F = E`, `set X?[K] = E` | n/a: Verse sets a field of an option's value by binding it first | from language 13, a set place goes on into a full option, in the Atlas and on a local `var`; an empty option fails alone (`MISSING`), and a place can't end with `?` (`PARSE`) |
| options, tuples and rationals | values like any other | never go into the Atlas, a request or out as a score (the Atlas's shape and a handler's parameters can't name one, refused at load; a score that gives one is a `TYPE` fault); they live inside one call. Since 1.8.140 (phase O1) one exception: a struct's own field may be an option, saved as its value or, when empty, as a missing key |
| an option field (`F:?t`) | may have a default (`F:?t = false`) and be left out when the struct is made | has no default: it is given when the struct is made, `F := false` for empty. Saved, an empty one is a missing key, never `null`; a key that is there and doesn't fit `t` (`null` included) doesn't fit, so the record doesn't either. A list, a map or an option can't hold an option when saved |
| map keys | any comparable type | `string` only, each key given once (`KEY_TWICE` otherwise) |
| a failure inside an event handler | depends on the handler | a `<transacts><decides>` handler that fails proposes nothing (rollback), and the other handlers subscribed to the event carry on |
| `when` on a rule, and a rule "skipped" | n/a (Exp7's own) | gone with the rules: a handler tests with `if`, and runs or fails |
| `X? or Default` to fill in what is missing | a common idiom | `or` is there, as Verse has it, but Exp7 apps don't use it to fill in missing data |
| an access specifier | `<internal>` when none is given | no default: every module and every member of one says `<public>` or `<internal>` (`ACCESS` otherwise); a specifier outside a module is refused too |
| `<private>`, `<protected>` | there (for classes and their members) | refused (`ACCESS`): Exp7 has no classes, and a struct's fields go with their struct |
| what a module holds | anything, modules included | functions, structs and enums only; a module, a subscription or a `using` in one is refused (`MODULE`) |
| what a module's members see | the scope around the module too | their own module, the modules named in `using` and built-ins, not the rest of their circuit (`UNKNOWN_NAME`), so a module means the same in every circuit that uses it |
| a module's function changing data | any effect | `<computes>` or `<reads>` only (`EFFECT` for `<transacts>`): shared pieces read the atlas, and only an app's own handlers change it, until it is decided which app may change a shared part of it |
| a name found in two places (the circuit or module it is written in, and a module named in `using`) | the nearer one, or an error | refused where it is written (`AMBIGUOUS`); a local or module named like a module is `NAME_TAKEN` |
| a module, a member or a `using` that is wrong | the build fails | it is left out with what uses it (`USES_LEFT_OUT`, `CALLS_LEFT_OUT`) and the rest of the circuit loads |
| the old spellings (`==`, `!=`, `[a, b]`, `len`, lowercase built-ins, since V2 `score`, `fn`, `on` and `when`, since V3 `@` atlas reads and the `delta`, `add`, `remove` and `ref` ops, since V4 untyped parameters, results and vars, `var X := E`, and `AsNumber`, `AsString` and `AsArray`, and since V5 `then`, `do`, `case`, `loop`, `break`, `return`, `block` and `defer` as names) | n/a | gone, with no second spelling and no hint (Matthew, 2026-11-29: "the will fail no hint (strict fail and carry on)"): a declaration that uses one fails to load like any other mistake, and the error doesn't name the new spelling |

The atlas evaluator's five kept fallbacks (Matthew's choice, 2026-11-21) are a separate thing and stay as they are.

## Where it runs

The language is Rust compiled to WebAssembly: parser, checker and evaluator, with no imports. Exp7 requires WebAssembly
and WebGPU, so there is no JavaScript copy of it and nothing stands in when it can't run.

- Source and tests: `exp7-jrender/rust/lang` (`cargo test`), built by `exp7-jrender/rust/tools/build_lang.sh` to
  `rust/web/circuit.wasm` (cargo at opt-level z, then `wasm-opt -Oz`), about 364 KB.
- In the lean: `<script type="text/plain" id="circuit-wasm" data-enc="b91">`, written by
  `exp7-jrender/tools/embed_lang.py`, and the host `<script data-exp7-shared="circuit-lang">`, which defines `Exp7Lang`.
- Tests of the module the lean carries and of the host: `exp7-jrender/tests/layer-lang.mjs` (`node tests/run.mjs lang`).

## A circuit

A circuit is a text file of declarations. Each starts at column 1; indented lines and a line starting with `}` continue the
one above. An indent is spaces only. `#` starts a line comment; `<# ... #>` is a block comment, which can sit inside a line or span lines, and nests.
Names are PascalCase, as in Verse (`Bill`, `Left`); type names, fields and atlas keys are lowercase, as the atlas has them (`Atlas.joys["cash"].value`).

```
# Budget-like example (made-up data)
joy := struct{value:int, spent:int}
item := struct{name:string, amount:int, notes:[]string}
opt := struct{unavail:logic}
alt := struct{pick:string, opts:[string]opt}
clock := struct{on:logic, paused:logic, joy:string}
atlas := struct{
  joys:[string]joy
  items:[string]item
  alts:[string]alt
  clock:clock
}
mood := enum{calm, busy}
day := struct{mood:mood, hours:int}

Over(X:int, Limit:int)<computes><decides>:int = X > Limit
Left(Joy:string)<reads><decides>:int = Atlas.joys[Joy].value - Atlas.joys[Joy].spent
Summary(Joy:string)<reads><decides>:string = "{Joy}: {Left[Joy]} left"
Scale(X:float, ?By:float)<computes>:float = X * By
Total(L:[]int)<computes>:int = {
  var T:int = 0
  for (X : L) { set T += X }
  T
}
Spent()<reads><decides>:[]string = for (Name -> Joy : Atlas.joys, Joy.spent > 0) { Name }
Half(N:int)<computes><decides>:int = Floor[N / 2]
Share(Total:int, People:int)<computes><decides>:float = (Total * 1.0) / (People * 1.0)
Rest(Hours:int)<computes>:day = day{mood := mood.calm, hours := Hours}

PayBill(Bill:string, Amount:int)<transacts><decides>:void = {
  if (Amount > 0) {
    set Atlas.joys["cash"].value -= Amount
    set Atlas.items[Bill].notes += array{"paid"}
  }
}
Paid.Subscribe(PayBill)

PickOption(Alt:string, Opt:string)<transacts><decides>:void = {
  Atlas.alts[Alt].opts[Opt]
  not Atlas.alts[Alt].opts[Opt].unavail?   <# not binds tight: this is not (the read ?) #>
  set Atlas.alts[Alt].pick = Opt
}
Pick.Subscribe(PickOption)

CountTick()<transacts><decides>:void = {
  if (Atlas.clock.on?, not Atlas.clock.paused?) {
    J := Atlas.clock.joy
    set Atlas.joys[J].value += 1
  }
}
Tick.Subscribe(CountTick)
```

- `Name(X:t, ?N:t)<effects>:result = Expr`: a function. Every parameter and the result has a type; a function that gives
  nothing (a handler) has the result `void`. The body is one expression, often a `{ ... }` block, and its type must be the
  result's (`TYPE` otherwise). A function with no parameters is written `Name()`.
- Types:
  - `int` (64 bits; going past them is an `OVERFLOW` fault), `float`, `rational` (what dividing two ints gives), `logic`,
    `string`, and `void` for a result only.
  - `[]t` a list, `[string]t` a map, `?t` an option, `tuple(a, b)` a tuple of two or more.
  - `name := struct{F:t, G:t}` declares a struct (fields on one line with commas, or one a line); it is made with
    `name{F := E, G := E}`, every field given once, none with a default, and read with `.F`. A struct can't hold itself
    except through a list or a map.
  - A field may be an option, `F:?t` (an option field, since 1.8.140, phase O1). It is given like any field, `F := false`
    when empty and `F := option{E}` when full, and read with `?`: `Atlas.acts[A].at?` gives the value, and fails
    (`FALSE`) when the field is empty. In the Atlas, a request or a score, an empty option field is a missing key and a
    full one is its value: `{"name":"Swim"}` and `{"name":"Run","at":7}` for `act := struct{name:string, at:?int}`.
    `set Atlas.acts[A].at = false` empties it, and the op that goes out is `drop`, which takes the key out of its record;
    the record must be there (`MISSING` otherwise), and a key already gone stays gone. A key that is there and doesn't
    fit (`null` included) doesn't fit, as any field: no upgrade, no default.
  - `name := enum{A, B}` declares an enum; its values are `name.A`, compared with `=` and `<>`, and cross JSON as the text
    `"A"`.
  - `1` is an int and `1.0` a float. They are kept apart: `int + float` is refused at load. Only `*` takes one of each and
    gives a float, so `X * 1.0` turns an int into a float; `Floor[]`, `Ceil[]`, `Round[]` and `Int[]` turn a float back.
- The Atlas has the shape of the struct named `atlas`. A circuit that reads or changes the Atlas declares it (`NO_ATLAS`
  otherwise); it holds only what JSON carries (no tuple or rational, and an option only as a struct's own field: a list,
  a map or an option of options can't be saved, `TYPE` at load).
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
- `Atlas.clock.on`, `Atlas.items[Bill]`: the atlas, a named value read by its shape (`.F` for a field, `[K]` for a map or
  list). Reading it needs `<reads>` or `<transacts>`, and a read can fail: `MISSING` when the value isn't there, `SHAPE`
  when it isn't the declared type. Extra keys in the saved JSON are not part of the struct and are never read.
- `set Atlas.path Op E`, inside a `<transacts>` function and a failure context, proposes ops to the platform:

  | `set` | at an int or float | at a list | at a string |
  |---|---|---|---|
  | `= E` | `set` | `set` | `set` |
  | `+= E`, `-= E` | `delta` by `E` or `-E` | `+= array{...}`: an `add` per item, failing (`IN_LIST`) when one is there; `-= array{...}`: a `remove` per item, failing (`MISSING`) when one isn't | `+=` joins the texts (`set`) |
  | `-= array{K, ...}` at a map (language 14) | refused at load | a `drop` per key, failing (`MISSING`) when the entry isn't there and (`SHAPE`) when it doesn't read as the map's type; only on the Atlas | refused at load |
  | `*= E`, `/= E` | `set` with the result (`/=` only on a float; by zero fails `DIV_ZERO`) | refused at load | refused at load |

  `E` must be the place's type (`TYPE` at load otherwise). The place's parent must be in the Atlas (`MISSING` otherwise).
  A struct written to the Atlas is saved as a record.
- `X := E` names a value, and `X:t = E` names one with its type said; `var X:t = E` names one that `set X = E` (and `+=`,
  `-=`, `*=`, `/=`) changes. A var always says its type. Only a var can be set (`NOT_VAR`). Setting a var needs no effect;
  setting an item of one (`set M[K] = V`, `set L[I] += 1`) can fail (`MISSING`), so it sits in a failure context, as does
  `/=` by anything but a float written out that isn't zero. Setting a struct field of a var (`set P.x += 1.0`) can't fail.
- Blocks, as in Verse. Wherever a body goes (a function after `=`, `if`, `else`, `then`, `for`, `do`, `block`,
  `option`, `loop`, `defer`) it can be `{ ... }`; a `:` at the end of the line and the lines below, each indented the
  same and deeper than the line with the `:`; or a `.` and one statement on the same line. A function's body can also
  start on the line after `=`, indented. `block:` is a block where a value is wanted.

  ```
  Count(N:int)<computes>:int =
    var I:int = 0
    loop:
      if (I >= N) then break
      set I += 1
    I
  ```
- `if (Conds) { ... } else if (Conds) { ... } else { ... }`, or `if (C) then A else B` with one statement each, or
  `if:` with one condition a line and then `then:` (and `else:`). `else`, `then` and `do` that start a line line up with
  the line the `if` or `for` starts on.
- `for (X : List, Filters) { ... }` gives a list of what its body gives for each item whose filters work;
  `for (I -> X : List)` also names each item's index (from 0); `for (I := From..To)` goes through whole numbers, both ends
  included (none when `To` is below `From`).
- `for:` with the generator on the first indented line and each filter on its own line, then `do:` and the body.
- `case (X) { P => A, Q => B, _ => C }`, or `case (X):` with an arm a line: the value of the first arm whose pattern is
  `X`. `X` is an int, a string, a logic value or an enum; a pattern is a number (`-1` too), a text, `true`, `false`, an
  enum value (`size.small`) or `_` (anything), each given once, `_` last. A case that covers every value (every value of
  an enum, both of a logic, or `_`) can't fail; one that doesn't fails when nothing matches (`NO_MATCH`), so it sits in a
  failure context. `_` after every value is covered is refused.
- `loop { ... }` runs its body again and again until a `break` in it ends the loop (only the innermost one) or a `return`
  ends the function; a loop with neither is refused. It gives nothing, and it runs under the step bound.
- `return E` ends the function with `E` (its result's type), and `return` alone ends a `void` one (a handler). It can
  leave `if` bodies, `for` and `first` bodies and loops, but not a failure context or a `defer`.
- `defer { ... }` runs its body when the block it is in ends, after the block's last statement or when a `break` or
  `return` leaves it, the last `defer` first; a `return`'s value is taken before. It doesn't run when the block fails
  (what the block did is put back). Nothing in it can fail, and it holds no `break` or `return`.
- `struct:` and `enum:` can list their fields or values one a line, indented.
- Concurrency (phase V6). A function marked `<suspends>` (with one of the three effects, never with `<decides>`) may
  suspend; no other function may. These steps suspend: `Sleep(Seconds)` (a float, 0 or more), a call to a `<suspends>`
  function, `T.Await()`, `sync`, `race`, `rush` and `branch`. They stand only where a whole value stands: a statement, a
  value bound with `:=`, returned or given to a var with `set`, an arm, or the bodies of the `if`, `for`, `loop`, `case`
  and block standing there; never inside a larger expression, a failure context or a `defer` (`SUSPENDS`).

  ```
  Paid(Bill:string)<reads><suspends>:int =
    loop:
      if (Atlas.items[Bill].paid?) then return 1
      Sleep(1.0)
  Remind(Bill:string)<transacts><suspends>:void =
    Got := race:
      Paid(Bill)
      block:
        Sleep(3.0)
        0
    if (Got = 0, set Atlas.items[Bill].notes += array{"late"}) {}
  ```
  - `sync { A; B }` runs its arms (two or more, each an expression that suspends) side by side and gives a tuple of
    their values when all have ended; `race` gives the value of the first arm to end and cancels the rest; `rush` gives
    the first too and leaves the rest running until the call it is in ends. `race` and `rush` give the arms' joined type;
    when an arm gives nothing, so does the whole.
  - `branch { ... }` (it holds something that suspends) runs its body beside the rest of the call and goes on at once;
    it is cancelled when the call ends.
  - `spawn{ F(X) }` is one call to a `<suspends>` function, from any function (outside a failure context or a `defer`,
    `SPAWN` otherwise); it starts the call as a task of its own and gives a `task(t)`. `T.Await()` gives the task's value
    when it has ended. A task is never saved: the Atlas and a request can't carry one.
  - An arm or a branch sees the names as they are when it starts, as its own copies: it can't `set` a name from outside
    it (`ARM_SET`), and `break` and `return` don't leave it.
  - Cancelling a task stops it where it waits, as if `return` were on its way up, so its defers run; a task that hasn't
    started doesn't run at all.
  - The clock: a request starts at 0 seconds and `Sleep(S)` moves the task's turn to S seconds later; nothing waits for
    real time. One task runs at a time, until it suspends. Tasks started go first, in the order they were started; when
    no task is ready, the clock moves to the earliest wake-up and those tasks run in the order they went to sleep, so
    `Sleep(0.0)` lets every ready task go first. A run ends when every task has ended.
- `first(X : List, Filters) { Body }` (also with `I -> X` or `I := From..To`): the body's value for the first item whose
  filters work. It fails when none does (`NONE`), so it belongs in a failure context.
- `array{A, B, C}` is a list (it may span lines), its items all one type; lists join with `+`. `L[I]` reads an item (`I`
  an int); the last is `L[L.Length - 1]`.
- `map{"a" => 1, K => V}` is a map: its keys are strings, each given once (`KEY_TWICE`), its values all one type. `M[K]`
  reads it, and `for (K -> V : M)` (or `for (V : M)`) goes over it in order.
- `option{ Body }` is an option: the body's value, or the empty option (`false`) when the body fails. It is a failure
  context. `O?` gives what the option holds and fails (`FALSE`) when it is empty.
- `(A, B)` is a tuple; `T(0)` reads its first item (the index is a whole number written out).
- `.Length`: how many items a list or record holds, or characters a text holds. A field named `Length` is read with
  `R["Length"]`.
- Text: `"Score: {X}"` puts an int's, a float's or a string's value in (as Verse's `ToString`; a float keeps its point,
  `2.0`); anything else is refused at load. `\{` and `\}` are braces. Escapes:
  `\"` `\\` `\n` `\t` `\r` `\'` `\{` `\}` `\<` `\>` `\&` `\#` `\~`.
- `.field` reads a struct's field; `[index]` reads a list or a map.
- Comparisons: `=` equal and `<>` not equal, between values of the same type; `<` `<=` `>` `>=` between two ints or two
  floats. A comparison that holds gives its left side.
- Precedence, tightest first, as in Verse: `.` `[ ]` `?`; prefix `-` and `not`; `*` `/`; `+` `-`; comparisons; `and`; `or`.
  So `not A = B` would be `(not A) = B`, which is refused at load; write `not (A = B)`.
- Built-ins that cannot fail, called with `( )`: `Min(A, B)`, `Max(A, B)` (two ints or two floats), `Abs(X)`,
  `ToString(X)` (an int, a float or a string) (Verse's), and Exp7's library `Clamp01(X)` (a float), `Sum(L)` (a `[]int`
  or a `[]float`; the sum of a `[]float` is a float, `0.0` when the list is empty, from language 12), `Keys(M)` (a map's keys, `[]string`), and from language 15 the calendar's `Weekday(D)`, `MonthDay(D)` and `MonthLength(D)` (see "Days of the calendar"). Built-ins that can fail, called with `[ ]`, each giving an int:
  `Floor[X]`, `Ceil[X]` (a float or a rational), `Round[X]` (ties to even: `Round[2.5] = 2`), `Int[X]` (toward zero:
  `Int[-1.5] = -1`), which are Verse's; from language 15 `Day[S]` (an int) and `DayText[D]` (a string); and from 1.8.217 the
  planners `RunPlan[...]` and `FindSchedule[...]` (see "Planners").

### Days of the calendar (language 15, 1.8.180)

Verse has no calendar, and Budget's screens need one: which days of a month an item falls on, a month's days, a weekday.
Exp7's library has five built-ins for it, named the Verse way. A day is an int, the days since 1970-01-01 in the
proleptic Gregorian calendar, with no time of day and no time zone, so days add, subtract and compare as ints.

| Built-in | Gives | Fails |
|---|---|---|
| `Day[S]` | the day `S` names, written `YYYY-MM-DD`: exactly ten characters, a real date (`Day["1970-01-01"] = 0`) | `DATE` for any other text, as `2026-02-29`, `2026-1-01` or `2026-01-01T00` |
| `DayText[D]` | day `D` written `YYYY-MM-DD` | `DATE` before 0000-01-01 or after 9999-12-31, the days four digits can write |
| `Weekday(D)` | its day of the week, Sunday `0` to Saturday `6`, as a JavaScript `Date`'s `getDay()` | can't |
| `MonthDay(D)` | its day of the month, `1` to `31` | can't |
| `MonthLength(D)` | the number of days in its month, `28` to `31` | can't |

Every int has its day, far past 9999 too, so only `Day` and `DayText` can fail. A month written `YYYY-MM` starts on
`Day["{M}-01"]`. An app record written for language 14 is refused (`APP_INVALID`, written for language version 14), as
every language change refuses older records: an instance made before 1.8.180 doesn't load until its record and circuit
are made again; no migration.

## Modules

A module (phase V7) is a set of pieces a circuit shares: functions, structs and enums. Every module and every member
says `<public>` or `<internal>` after its name, and none is implied:

```
<# made-up data #>
Money<public> := module:
  side<public> := enum{In, Out}
  Total<public>(L:[]int)<computes>:int = Sum(L) + Bump(0)
  Bump<internal>(X:int)<computes>:int = X
  Signed<public>(X:int, S:side)<computes>:int = case (S) { side.In => X, side.Out => -X }
  Cash<public>()<reads><decides>:int = Atlas.joys["cash"].value
```

- A member is written `M.F(...)` (or `M.F[...]` when it can fail), `M.t{F := v}`, `M.t` as a type and `M.t.Value` as a
  pattern. `X.Y(0)` on a value is still a tuple's item and `X.Y[I]` still an index.
- `using { M }` (a module of this circuit) or `using { /circuit/M }` (a `<public>` module of another circuit), alone on a
  line at the top level, brings in the module's `<public>` members by their own names, and lets the module be named.
  Another circuit's module is reached only through `using`.
- `<public>`: reachable wherever its module is. `<internal>`: a member is reached only inside its own module; a module
  only in its own circuit.
- Inside a module, a member sees its own module, the modules named in `using` and built-ins; not the rest of its
  circuit.
- A module holds functions, structs and enums, never a module, a subscription or a `using`. Its functions are
  `<computes>`, `<reads>` or (since phase A1) `<transacts>`: a `<public>` `<transacts>` member is a shared write function,
  below. A member that reads the Atlas reads it through the shape (the `atlas` struct) of the circuit that uses it.
- A loaded circuit names a member `M.F`, and another circuit's member it reaches `/circuit/M.F`. Only the members it
  reaches are brought in, checked against this circuit and reported here. A score runs a top-level function or a
  `<public>` member of the circuit's own module (`M.F`).


**Failable steps.** These fail instead of giving a value:

| Step | Fails with |
|---|---|
| reading an atlas path, a field or an index that isn't there (a JSON `null` counts as not there) | `MISSING` |
| reading an Atlas value that isn't its declared type | `SHAPE` |
| a comparison that is false (`A < B` gives `A` when it holds; one comparison at a time, joined with `and`) | `FALSE` |
| `X?` when `X` is false or the empty option | `FALSE` |
| `not E` when `E` works | `NOT` |
| dividing by zero (and every division of two ints is failable) | `DIV_ZERO` |
| `first(...)` when no item passes | `NONE` |
| `case (X)` when no pattern matches (a case that doesn't cover every value) | `NO_MATCH` |
| `Floor[X]`, `Ceil[X]`, `Round[X]`, `Int[X]` when the answer doesn't fit in an int | `NUMBER` |
| `Day[S]` when `S` isn't a day written `YYYY-MM-DD`; `DayText[D]` outside 0000-01-01 to 9999-12-31 | `DATE` |
| text with `{X}` in it, when `X` fails | whatever failed in `X` (nothing is put in its place) |
| calling a `<decides>` function | whatever failed inside it |
| a `set` whose place isn't in the Atlas, or a part of a var that isn't there | `MISSING` |
| `set ... += array{X}` on an Atlas list that already holds `X`; `-=` when it doesn't | `IN_LIST`, `MISSING` |
| `set M -= array{K}` on an Atlas map with no entry `K`; or whose entry `K` doesn't read as the map's type | `MISSING`, `SHAPE` |

A failable call is written with brackets, `Over[X, 10]`, and a call that cannot fail with parentheses, `Min(A, B)`, as in
Verse; the checker refuses the wrong one (`CALL_BRACKETS`).

**Failure contexts.** A failable step may only be used inside one: a `<decides>` function's body, an `if (...)`
condition, a `for (...)` or `first(...)` filter, `option{ ... }`, the operand of `not` and the left side of `or`, as in
Verse. A function without `<decides>` is not a context: it can't fail on data, so its callers rely on its value, and a `set`
on the Atlas in it sits inside an `if`. This is checked when the circuit loads, not when it runs. A failure ends the innermost context around it and goes no
further:

- `if (C) { ... } else { ... }`: when `C` fails, the next arm runs.
- `A or B`: `A`, or when `A` fails, `B`.
- `case`: a case that doesn't cover every value is failable, like a comparison, and fails its context when nothing
  matches.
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

**Faults.** Since V4 a wrong type is refused when the circuit loads (`TYPE`), so it never runs. What is left for run time
are faults, not decisions: an int past 64 bits or a float past its range (`OVERFLOW`), an int past 2^53 - 1 written to the
Atlas or given as a score (`NUMBER`), an option, tuple or rational given as a score (`TYPE`), a map key given twice
(`KEY_TWICE`), an argument that isn't there or isn't its type (`ARG_MISSING`, `ARG_TYPE`) and passing a bound (`LIMIT`). A
fault fails the whole handler or score it is in, past any `or` or `if`, and the failure says "fault". It still fails alone:
the other handlers carry on (Verse would end the program here; Exp7 is stricter about carrying on).

**Tasks fail alone.** A fault in a task the handler or score started (an arm, a branch, a spawned call) fails that task
alone: it is listed in the answer's `failed_tasks`, what it changed in the Atlas is rolled back (Matthew, 2026-11-29: "Roll
back failed tasks"), and the rest carry on. Rolling back takes the task's own changes out and makes everyone else's again
in the order they were made; a change that can't be made without the rolled-back one (removing an item only the failed
task added, say) is left out too, listed in `failed_tasks` as an `UNDONE` fault where it was made. A change that only
read a value the failed task wrote stays as it was made. Whoever needs its value faults with `TASK`: `sync` when an arm faults ("an arm of sync failed:
OVERFLOW at 15:3"), `race` and `rush` when every arm has, and `Await` on a task that faulted. `Sleep` with seconds below 0
or not a number is a `TIME` fault. A fault in the handler's own body still fails the handler, with nothing kept, and a bound
reached in any task (`LIMIT`) fails the whole handler.

**Missing stays missing.** Nothing fills in a value that isn't there; there is no default. A handler or score that needs
it fails, and so does one whose argument (a named one too) isn't given.

## Owners and shared write functions

Phase A1 of the apps platform (1.8.132, the apps talk with Matthew and Ash, 2026-11-29): each part of the atlas (a
top-level `Atlas` field) has one owner, the app whose circuit may change it. In Matthew's words, apps "be able to use
built-in pieces and their own pieces... pieces would work cross apps".

- Every request says what the circuit's app owns (`owns`, a list of parts) and which other circuits' shared write
  functions it lists (`listed`, each `/circuit/Module.Function`). Neither is implied: `[]` owns or lists nothing, and a
  request without them is refused. Each circuit a request carries in `libs` says the same for itself.
- A `set` on a part the circuit's app doesn't own is refused where it is written (`OWNER`, "changes Atlas.chores, which
  this circuit doesn't own") and that declaration is left out, with its users. Reading any part still works.
- A shared write function is a `<public>` `<transacts>` member of a module. It changes only parts its own circuit's app
  owns, checked against that circuit's `owns`, so a non-owner changes owned data only through the owner's function.
- A circuit calls another circuit's shared write function only when it lists it (`UNLISTED`, "calls /chores/Tasks.Done,
  a shared write function this circuit doesn't list", the caller left out with its users). The list is what Matthew sees;
  no allow is asked. A circuit's own shared write functions need no listing.

```
Tasks<public> := module:                                  # circuit chores, owns [chores]
    Done<public>(Name:string)<transacts><decides>:void = {
        Atlas.chores[Name]
        set Atlas.chores[Name].done = true
    }

using { /chores/Tasks }                                   # circuit ledger, owns [ledger], lists [/chores/Tasks.Done]
Finish(N:string)<transacts><decides>:void = Done[N]
Finished.Subscribe(Finish)
```

## Apps in the atlas

`Exp7AtlasApps` (the lean's `atlas-apps` script, 1.8.132) checks apps kept as data and loads their circuits. A person's
own apps live in their atlas repo; the built-in apps ship from the platform repo in the same format. Since 1.8.133 (phase
A2) the shell reads them from the repos and loads them; since 1.8.134 (phase A3) the composer is the first app that runs.

```js
const got = Exp7AtlasApps.load({ builtIn: [...], atlas: [...] });  // { apps: { id: app }, owners: { part: id } }
// an app: { id, name, builtIn, language, owns, using, uses, views, circuit }, circuit being the loaded Exp7Lang circuit
```

A record has exactly these keys, none implied:

| Key | What |
|---|---|
| `format` | `exp7-app/3` (since 1.8.167; `exp7-app/1` and `exp7-app/2` records fail with no hint) |
| `id` | a letter, then letters, digits and `_`, at most 40, not a keyword; the circuit loads under it, so other apps reach its public modules as `/id/Module` |
| `name` | what the app is called, 1 to 60 characters |
| `language` | the language version it was written for; it must be the running one (no upgrade, no hint) |
| `owns` | the parts of the atlas it owns |
| `using` | the apps whose `<public>` modules its circuit names in `using { /app/Module }` |
| `uses` | the other apps' shared write functions it calls, as `/app/Module.Function` |
| `views` | the composer views it shows, by their ids in the atlas repo's `views/` folder, each once, at most 64; the first is the one it opens on. A built-in lists none (since 1.8.164) |
| `circuit` | its circuit's text |
| `base` | `null`, or the built-in it was made from, `{ app, as }`, `as` being `copy` or `instance` (since 1.8.167; see "Copies and instances of a built-in") |

Strict fail and carry on, each app its own fail point, recorded as `APP_INVALID` in the context `apps:ID` (or a narrower
one, `apps:ID:owns:PART`, `apps:ID:using:APP`, `apps:ID:uses:FUNCTION`):

- A record that isn't one, a language that doesn't match, an id another app has (a built-in's id stays the built-in's;
  an id two of a person's apps give is neither's) or a circuit the language can't load keeps that app out. Every other
  app loads as if it were never there.
- A part has one owner. A built-in's part stays the built-in's: a person's app that claims it is refused that claim. A
  part two of a person's apps claim is owned by neither. A claim that fails is left out alone, the app loads without it,
  and its sets on that part are left out at load (`OWNER`).
- A `using` entry that isn't a loaded app is left out alone, and its `using` lines then fail at load (`NO_MODULE`). Apps
  load after the apps they use; apps that use each other in a ring are each left without the use that closes the ring,
  and an app that only waits on the ring keeps its use.
- A `uses` entry that isn't a `<transacts>` function of an app it is using is left out alone, and the language then
  refuses the call (`UNLISTED`).
- Inside an app, each declaration of its circuit fails alone (`CIRCUIT_INVALID`), as for any circuit.

### Where the apps are read from (1.8.133, phase A2)

- **Built-in apps** are the lean's `builtin-apps` block, `{"format": "exp7-builtin-apps/1", "apps": [...]}`, records in
  the format above. They ship with the lean, so they come from the platform repo with each release. Since 1.8.134 it
  holds the composer, and since 1.8.139 Budget. The block is `text/plain`, so nothing runs it as script.
- **A person's own apps** are the files `apps/ID.json` in their data repo (the one the account panel connects, by
  default `exp7-app-data`), each holding one record whose `id` is the file's name. Each file is its own fail point,
  recorded as `APP_INVALID` in the context `apps:file:NAME`: an entry that isn't a file, isn't named `ID.json` (an id,
  not a keyword) or is over 2 MiB, a file that can't be read or isn't JSON, or one that holds another app, is left out
  alone. At most 64 files are read, in name order; each one past that is left out alone.
- The shell (it holds the GitHub key) reads the folder on every sync, every 8 seconds while GitHub is connected, and
  reads again only the files that changed. It hands what it read to `Exp7AtlasApps.listing(entries)` and
  `Exp7AtlasApps.fromFiles(files)`, then loads the built-ins and the person's apps together with `load`. The account
  panel says which of the person's apps loaded and which were left out, and why; `window.__exp7Apps()` gives the
  result.
- No `apps` folder means no apps of the person's own. A read that fails (offline, a GitHub error) changes nothing: the
  apps loaded last stay as they were, because no new version was read, and the failure is shown. Signing out clears
  them. Nothing here writes to the repo.

```js
Exp7AtlasApps.listing(entries)  // GitHub's folder entries { name, type, size } -> the file names to read
Exp7AtlasApps.fromFiles(files)  // [{ name, value, why }], value the file's JSON or why a string -> the records
Exp7AtlasApps.FOLDER            // 'apps'; MAX_FILE 2 MiB; MAX_APPS 64
```

### The composer (1.8.134, phase A3; removed in 1.8.223)

> **Another composer since 1.8.242.** The platform has the composer of `exp7-composer-mcp` as an app, which works on layouts; its README says how. What follows is the one before it.
>
> **Removed in 1.8.223.** Matthew, 2026-12-29: "not yet, first let's remove the composer app from the platform, since the composer is now a mcp app." The composer is
> `exp7-composer-mcp` now, and its layouts open on the platform as layout apps ("Layout apps" below). From here to "Only the composer
> opens", this page is the record of the app the platform had. What is still true of the platform:
> - **View files** (`views/ID.json`, `exp7-view/6`), **group files** (`groups/ID.json`) and **art packs** (`art/SHA256.json`) in the atlas repo
>   are read, checked and drawn exactly as these sections say. Nothing on the platform writes, changes or deletes them.
> - **A person's app made from views** opens and runs as "A person's app runs" and the sections after it say: its circuit, screens, Fields,
>   Buttons, dates, money and sealed backup. There is no Edit, Try it, Approve or Delete for one here.
> - **No bridge.** The platform never asks 127.0.0.1:47807 for anything. Drafts in `~/Exp7/drafts` stay on that computer, read by nothing here.
> - **Nothing owns `views`:** the built-in apps are Budget (paused) alone. An app that used the composer's write functions loads without them.
> - **Zoom levels** (`levels/`) are no longer made. The viewer still uses the ones that are there.
> - **The start:** with no app opened before, or the last one gone, the Apps list shows.

The composer is the platform's built-in app for making views, from the apps talk (Matthew, 2026-11-29). It is an app like
any other: its record (`id` `composer`, language 9) is in the `builtin-apps` block, it owns the atlas part `views`, and
every change to a view is one of its circuit's shared write functions, fired as an event when a button is pressed. The
lean's `composer` script (`Exp7Composer`) holds its screens and acts; the shell mounts it in `#appSlot-composer` and lists
it in the Apps picker. No launcher serves it yet.

```verse
atlas := struct{views:[string]Layers.view}
Layers<public> := module:
    layer<public> := struct{id:string, name:string}
    view<public> := struct{name:string, layers:[]layer}
    AddView<public>(View:string, Name:string)<transacts><decides>:void = ...
    Add<public>(View:string, Id:string, Name:string)<transacts><decides>:void = ...   # on top
    Remove<public>(View:string, Id:string)<transacts><decides>:void = ...
    Up<public>(View:string, Id:string)<transacts><decides>:void = ...
    Down<public>(View:string, Id:string)<transacts><decides>:void = ...
NewView.Subscribe(MakeView)   # and NewLayer, Remove, Up, Down
```

- **Views and layers.** A view is `{ name, layers }`, its layers top first: higher in the list is higher on screen, and a
  new layer goes on top. A name is 1 to 60 characters; at most 64 views, and 64 layers in a view. The circuit decides all
  of this: a change it refuses fails alone (`CIRCUIT_FAILED` in `composer:VERB`), nothing changes, and the composer says
  why under the buttons. Ids are made by the composer (`view1`, `layer1`, ...), never typed.
- **A person's apps** can list `/composer/Layers.Add` and the rest in `uses`, put `composer` in `using`, and change views
  the same way. Their circuit declares `atlas := struct{views:[string]view}` with the `view` that `Layers` brings in. An app
  that claims `views` is refused that claim: the part stays the composer's.
- **Screens** (`Exp7Apps` routes): `setup`, the agent setup prompt, shown each time the composer opens until a bridge
  connects, with Copy prompt and Dismiss (dismissing it leaves the layers view; Agent setup brings it back); `layers`, the
  views and the chosen view's layers with Add, Up, Down, Remove and Open; `layer`, one layer's context view: the view's
  layers around it and its stages. The stages are Ash's art stages (phase A6), each approved by the person; until then the
  section says the layer has none.
- **The prompt** names the composer's version (1), which the bridge must match, and says the bridge links the agent only to
  drafts on this computer and never reads or writes the atlas repo. Since 1.8.135 Copy prompt copies the bridge script with
  it (see "The bridge").
- **Its look** is the platform's view components and tokens (the `exp7-views` pack), opened as the app `composer`, so its
  art is swappable like any app's. Each screen is built in its own failure context (`composer.screen:ROUTE`): a screen
  that fails is left out alone and the rest of the platform carries on. Copy fails alone (no clipboard, or one that
  refuses) and says so.
- **Saving.** With no bridge a view lasts until the page reloads. The bridge (1.8.135, phase A4) keeps drafts on the
  person's computer; the platform pushes established views to the atlas repo in phase A5.

### The bridge (1.8.135, phase A4)

From the apps talk: views are built on the computer of whoever runs an agent and the composer; the agent, which must be able
to run commands, starts the bridge; the bridge only links the agent and the composer to local drafts and never touches the
repo; a bridge of another version fails and the composer runs without local saves; with no bridge, what needs one fails and
the rest carries on.

- **The script** is the lean's `composer-bridge` block (`text/plain`), `exp7-bridge.py`: Python 3.8 or later, standard
  library only, copied with the prompt. The agent saves it as `~/Exp7/exp7-bridge.py` and keeps it running
  (`python3 ~/Exp7/exp7-bridge.py [--dir FOLDER]`). It listens only on `127.0.0.1:47807` and keeps the drafts in
  `~/Exp7/drafts`. A bridge that can't start (the port is taken, the folder can't be made, its code file isn't one) stops
  with one line saying why.
- **The bridge code.** The first start makes a code, `XXXX-XXXX`, kept in `FOLDER/.exp7-bridge-code` (mode 600), and
  prints it. The person types it once into the setup screen's Bridge code box; the shell keeps it in the browser's kv
  store and links again by itself each time the composer opens. Every request carries it (`X-Exp7-Bridge`), and the
  bridge answers only to the names `127.0.0.1:47807` and `localhost:47807`, so another site can't read or write the
  drafts through the person's browser. A code the bridge refuses is not kept.
- **Drafts.** Each view is the file `ID.json`, `exp7-view-draft/1`, exactly `{ format, id, name, layers }`, layers top
  first, each exactly `{ id, name }`, the bounds of the composer (names 1 to 60, at most 64 layers, no layer id twice). The
  agent may read and change them; the composer picks changes up.
- **The protocol** (`exp7-bridge/1`): `GET /bridge` gives `{ format, composer }`; `GET /drafts` gives
  `{ drafts: [{ id, sha }], left }`, at most 64 in name order; `GET /drafts/ID` gives the file; `PUT /drafts/ID` writes it
  (a draft for that id, at most 1 MiB, at most 64 files) and gives its sha. Nothing deletes a draft; the agent can.
  Since composer 8 (1.8.168) the same calls under `/apps` read and write an instance's app drafts, `FOLDER/apps/ID.json`
  (see "An instance's circuit and screens, through the agent"), which `/drafts` never lists; since composer 9 (1.8.169)
  they are `exp7-app-draft/2`, carrying the instance's art too (see "An instance's own art").
- **In the composer**, every 2 seconds while it is open the shell reads the list and reads again only the drafts whose sha
  changed; `Exp7Composer.take` checks each one alone (`composer:draft:ID`): one that fails is left out and the composer
  says so, and since 1.8.158 the view it held leaves the screen with it (what shows is what the file holds, the same
  before and after a reload, and the old view is never written back over the file; its id stays the file's, so a new
  view never takes it, until the file is taken or gone), a good one wins over the view on screen (the file is what is saved), and a draft whose file is gone takes its
  view away. After each act the shell writes each view whose draft differs from what the bridge holds; a write that fails
  is left out alone, said, and tried again after the next act.
- **Fail and carry on.** A bridge for another composer version (`APP_INVALID` in `composer:bridge`) or no bridge at all
  leaves the composer working without saving on this computer, and the setup prompt keeps showing each time it opens.
  Since 1.8.159 (Matthew, 2026-12-05: "When the bridge is out of date well have it show the prompt again and then that
  prompt will be the new one for the updated version") a bridge for another version is out of date: from any screen the
  composer goes back to the prompt, titled "Update your agent's bridge", and it is this version's prompt, whose step 2 has the
  agent stop the old bridge first (the new one keeps the drafts folder and the code, so the composer links to it by itself).
  The shell asks `GET /bridge` before each read of the drafts, so a bridge started again from an older script is caught too.
  The same out-of-date bridge asked again doesn't bring the prompt back once it is dismissed; another version does. A
  bridge that stops answering unlinks it; with a code kept, the shell asks again every 5 seconds. Linking again keeps
  what was last read and written, so only drafts the agent changed meanwhile win, and what was made while the bridge was
  away is written once it is back (a typed code starts fresh: every draft is read and wins). Linked, the layers view
  says "Saved on this computer as drafts through the bridge."

```js
Exp7Composer.BRIDGE              // { format: 'exp7-bridge/1', draft: 'exp7-view-draft/1', url: 'http://127.0.0.1:47807', MAX_FILE }
Exp7Composer.link(st, hello)     // true or FAIL: the bridge's version
Exp7Composer.take(st, got, gone) // { taken, left }: drafts read, ids whose files are gone
Exp7Composer.draft(st, id)       // the view as its draft file holds it; fromDraft(id, value) the other way
```

### The atlas repo (1.8.136, phase A5)

From the apps talk: there is no publish step; a view goes to the person's atlas repo by itself once it is done with all its
stages and is an established view. The platform pushes it, not the bridge, and views stay on the computer until then. The
old version runs until the new one is released, versions are always the latest, and fail first and carry on holds for
both. On a merge conflict the platform takes the repo's changes that don't clash with this computer's, keeps this
computer's, and tries once more; any other problem keeps the local view. When the second try fails, the repo's version
stands and the local edit stays a draft that goes through its stages again. Removing or moving a layer on an established
view goes live at once.

- **Where.** Each view is the file `views/ID.json` in the atlas repo, `exp7-view/1`, exactly `{ format, id, name, layers }`
  with the same keys and bounds as a draft (layers top first, each `{ id, name }`, at most 64, names 1 to 60). At most 64
  views and 1 MiB a file are read; a file not named `ID.json`, past the 64, over 1 MiB, not JSON or not an `exp7-view/1`
  for its own id is left out alone (`composer:repo:ID`) and the composer says which and why.
- **Reading.** Each time the shell syncs with GitHub (every 8 seconds once linked) it lists `views/` and reads again only
  the files whose sha changed. A view the repo holds and this computer doesn't comes in, also with no bridge, so
  established views show on any computer. A view both hold takes the repo's changes since it was last read. A view gone
  from the repo stays here as a draft whose stages have to pass again; nothing brings it back to the repo by itself.
- **Established.** A layer counts as having passed its stages once `Exp7Composer.pass` marks it (the art stages, phase 6,
  call it when the person approves a layer's last stage) or once it is in the repo. A view not in the repo is established once it has layers and all of them have
  passed. A view in the repo sends its passed layers in this computer's order, so a layer removed or moved is gone or
  moved at once and a new layer joins once it has passed. Whether a layer has passed is kept while the page is open; a
  layer's approvals (phase A6) are kept in the browser, so a layer whose last stage the person approved passes again
  when its draft is read back.
- **Pushing.** After each act, after the bridge's drafts are read and after each read of the repo, the shell writes each
  view whose established form differs from the repo's, with the sha it last read. A write that conflicts (409 or 422)
  reads the repo's file again, joins it (`merge`: changes on one side only are taken, where both changed the same thing
  this computer's change is kept, a layer the repo removed goes unless this computer changed it, a layer the repo added
  comes in below the layer above it there, the order is this computer's unless only the repo reordered, more than 64
  layers fails) and writes once more. When that fails too, `hold`: the repo's version stands, the composer says "Your
  atlas repo's version of NAME stands. Your edit stays here as a draft and goes through its stages again.", and the view
  sends nothing until every layer has passed again. Any other failed write keeps the local view, is said, and is tried
  again only once the view changes; a write with no answer (offline) waits for the next sync.
- **On screen.** The layers view says where the view stands ("Established: in your atlas repo. Removing or moving a layer
  goes live at once; a new layer joins once it passes its stages." or "Not established yet: it goes to your atlas repo once
  every layer has passed its stages."), each layer row says "Passed its stages" or "In its stages", and with no bridge the
  view says "No bridge: drafts last until the page reloads. Established views still go to your atlas repo."

```js
Exp7Composer.REPO                    // { folder: 'views', format: 'exp7-view/1', MAX_FILE }
Exp7Composer.repo(st, list)          // { taken, left }: the views folder as read, [{ id, value }] or [{ id, why }]
Exp7Composer.toPush(st)              // [{ id, file }]: views whose established form differs from the repo's
Exp7Composer.established(st, vid)    // { name, layers } or null
Exp7Composer.merge(base, local, remote) // { name, layers } or FAIL
Exp7Composer.pushed(st, id, file)    // the repo now holds file
Exp7Composer.rebase(st, id, value)   // the file to write again, null, or FAIL, after a conflict
Exp7Composer.hold(st, id, value)     // the second try failed: the repo's version stands
Exp7Composer.pass(st, vid, lid)      // true or FAIL: the layer passed its last stage
Exp7Composer.fromRepo(id, value)     // the view a repo file holds, or FAIL; file(id, v) the other way
```

### The art stages (1.8.137, phase A6)

From the workflow review (Matthew, 2026-11-29) and his answer on the test objects ("keep none of them in the platform,
keep whatever for testing elsewhere", 2026-11-30): the composer holds the layers and the stage reviews; gates are used up
per run; approval needs a real click; no pipeline defaults; no proofs and no pipeline in the platform. So the platform
carries only the stages, what the agent made at each and the person's approvals. The work itself (Ash's tools, scripts and
test objects) runs on the person's computer through their agent; useful pieces stay in exp7-jrender and
exp7-budget-studies for testing.

- **The stages.** `Exp7Composer.STAGES`, in order: References (what the layer should look like), Spec (the bounds,
  states, tones and swap points, each given; nothing is assumed), Geometry, Render, Trace, Drawing, States and Views (the
  layer as the composer shows it, in its bounds, on a transparent background). Of Ash's twelve stages, the parameters are
  the spec, Moho is left out until its tool is chosen, and the proofs, the composition and the composer step are not
  stages: the composer is where the stages are reviewed and the view is where layers are composed.
- **A run.** In a layer's context view the person writes a brief (1 to 2000 characters) and presses Start. That starts a
  run (`run1`, then `run2`, ...) with every stage empty. A new brief starts the next run: every approval is used up and
  the layer has to pass again.
- **The agent's part.** The draft (`exp7-view-draft/2`) carries each layer's run, `{ id, name, run }` with
  `run` exactly `{ id, brief, stages, approved, asked }`. The agent works only on the first stage not yet approved and
  writes it as `{ input, result }`: `input` the sha256 of everything it used, `result` exactly `{ text, files }`, one
  line of at most 2000 characters and at most 32 files, each `{ name, sha256 }` with a path relative to the run's folder.
  The files stay on the person's computer. `approved` (each stage's approved input, or null) and `asked` (the change the
  person asked for, or null) are written by the composer for the agent to read and are never taken from a draft; when a
  draft read from the bridge differs from the composer's view of it there, the composer writes it back. A run
  that is not exactly this fails its draft alone (`composer:draft:ID`). A repo view never carries a run.
- **The agent works them out (1.8.160, composer 5).** Matthew, 2026-12-05: "There is a problem where it doesn't do things
  automatically with the prompt given. It fails the basic task and multiple stages." His agent had failed Spec on the brief
  "a calendar", as the prompt then said to for any value the brief didn't give, and he had approved it, "as in they had to
  figure out those". Now the setup prompt says a short brief is the agent's to work out: it chooses every value a stage
  needs that the brief leaves open and writes each choice down in the stage's files (Spec writes the parts, camera, light,
  poses, tone bands, shadow levels, specular and pivot into `spec.md`), and never fails a stage for an open value. Fail
  first still holds where it belongs: the composer fills nothing in, a later stage uses only what approved stages wrote
  down, and only something the agent can't choose (a tool that won't run) stops a stage, as one line and no files. The
  agent also keeps checking the drafts while a run has a stage left, so it starts the next stage, or makes a stage again,
  as soon as the person approves or asks for changes, without being told to in its chat. Approvals are unchanged. The
  bridge is for composer 5, so a composer 4 bridge brings this prompt back (1.8.159).
- **The person's part.** A stage the agent has written waits for review: the context view shows its line and its files
  with Approve and Ask for changes (with what to change, 1 to 2000 characters). An approval holds only for that run,
  that brief and that input (`approvedTo`): when the agent writes a stage again from other input, it waits for review
  again and the stages after it wait. A stage counts only once every stage before it is approved; asking for changes
  sends it back to the agent. Approving the last stage passes the layer (`pass`), and once every layer of a view has
  passed it goes to the atlas repo as phase A5 says.
- **Kept in the browser.** Approvals and asks are the composer's own: the shell keeps them in the browser
  (`exp7-composer-decisions/1`, key `global|composerDecisions`) after each act and reads them back when the composer
  opens. Kept decisions that are not whole count for nothing (`composer:decisions`) and the composer says to approve each
  stage again. A layer whose run the kept approvals cover to its last stage counts as passed, so it passes again when its
  draft is read back after a reload; when the repo's version of a view stands (`hold`), that view's approvals are used up
  and its layers go through their stages again. They are not in the atlas: a run is work in progress on the computer, and only established views go to the
  repo. The repo file still carries only `{ id, name }` for each layer; the art itself goes with the views in a later phase.
- **On screen.** Each layer row says "No brief yet", "Stage N of 8, NAME: waiting for your review", "... waiting on your
  agent" or "Passed its stages". The context view lists the brief and the eight stages, each with where it stands.
- **The bridge** is now composer 2 and keeps only `exp7-view-draft/2`; a bridge for composer 1 fails and the composer
  runs without saving on this computer, as for any other version. A write over 1 MiB is read and refused with 413 (so the
  browser hears why), not dropped.

```js
Exp7Composer.STAGES                     // [{ id, name, what }], frozen, in order
Exp7Composer.stageState(st, vid, lid, k) // 'none' | 'later' | 'agent' | 'changes' | 'review' | 'approved'
Exp7Composer.approvedTo(st, vid, lid, k) // true when stages 0 to k hold the person's approval for this run, brief and input
Exp7Composer.fromRun(value)             // { id, brief, stages }, or FAIL
Exp7Composer.decisions(st)              // { format, approved, asks }, for the shell to keep
Exp7Composer.restore(st, kept)          // true, or FAIL (composer:decisions)
Exp7Composer.act(st, 'composer:brief' | 'composer:approve:K' | 'composer:changes:K')
```

### The art in the atlas repo (1.8.138)

Matthew chose this before Budget (2026-11-29): each layer's art goes to the atlas repo with its view, so another computer
gets the view and its art. Composer 3; the bridge must be composer 3 too (a bridge for composer 2 fails, and the composer
runs without saving on this computer).

- **What the art is.** The Views stage's files (the last stage) are the layer's art: 1 to 32 files, each `.svg`, `.png`,
  `.webp` or `.json`, no name twice. Approving that stage checks them first: no files, or a file of another type, and the
  approval fails with a note that names the file, and nothing changes (`composer:approve`).
- **Where the agent keeps it.** A run's files are in its run folder on the person's computer,
  `~/Exp7/drafts/art/VIEW/LAYER/RUN/` (the view's, the layer's and the run's ids), each listed by its path there. The
  copied prompt says so, and that an art file is at most 2 MiB and is never changed after it is listed.
- **A release.** Approving the Views stage releases its files (`pass(st, vid, lid, { run, files })`): the release is the
  person's own, kept in the browser with the approvals (`exp7-composer-decisions/2`, now `{ format, approved, asks,
  released }`). Kept decisions of `exp7-composer-decisions/1` are not read: the composer says to approve each stage again.
- **The repo file** is `exp7-view/2`: each layer exactly `{ id, name, art }`, `art` the layer's files as `{ name, sha256 }`
  under the same rules as a release. A repo file of `exp7-view/1`, or a layer whose art is not whole, is left out alone
  (no upgrade). The art files themselves are `art/SHA256.EXT` at the top of the atlas repo, one file for each hash, so the
  same art used twice is kept once.
- **What goes.** A layer released here goes with its release. A layer the repo holds and this computer has not released
  keeps the repo's art: its old version runs until a new one is released (before this, a layer whose run started again was
  dropped from the repo until it passed; now it stays as it was). A layer neither released nor in the repo waits for its
  stages. A view not in the repo goes once every layer is released. Once the repo holds a release it is done here, so
  another computer's later release of that layer comes in and is not sent back (a release kept in the browser that the
  repo already holds is done when the repo is read, and the kept decisions are written again after each push); where both released the same layer, this
  computer's is kept, and a layer released here stays when the repo removed it (`merge`'s fourth argument, `keep`).
- **How it is sent.** `toPush` gives each view with `send`, the art files released here that its file names: `{ name,
  sha256, path, from }`. Before writing the view file the shell lists the repo's `art/` folder once, and for each file not
  there reads it from the bridge (`GET /art/VIEW/LAYER/RUN/PATH`), checks its sha256 against the one approved and writes
  it as `art/SHA256.EXT`. A file the repo already holds (an answer other than a write, then found on reading it) counts as
  there. One file that fails stops its view alone: with no bridge on this computer, or GitHub out of reach, the view waits
  and goes on the next sync; a file whose hash is not the one approved, one over 2 MiB or one GitHub refuses leaves the view
  here, said in the note, until what it sends changes. The view file is written only after all its art is in the repo,
  and the note then says which views went.
- **The bridge** (composer 3) gives a run's art files with its code: `GET /art/VIEW/LAYER/RUN/PATH`, the ids as for a
  draft and each part of the path letters, digits, `_`, `.` and `-` (never `.` or `..`), only inside its drafts folder's
  `art` folder (a link out of it is refused) and at most 2 MiB (413). It prints where the art goes when it starts.
- **On screen.** A layer's context view lists its art under "Its art goes to your atlas repo with the view" (released
  here) or "Its art in your atlas repo", each file by its name and the start of its hash.

```js
Exp7Composer.REPO                       // { folder: 'views', art: 'art', format: 'exp7-view/2', MAX_FILE, MAX_ART, TYPES }
Exp7Composer.artWhy(files)              // null when files can be a layer's art, or what is wrong
Exp7Composer.artPath(file)              // 'art/SHA256.EXT'
Exp7Composer.pass(st, vid, lid, art)    // art = { run, files }: true, or FAIL
Exp7Composer.toPush(st)                 // [{ id, file, send: [{ name, sha256, path, from }] }]
Exp7Composer.merge(base, local, remote, keep)
```

### The stage: boxes, live views and the gizmo (1.8.157, composer 4)

Ash's composer on the workflow page had a Photoshop-style layout: a stage with each layer drawn where it sits, a gizmo on
the chosen layer, and a layers list beside it. Matthew (2026-12-02): "the composer given from them had gizmos with actual
views of the layering it was a photoshop esc layout I liked that", "Build it into ours", and of the background "I like
that the background is transparent", "transparent / non-existant". Composer 4 builds that layout into ours; the layers
decisions stand (higher in the list is higher on screen, a new layer goes on top, Add, Remove, Up and Down, edits to an
established view go live at once).

```verse
Layers<public> := module:
    box<public> := struct{x:float, y:float, w:float, h:float, turn:float}
    layer<public> := struct{id:string, name:string, box:box}
    Add<public>(View:string, Id:string, Name:string, X:float, Y:float, W:float, H:float, Turn:float)<transacts><decides>:void = ...
    Place<public>(View:string, Id:string, X:float, Y:float, W:float, H:float, Turn:float)<transacts><decides>:void = ...
Place.Subscribe(PlaceLayer)
```

- **A layer's box** is in the view's own space: `x` and `y` its top-left corner before it is turned, `w` and `h` its size,
  `turn` degrees clockwise about its centre. It is exactly `{ x, y, w, h, turn }`: `x` and `y` within 100000 either way,
  `w` and `h` above 0 and at most 100000, `turn` above -180 and at most 180. The circuit checks it (`Fits`); a box it
  refuses fails alone (`composer:place`), the layer keeps its box, and the composer says "That box was not kept: ...".
  Nothing is implied: a layer with no box, or a box missing a field, fails.
- **Files.** Drafts are `exp7-view-draft/3` and repo files `exp7-view/3`, each layer with its box (`{ id, name, box }`, a
  repo layer `{ id, name, box, art }`). A `/2` file fails with no hint and is left out alone, like any other bad file; the
  agent writes it again. The bridge is for composer 4 and keeps only `exp7-view-draft/3`.
- **A new layer** goes on top and is picked. Its box covers what the view shows (the reach of its layers, unturned); the
  first layer of a view takes 320 by 320 at 0, 0. A reach past the bounds is not cut down: the circuit refuses it.
- **The layers view** is the views, then a stage beside the Layers panel (they stack on a phone). The stage shows the whole
  view shrunk to fit, never grown, and centred, with nothing drawn behind it: what shows is the layers' own art, bottom to
  top. The panel lists the layers top first, each with its live view in a small frame, its name (tap to pick it), Hide or
  Show, Up, Down, Remove and Open. A hidden layer is not drawn and can't be grabbed; from 1.8.193 hiding is saved in the view
  ("Layers that hide or show").
- **The gizmo** is on the picked layer: its box's edge and a handle on each corner (the `Gizmo` component's art in
  `exp7-views`, swappable). Drag inside a layer to move it, a corner to scale it (the opposite corner stays put; Shift frees
  its shape), just outside a corner to turn it (Shift turns in 15 degree steps). A press on another shown layer picks it.
  The release places the box (`Layers.Place`); a release where it started changes nothing; Escape, or the browser taking
  the pointer, ends the drag with the box as it was. On a phone a touch on the stage drags; elsewhere the page pans.
- **On an established view** a new box goes live at once, like a removed or reordered layer.
- **A layer's live view** is its art pack: one `.json` file (`exp7-art-pack/1`) among its art, with a piece for component
  `Layer`, slot `layer.art`, variant `layer`, state `idle`, drawn in the layer's box and turned with it (rectangles become
  paths, borders strokes, gradients take the turn). Which files: those released here, else the repo's, else those of the
  latest stage of its run that made files. The shell reads the pack through the bridge or from the atlas repo and checks its
  sha256 first. Each layer's live view is its own fail point (`composer:art:VIEW:LAYER`): one with no pack, two packs, a
  pack with no such piece or one that could not be read shows nothing, and its row says why ("No live view: ..."). The
  gizmo (`composer.gizmo`) and each frame (`composer.thumb`) fail alone too: the layers still show.
- **Merge** works per field: a box moved on one side and a name changed on the other are both taken; where both changed
  the same field, this computer's is kept.
- **The prompt** tells the agent the box rules and the live view: one `.json` art pack with that piece, its items in the
  piece's viewBox, and no background.
- Not built: skewing, distorting or perspective, moving the turn's pivot, locking a layer.

### Depths, removing views, x and y, and the grid (1.8.161, composer 6)

Matthew, 2026-12-05: "I should be able to remove views, there needs to be a positioning grid too, and a way on the layer
to enter in it's x, y. Make layers on the same depth". "Same depth" is read as several layers sharing one place in the
stack, side by side, the way canvas slots share a ZOrder: they are drawn at the same height, so they must not overlap. The
layers decisions stand (higher in the list is higher on screen, a new layer goes on top, Add, Remove, Up and Down, edits to
an established view go live at once).

```verse
Layers<public> := module:
    layer<public> := struct{id:string, name:string, box:box, depth:int}
    RemoveView<public>(View:string)<transacts><decides>:void = ...
    Join<public>(View:string, Id:string)<transacts><decides>:void = ...
RemoveView.Subscribe(DropView)
Join.Subscribe(JoinLayer)
```

- **A layer's depth** is a whole number, 1 at the bottom. A view's depths are 1 to K with none missing, and its layers are
  listed highest depth first (top first, as before); layers on one depth keep their order in the list. The circuit keeps it
  so after every change (`Settle`). A new layer goes on top on a depth of its own.
- **Layers on one depth never overlap.** Their turned boxes may touch. The circuit has no sine or cosine, so the composer
  checks this before it fires `Place` or `Join`, and again when it reads a draft or a repo file or joins both sides' changes;
  a layer that would overlap one on its depth fails alone and says which ("it would overlap C, which is on that depth").
- **Up and Down** move a layer to a depth of its own: from a shared depth to one just above or below it, and from a depth of
  its own past the next depth. They fail only for a layer alone at the top or the bottom (those buttons can't be pressed).
  **Join above** puts the layer on the depth above, beside the layers there, and fails when there is none.
- **Each row** says "Depth N of K", and who shares it ("beside B"). The layer's context view says its depth too.
- **Removing a view** takes two presses: Remove view, then Remove it (or Keep it), which says what goes. It fires
  `Layers.RemoveView`, and the composer forgets the view's runs, approvals, asks, releases and hidden layers. The shell
  deletes its draft through the bridge (`DELETE /drafts/ID`) and its file in the atlas repo; while the composer is open a
  removed view's draft or repo file is never taken back, and its id is never reused. If the page reloads before a delete
  lands, the view comes back from that file.
- **x and y.** The picked layer shows X and Y fields and Move (Enter in either works too): its top-left corner before it
  turns, in view pixels, as plain numbers ("120", "-40.5"). Its size and turn stay. A number out of bounds, or a place where
  it would overlap a layer on its depth, fails alone and says why. Picking or dragging a layer fills the fields with where
  it is.
- **The positioning grid.** Type a step (1 to 10000 view pixels, 20 to start) and Show grid. The stage draws a line at
  each whole number of steps from the view's origin, never closer than 8 screen pixels (every few steps instead), with the
  `Gizmo` component's `gizmo.grid` piece (variant `line`, swappable). While it shows, a move puts the layer's corner on the
  grid and a scale keeps its width and height whole steps, at least one. The grid is the composer's own, not saved, and its
  own fail point (`composer.grid`): with no grid art the layers and the gizmo still show.
- **Files.** Drafts are `exp7-view-draft/4` and repo files `exp7-view/4`, each layer `{ id, name, box, depth }` (a repo
  layer `{ id, name, box, depth, art }`). A `/3` file fails with no hint and is left out alone; the agent writes it again from
  the composer 6 prompt. The bridge is for composer 6, keeps only `exp7-view-draft/4`, and deletes a draft on
  `DELETE /drafts/ID`.
- **Merge** keeps which layers share a depth from the side that changed it (this computer's when both did): two layers next
  to each other in the joined order share a depth when that side has them on one, and the depths are then counted from the
  bottom. Two layers that would overlap on one depth fail the join.
- **The prompt** (step 4) tells the agent about depths, that layers on one depth never overlap, and that a removed view's
  draft is never written again.

### The stage stays put, and the grid draws whole cells (1.8.162)

Matthew, 2026-12-05: "moving the layer with the mouse is possible but it jumps back to center after the translation, also the
top most and left most column/row is cut half way".

- The stage keeps the window of view space it last showed (`kept`, `fitWin`). While the view is the same and every layer
  stays inside that window, the next layout frames it the same way, so a layer dropped after a drag stays where it was let
  go. Before 1.8.162 every layout framed the layers to fit and centred them again, so after a drop the whole scene slid back
  to the centre. A layer that leaves the window (dragged, typed or placed past its edge), or another view, frames the stage
  to fit again; the stage's height follows the kept window, so it does not change under the drag either.
- The positioning grid draws whole cells only. Its lines are the grid's lines that fit in the stage whole, and each runs from
  the first line across to the last, so no row or column at an edge is cut part way. A stage too small for one whole cell
  draws no lines. Drafts and repo files are unchanged (exp7-view-draft/4, exp7-view/4), composer 6, language 14.

### Move moves the layer, and a drag on the stage never scrolls the page (1.8.163)

Matthew, 2026-12-05, on 1.8.162: "When I drag vertically the scroll jumps then resets the position", "just moving
horizontally it scrolls vertically", "I think the move button moves the grid not the layer", "it should move the layer".

- The views host draws the stage as a drag node with no act (its hit is the stage). Before 1.8.163 the stage had no hit, so
  the scene took a press on it as a press on the page and the page's scroll group panned with the pointer, up and down, while
  the composer moved the layer by the same amount less the scroll, so the layer hardly moved and seemed to snap back. A press
  on the stage is now the composer's alone; a press anywhere else on the page still scrolls it.
- A layer moved past what the stage shows (by Move, a drag or a place) no longer frames the stage on the layers. That kept a
  single layer in the middle and moved the grid under it. The stage's window now grows to take the layer in, with a margin,
  and keeps what it showed, so the layer goes where it was put and the stage only zooms out, or grows taller, as far as it
  must. Another view still frames the stage to fit. Drafts and repo files are unchanged (exp7-view-draft/4, exp7-view/4),
  composer 6, language 14.

### A view saved as an app (1.8.164)

Matthew, 2026-12-06: "next we need to make it so we can save a view as a user app, and also make it so that the platform
apps can be opened and edited in the composer app, then saved as a new user app". This is the first half.

- App records are `exp7-app/2`: a new key, `views`, lists the composer views the app shows. The built-ins (the composer and
  Budget) list none; they draw their own screens. An `exp7-app/1` file fails with no hint and the other apps carry on.
- In the composer, a view that is in the atlas repo (established) has Save as app, with a field for the app's name. It makes
  the record `{ format: 'exp7-app/2', id, name, language, owns: [], using: [], uses: [], views: [VIEW], circuit: '' }`, its id
  the first `appN` the apps folder and the built-ins don't hold (`Exp7Composer.app`), checks it (`Exp7AtlasApps.check`), and
  the shell writes it to `apps/appN.json` in the atlas repo, beside `views/`, then reads the apps folder again. A view that
  isn't in the repo yet, a name that isn't 1 to 60 characters, no GitHub connection, or an apps folder not read yet saves
  nothing, and the composer says why. An empty circuit loads.
- The Apps picker lists each of the person's apps that shows a view, after the built-ins. Opening one shows its name and its
  view as the atlas repo holds it: each layer's live view (its one art pack, read from `art/` and checked against its
  SHA-256), bottom to top, shrunk to fit and centred, with nothing behind it (`Exp7Composer.show`, `viewItems`, `viewArt`,
  `pieceOf`). An app that shows several views has a tab for each. A layer with no live view says why; a view that is gone from
  the repo, or whose file fails, shows nothing and says why. The app's view changes as the repo's file changes.
- Composer 6, language 14, drafts and view files unchanged (exp7-view-draft/4, exp7-view/4).

### Groups of layers (1.8.165, composer 7)

Matthew, 2026-12-06: "Also we need to be able to save groups in a way where we can instance them or simply copy them, we need
a way to group layers", and on what the words mean: "copy would be with the same data and if you change something once it
changes it everywhere because it's the same, instancing would be where it will have it's own data."

- A group is layers saved together in the atlas repo, `groups/GROUP.json` beside `views/`, `exp7-group/1`: exactly
  `{ format, id, name, w, h, layers }`. Its layers are a repo view's (each `{ id, name, box, depth, art }`, 1 to 64, top first,
  depths 1 to K, no two on one depth overlapping), their boxes in the group's own space, `w` by `h`. A group holds art layers
  only. Each group file is its own fail point (`composer:group:GROUP`); one that fails is kept with why.
- A copy of a group is a layer `{ id, name, box, depth, group }`, with no art and no stages: it has the group's data. It
  draws the group's layers in its box (scaled from the group's space, turned with it), so a change to the group's file
  changes every copy of it. A copy of a group that is gone or failed shows nothing and says why. Drafts are
  `exp7-view-draft/5` and repo files `exp7-view/5`; a layer is `{ id, name, box, depth }`, `{ ..., run }` (drafts),
  `{ ..., art }` (repo files) or `{ ..., group }`. A `/4` file fails with no hint.
- An instance of a group is its layers placed in a view as the view's own layers, each with a fresh id, its own data and the
  group's art to start from: changing one changes nothing else, and a change to the group doesn't reach it.
- In the layers view each art layer has Tick. With two or more ticked, Group (with a name of 1 to 60 characters) saves them
  as the next free `groupN` (`Exp7Composer.grouping`): its box is the smallest one holding the layers' turned boxes, and their
  boxes are moved into it. The shell writes the file to the atlas repo, then the circuit's `Group` (`Layers.Gather`) puts one
  copy of it where the layers were (`Exp7Composer.gathered`). Only layers whose art is already in the atlas repo can be
  grouped; a copy can't go in a group. No GitHub connection, or a groups folder not read yet, groups nothing, and the
  composer says why.
- A copy's row reads "A copy of NAME" and has Ungroup instead of Tick; opening it shows its group instead of stages, and a
  brief fails. Ungroup (`Layers.Spread`) puts an instance of the group in the copy's place, where its layers were. The groups
  list under the layers has Place copy (`Layers.Copy`, the event `CopyGroup`: a new copy on top, at the group's size) and
  Place instance (`Layers.Instance`, the event `InstanceGroup`: an instance on top). On an established view each change is
  sent at once; an instance's art is the group's files, already in `art/`.
- A person's app shows copies too: a copy's group's layers are read as `COPY:LAYER` (`viewArt` with the groups), and one
  whose art shows nothing says why.
- Composer 7, the bridge for composer 7 keeps only `exp7-view-draft/5`, language 14.

### Copies and instances of a built-in (1.8.167)

Matthew, 2026-12-06: "make it so that the platform apps can be opened and edited in the composer app, then saved as a new
user app", with copy and instance as he gave them for groups ("copy would be with the same data and if you change something
once it changes it everywhere because it's the same, instancing would be where it will have it's own data"), and, asked what
a new instance of Budget holds: "Copy my entries". This is the first step: making the app. Editing an instance's screens,
circuit and art in the composer comes next.

- App records are `exp7-app/3`: a new key, `base`. A built-in's base and the base of an app that shows views are `null`;
  `exp7-app/1` and `exp7-app/2` files fail with no hint, and the other apps carry on. Apps saved as `exp7-app/2` in 1.8.164
  have to be saved again.
- A base is exactly `{ app, as }`: the built-in that loaded beside it, never itself. A copy (`as: 'copy'`) owns, uses, lists
  and shows nothing and its circuit is empty: it runs the built-in as it ships, on the built-in's own data. An instance
  (`as: 'instance'`) has its own circuit, made from the built-in's, and the parts it owns are parts of its own atlas, so it
  makes no claim on the shared atlas's parts and its circuit loads owning them. Neither shows views. Each rule fails alone in
  `apps:ID`.
- In the composer, Built-in apps (on the Views screen, with or without a view) has a field for the new app's name and, for
  Budget, Make a copy and Make an instance (`Exp7Composer.BASES`, `fromBase`). The record's id is the first free `appN`. An
  instance's record holds Budget's circuit and the parts Budget owns.
- The shell writes `apps/appN.json` to the atlas repo, then reads the apps folder again. Before it does, an instance gets
  its own database on this computer, `exp7-app-appN-v1`, holding a copy of Budget's entries as they are on this computer (its
  atlas and proposals), and its own screens file, `screens/appN.json`, Budget's screens file as this platform ships it. When
  either fails, nothing more is written and the composer says why.
- Apps lists each copy and instance of Budget after the person's other apps. Budget, a copy and each instance all run Budget's
  page in Budget's place, one at a time. The shell tells the page which run it is (`window.Exp7BudgetRun`, `{ app, db, vault }`;
  the page fails to boot without one) and tells `Exp7Journal.run` what the screens and the circuit are: `{ app: 'budget' }`
  for Budget and a copy, `{ app, circuit, screens }` for an instance, its circuit as `Exp7AtlasApps` loaded it and its screens
  file as the atlas repo holds it. Budget and a copy keep `budget-app-v1`, which the vault syncs; an instance's entries stay
  in its own database on this computer and are not synced (on another computer it starts empty). An instance whose screens
  file can't be read, or isn't one, doesn't open and says why.
- Still JavaScript: Budget's facts (what each screen reads) and its page. Budget's art pack is still the built-in's.
- Composer 7, language 14, drafts and view files unchanged.

1.8.167 was checked in Chrome on Matthew's Mac on 2026-12-06, the lean fetched at its commit with its SHA-256 matching,
made-up data only and a stand-in atlas repo in the page. In Budget a made-up activity, "Made-up lunch", was added through
Add to today. The composer's Built-in apps made "Test instance" (apps/app1.json and screens/app1.json) and "Test copy"
(apps/app2.json), and Apps listed both after the built-ins, with an old exp7-app/2 record left out. The instance opened on
its own database, seeded with "Made-up lunch"; "Instance-only snack" added there reached that database only, never
budget-app-v1 or the vault's file in the atlas repo. The copy and Budget opened on budget-app-v1. No failure was recorded
but the old record's. The iframe, the budget-app-v1, exp7-platform-app-v1 and exp7-app-app1-v1 databases and the page's
storage were removed and the tab closed afterwards.

### An instance's circuit and screens, through the agent (1.8.168, composer 8)

Matthew, 2026-12-06: "You should be able to change everything, including the logic of things", and, asked how an
instance's circuit and screens are changed: "Through my agent". An instance is changed the way a view is made: the person
writes a brief, their agent writes the change, the person tries it and approves it, and only then does it go to the atlas
repo. Art comes next.

- **App drafts.** Beside the view drafts the bridge keeps the app drafts, `FOLDER/apps/ID.json`, `exp7-app-draft/1`, exactly
  `{ format, id, name, run }`; `run` is exactly `{ id, brief, from, asked, result }`. The composer writes `id`, `brief` and
  `from` (the instance's circuit and screens file as the atlas repo holds them, `{ circuit, screens }`) when the person
  sends a brief, and `asked` (`null` or `{ round, text }`) when the person asks for changes. The agent writes `result`
  (`null` or `{ round, text, circuit, screens }`): one line on what it did, the whole new circuit and the whole new screens
  file; its `round` is the round of the ask it answers, 0 for the first. Each draft is its own fail point
  (`composer:appdraft:ID`), at most 64. The setup prompt's step 8 tells the agent this.
- **The bridge** (composer 8): `GET /apps` lists the app drafts as `GET /drafts` lists the view drafts, and never with them;
  `GET`/`PUT /apps/ID` reads and writes one (`exp7-app-draft/1` for that id, at most 1 MiB; a view draft is refused there
  and an app draft at `/drafts`); `DELETE /apps/ID` is refused (405): an app draft is not deleted through the bridge.
- **In the composer**, Your instances (on the Views screen) lists each instance of a built-in in the atlas repo with where its
  run stands: no brief yet, waiting on your agent, waiting for your review, the result does not pass its checks, or in your
  atlas repo. Edit opens its app screen: the brief, the agent's line, what the result changes (the circuit's lines put in
  and taken out, each screen and piece added, changed or taken out), and Try it, Approve and Ask for changes.
- **Checks.** A result is checked before it can be tried or approved: its screens file reads (`Exp7Screens.read` against the
  built-in), and its circuit loads as the instance's, its record with the new circuit loaded through `Exp7AtlasApps.load`
  beside the built-ins, with no part of it left out (a circuit that loads only by leaving a broken declaration out fails
  here, since it would run without that part). One that fails says why, and Send this to your agent asks for changes with
  that reason as the ask.
- **Try it** runs the result as the instance, in Budget's place, on a copy of the instance's data made again each time
  (`exp7-app-ID-try-v1`, on this computer). The instance's own data and its files in the atlas repo are not touched.
- **Approve** writes the new screens file to `screens/ID.json`, then the record with the new circuit to `apps/ID.json`
  (a file the repo already holds as it is is not written again), and reads the apps folder again. No approval is kept: a run
  is done when the atlas repo holds its result. When only the screens reach the repo the note says so, and Approve again
  sends the circuit.
- Still JavaScript: Budget's facts (what each screen reads) and its page, so an instance's circuit can change what it saves
  and checks, and its screens how its screens are laid out, but not what a screen reads.
- Composer 8, language 14, view drafts and repo files unchanged.

```js
Exp7Composer.appDraft(st, id)          // the open instance's app draft as the bridge keeps it; fromAppDraft(id, value) the other way
Exp7Composer.appTake(st, got, gone)    // { taken, left }: app drafts read, ids whose files are gone
Exp7Composer.appState(st, id)          // 'none', 'agent', 'review', 'bad' or 'done'
Exp7Composer.checked(st, id)           // null, or why the result fails its checks
Exp7Composer.appTry(st) / appApprove(st) // what Try it runs and Approve sends, or FAIL
```

1.8.168 was checked in Chrome on Matthew's Mac on 2026-12-06, the lean fetched at its commit with its SHA-256 matching,
made-up data only, with a stand-in atlas repo and a stand-in composer 8 bridge in the page. The composer made "Made-up
instance" of Budget, and Edit opened its app screen; a made-up brief typed there and Start wrote the instance's app draft
(waiting on your agent). A result whose circuit ended in a broken line was refused ("its circuit has 1 part that does not
load", with the line), and Send this to your agent wrote that as the ask. A second result, the home legend reworded and a
comment line added to the circuit, passed its checks; Try it opened the instance with the new wording on its own try
database, while the atlas repo's files were unchanged, and Approve wrote screens/app1.json and apps/app1.json. Opened from
Apps, the instance showed the new wording and Budget still showed its own. The iframe, the budget-app-v1,
exp7-platform-app-v1, exp7-app-app1-v1 and exp7-app-app1-try-v1 databases and the page's storage were removed and the tab
closed afterwards.

### An instance's own art (1.8.169, composer 9)

The next step on the build task: "Give an instance its own art in the composer". An instance of Budget has its own art pack,
changed through the person's agent with its circuit and screens, and it draws only its own art: never Budget's in its place.

- **In the atlas repo**, an instance's art is `packs/ID.json`, an `exp7-art-pack/1` pack, the same format as Budget's
  `art-budget-journal` block and a layer's art pack. Make an instance writes it, Budget's art as this platform ships it,
  after `screens/ID.json` and before `apps/ID.json`; when it fails nothing more is written and the note says why.
- **When an instance opens** the shell reads `packs/ID.json` with its screens, and `Exp7Journal.run` takes
  `{ app, circuit, screens, art }` (exactly; `art` is the pack, or `null` when there is no file there). The pack is loaded and
  assigned to Budget's screens (`Exp7Art.assign('budget', …)` over the components `Exp7Apps.pack('budget')` names): a piece
  that fails its check is left out (`art.load`) and each slot it leaves undrawn fails alone when drawn (`art.assign`, then
  `art.draw`). With no art of its own (`null`, a file that can't be read, or one that is not a pack) the instance has no
  pack at all (`Exp7Art.drop`), recorded as `ART_MISSING` in context `art.run:ID`: each draw fails alone and the rest of
  the app carries on. Budget's own run assigns its block again, so Budget never draws an instance's art either.
- **An instance made before 1.8.169** has no `packs/ID.json`: it opens drawing no art, with no hint and no migration. Its app
  screen in the composer says it has no art there and that a brief to the agent can make it.
- **App drafts** are `exp7-app-draft/2` (a `/1` draft fails with no hint, and the bridge refuses it): `from` is exactly
  `{ circuit, screens, art }`, `art` the pack the repo holds or `null`; `result` is exactly
  `{ round, text, circuit, screens, art }`, `art` always the whole pack. When `from.art` is `null` the agent makes the whole
  pack. Budget's circuit, screens and art, from and result, come to about 420 KB, inside a draft's 1 MiB. The setup
  prompt's step 8 says this.
- **Checks.** A result's art must pass before it can be tried or approved (`Exp7Composer.packWhy`): it is an
  `exp7-art-pack/1` pack, every piece passes its check (none left out by `Exp7Art.load`), and it draws every slot, variant
  and state of every component Budget's pack covers (`Exp7Art.gaps`, which records nothing). Art with a piece that does not
  load or a slot left undrawn would draw with those parts missing, so it is refused, says why, and Send this to your agent
  sends the reason.
- **What it changes** gains a line on the art, counted by piece (a piece is its component and slot): pieces added, changed
  and taken out; new art when the repo had none; or unchanged. A result is done only when the repo holds its art too.
- **Try it** runs the result's art with its circuit and screens on the try database; **Approve** writes `screens/ID.json`,
  then `packs/ID.json`, then `apps/ID.json`, each only when it differs from what the repo holds; when one fails the note
  says what reached the repo and Approve again sends the rest.
- **Deleting an app of your own** (Matthew 2026-12-06: "we also need a way to delete these user apps"). The composer's
  Your instances is now **Your apps**: every copy, instance and app made from views in the atlas repo, each with its kind
  and **Delete** (an instance also with where its run stands and Edit). Delete asks first, saying what goes and that it
  can't be undone, with **Delete it** and **Keep it**. Delete it deletes, in order: an instance's `screens/ID.json` and
  `packs/ID.json`, then `apps/ID.json` (a file already gone counts as gone); when one fails nothing after it runs and the note
  says what is left. Then, for an instance, its databases on this computer (`exp7-app-ID-v1` and its try database) and its
  app draft through the bridge, when one is connected (the bridge now takes `DELETE /apps/ID`). A copy or an app made from
  views is its app record alone: Budget's entries and the views stay. A draft the bridge holds while it is not connected
  stays in its apps folder.
- Composer 9 (the bridge for composer 8 is out of date: the composer shows the new prompt), language 14, view drafts and
  repo files unchanged, app records still `exp7-app/3`. Budget's facts and page are still JavaScript.

```js
Exp7Journal.run({ app, circuit, screens, art })   // an instance's run: art the pack from packs/ID.json, or null
Exp7Art.drop(app)                                 // the app has no pack: each draw fails alone (ART_MISSING)
Exp7Art.gaps(pack, components)                    // each slot, variant and state the pack does not draw, recording nothing
Exp7Apps.pack(id)                                 // { block, components }: the pack a defined app is drawn from
Exp7Composer.packWhy(base, art)                   // null, or why art is not a whole pack for an instance of base
Exp7Composer.artChanges(from, to)                 // the art's line in what a result changes
Exp7Composer.yours(st, [{ id, name, kind }])      // Your apps: kind 'copy', 'instance' or 'views'
Exp7Composer.appGone(st, id)                      // the app's files are gone: forget it, its run and its app screen
```

Checked in Chrome on Matthew's Mac (2026-12-06) with made-up data, a stand-in atlas repo and a stand-in bridge: a new
instance wrote `screens/app1.json`, `packs/app1.json` and `apps/app1.json` and opened drawing its own art with no
`ART_MISSING`; with its `packs/app1.json` gone it opened drawing no art, each draw failing alone (`art.run:app1`, then each
slot), and Budget opened again drawing its own. Your apps listed the instance and a copy with their kinds; Delete asked
first, Keep it left the app, and Delete it removed the copy's record, then the instance's screens, art and record, its
database on this computer and its draft through the bridge. A new instance made after took the same id with no old draft.
The page was cleaned up after (its databases, local storage and tab).

### An app's layout: its sections as layers (1.8.170)

Matthew, 2026-12-06: "Whether making a copy or instance in the composer the app itself will show as a view, and get the full
treatment of the layers ..etc, everything can be edited as layers ..etc". Asked whether editing one copy's layers should change
that copy alone: "it should change every copy of budget". Asked how Budget's sections should move: "Free boxes".

- **The layout is a composer view** in the person's atlas repo: `views/budget.json` is the layout of every copy of Budget,
  `views/ID.json` an instance's own. Budget itself has none and runs its column as it ships. The view's layers are the app's
  **sections** (Home's views: page, calendar, agenda, plan and links), each a layer `{ id, name, box, depth, section }`
  (`exp7-view/5`, drafts `exp7-view-draft/5`; no new format): `section` names the view in the app's screens file, once per
  view. A section has no art and no stages, like a copy of a group, so the view is established as made and goes to the
  atlas repo at once; every move, resize, turn, Up, Down and Remove goes live the same way.
- **Your apps** has **Layout** for a copy and an instance. When the view is not in the atlas yet it is made from the app as
  it ships: each section where Budget's column puts it at the least column width (`columnMin`, 390), today, on this
  computer's entries (Budget's for a copy, the instance's own), bottom first at depths 1 to 5. The circuit's new shared
  `Layers.AddApp(View, Name, Ks)` makes it (the `AppView` event), refusing a view that is there, more than 64 views or layers,
  a layer that is not named, does not fit, is in a group or is not a section. `Layers.Add` and the group functions refuse
  sections. Layout again opens the view.
- **The layers view of an app's layout** is titled Sections. Its rows have no Tick, and it has no Add layer, Save as app or
  groups; the composer refuses each (`composer:add`, `tick`, `groupcopy`, `groupinst`) and says why. From 1.8.171 each row has
  Open (below). From 1.8.172 it is titled Layers and has Add layer (below).
- **Free boxes.** `Exp7Screens.lay(..., boxes)` lays each view out in its own box when boxes are given
  (`{ width, sections: { name: { box, depth } } }`, the layout's boxes at `width` = `columnMin`): the boxes scale with the
  column (`k = colW / width`), each view is laid out at its box's width or at the column's width when its box is narrower,
  shrunk to fit its box, wide and high, when it is bigger (never grown), centred across the box and turned about its centre.
  A view with no box is left out, with nothing recorded. The views are drawn by depth, lowest first. The page is the lowest
  box's bottom plus `viewPad`. `xf[name]` is each view's affine map to the page, which the page draws with
  (`scene.setGroupPose`) and hits through.
- **Any turn draws** (1.8.175). The lean ships the renderer that turns any group, child groups and their clips included (exp7-jrender,
  projective groups), so a section turned any way draws, on Home and on the composer's stage, and its taps follow the turn.
  `JRViews.poseView` fails a section alone (`COMPONENT_INVALID`, contexts `home.section:NAME` and `composer.sections`) only for
  a place the renderer refuses, one that is not finite; the rest draws. Before 1.8.175 any turn but a half turn failed there.
- **When a copy or an instance opens**, the shell reads its layout and `Exp7Journal.run` takes
  `{ app: 'budget', layout }` or `{ app, circuit, screens, art, layout }` (exactly). A layout file that is not there is
  `null`: the column. One that can't be read, or is not a view of the app's sections, fails alone (recorded, context
  `layout.read:ID`) and the app opens as if it had none; `run` itself refuses a layout that is not one. A run with no layout
  key fails with no hint.
- **A layout change reaches an open copy or instance** (1.8.175). The budget slot keeps the app it ran mounted, and opening
  it again only shows it. When the view that lays it out changes (`views/budget.json` for a copy, `views/ID.json` for an
  instance or its trial), pushed from the composer, removed, or read changed from the atlas repo, the mounted run is stale: its
  data is saved, and it is mounted again at once when it is the app showing, else when it is next opened. A change to any
  other view leaves it as it is, and Budget runs as it ships whatever `views/budget.json` says. Before 1.8.175 a copy reopened
  from its tile kept the layout it mounted with until the page was reloaded.
- **On the composer's stage** each section is drawn live under the composer's page from the app itself
  (`Exp7Journal.preview`, the same layout the page makes), turned with its box. While a section is dragged it is shown shrunk
  into its moving box; on the drop the app lays it out again. What fails is recorded (context `composer.sections`) and the
  stage shows the layers without their sections. The views host draws scenes under its document (`View.setUnder`), moved with
  its scroll (`View.followScroll`).
- **Deleting an instance** now deletes its `views/ID.json` first and takes its layout out of the composer (closed if it was
  open). Deleting a copy leaves `views/budget.json`, which the other copies share. A new copy or instance never takes the id of
  a view in the composer, so an instance's layout never meets a view of the same name.
- Composer 9 (the bridge is unchanged), language 14. Budget's facts and page are still JavaScript; a section's own parts as
  layers, and art layers in an app's layout, come later.

```js
Exp7Journal.run({ app: 'budget', layout })            // layout: the views/budget.json view, or null
Exp7Journal.preview({ atlas, file, sections, hostW, day }) // Promise: Home laid out away from its page, or FAIL
Exp7Screens.lay(app, file, route, scope, fmt, S, colW, padX, boxes) // { Ls, positions, xf, order, H }
Exp7Composer.layout(st, vid, name, sections)         // open the app's layout view, made from sections when it is not there
Exp7Composer.onStage(st)                             // what the shell draws under the stage of an app's layout, or null
```

### A section opened from an app's layout (1.8.171, composer 10)

Matthew, 2026-12-06: "There needs to be a open button for each of the layers of the copy or instance when editing the
layout", and "There logic will also be part of the prompt".

- **Open** is on every section of an app's layout, a copy's and an instance's. It opens the section's page (the composer's
  `layer` route): what the section is and what it does, its part of the app's screens file (the view in
  `screens.home.views` whose name is the section's id) and the acts its parts fire (`budget:pickday:` for the calendar,
  `add:item` for the agenda, `nav:cash` and `nav:ledger` for the links; the plan fires none of its own, and the page's acts
  come from its data).
- **In an instance's layout** the page takes a brief. It starts the instance's run, the same run the app screen starts, with
  the section in it, and opens the app screen, which says the brief is for that section. The app draft is
  **`exp7-app-draft/3`**: the run is exactly `{ id, brief, section, from, asked, result }`, `section` null (a brief for the
  whole instance) or exactly `{ id, name, part, acts }`, `part` the section as `from.screens` holds it. So the section's logic
  is in what the agent reads, beside the whole circuit, screens file and art pack. The agent changes the section wherever it
  lives and leaves the other sections and the layout as they are; the person tries it and approves it as for any change to
  the instance. A `/2` draft fails with no hint and is left out.
- **A copy's section page takes no brief.** A copy runs Budget as it ships, so its logic and screens are Budget's own and the
  same for every copy; the page says so and that an instance is the way to change them. A brief there fails alone.
- A section the instance's screens file no longer has says so on its page, with nothing recorded, and its brief fails alone
  (`its screens file has no section NAME`).
- Budget's facts, and the way its acts reach its circuit, are still JavaScript, so the agent gets the whole circuit with the
  section rather than a circuit cut to the section. Composer 10: the bridge script is for composer 10 and takes
  `exp7-app-draft/3`, so an older bridge brings the setup prompt back. Language 14, no Rust change.

```js
Exp7Composer.act(st, 'composer:open:SECTION')        // the section's page, in a copy's or an instance's layout
Exp7Composer.act(st, 'composer:brief')               // on an instance's section: its run, with { id, name, part, acts }
```

### Art layers of your own in an app's layout (1.8.172, composer 10)

Matthew, 2026-12-06, of an app's layout in the composer: "it's missing the add layer button and title".

- **The layers view of an app's layout** is titled Layers, like any view, with a line saying its sections are drawn live and
  the layers added are the person's own art, and it has New layer name and **Add layer**. A layer added there goes on top of
  the sections at a depth of its own and is an art layer like any other: Open, a brief, the stages, approval, release. Its
  row has no Tick: an app's layout never holds a group (`composer:tick` on it, `groupcopy` and `groupinst` are refused and
  say why). Save as app stays off an app's layout.
- **To the atlas repo.** The layer goes into the layout's file (`views/budget.json` for every copy, `views/ID.json` for an
  instance) as `{ id, name, box, depth, art }` once its art is released, as an art layer goes into any view; until then the
  layout goes without it and its depth's place is settled away.
- **In the composer** the shell draws it under the stage with the sections, by depth: `Exp7Composer.onStage(st)` also gives
  `layers`, each art layer of the layout bottom first with `{ id, box, kept, depth, hidden, key, piece }` once its live view is
  read (one with no live view yet, or one that failed, is not in it and shows nothing). The stage itself draws only the
  gizmo and the grid over an app's layout.
- **When the app runs** it draws the layer the same way. The shell reads each art layer's art pack from the atlas repo by its
  sha256 (`readLayout(id)` gives `{ layout, packs }`), and `Exp7Journal.run` takes `packs`: the run is exactly
  `{ app: 'budget', layout, packs }` or an instance's `{ app, circuit, screens, art, layout, packs }`, `packs` by layer id,
  each `{ value }` (the pack's JSON) or `{ why }`, `{}` with no layout; none is implied. Each art layer is its own fail point
  (`budget.layer:APP:ID`): a pack that is not there, was not read or has no `Layer` / `layer.art` piece, and a copy of a
  group in a layout, fail alone, recorded, and the rest of the layout runs.
- **Free boxes** are `{ width, sections, layers }`: `layers` is the art layers by id, `{ box, depth, piece }` (`{}` for none,
  never implied). `Exp7Screens.lay` draws each as a view of its own, `layer:ID`, its art fitted to its box (a loop at its
  still phase), by depth among the sections; one whose art does not draw fails alone (`screens.layer:APP:ID`) and is left
  out. `Exp7Journal.preview` takes `layers` beside `sections` for the composer.
- Composer 10 still: nothing the bridge or the agent reads changed. Language 14, no Rust change.

### Text alignment and the props a component takes (1.8.176)

Matthew's agent put `align: center` on a Note in an instance's screens; the file read and the Note stayed at the start, with
nothing recorded. Now Note, Heading and Title take `align` (start, center or end, start when none) within their own boxes,
every component lists the props it takes, and a part with any other prop fails. In an app's layout (free boxes) the section it
is in fails alone (`screens.view:APP:NAME`) and the other sections draw where they were. The composer's prompt lists each
component's props (step 10), and the composer refuses an agent's screens that have a prop a component does not take before
they can be tried. The details are in `docs/design-system.md` section 6.5. Composer 10 (the bridge is unchanged), language
14, no Rust change. Budget's facts and page are still JavaScript.

### A screen's facts from the app's circuit (1.8.178)

Matthew, 2026-12-13, "keep going", toward his first goal: the composer able to make Budget. Until now every screen's facts,
what it reads from the atlas, were worked out by Budget's JavaScript, so an agent could change how a screen looks but not
what it knows. From 1.8.178 a screen can take its facts from the app's own circuit:

- **`{ parts, facts }`.** A one-column screen in an `exp7-screens/1` file may be `{ parts, facts }`, `facts` exactly
  `{ fn, args }`. `fn` names a function of the app's circuit (`Name` or `Module.Name`); `args` gives each of its parameters a
  value, worked out in the screen's scope as any value is (`{ "$": "ui.entry" }`, or a plain value). Anything else fails
  when the file is read (`APP_INVALID`, `facts is exactly { fn, args }` and the like). A screen of views (Home) can't take
  facts yet.
- **The record joins the scope.** `Exp7Screens.facts` calls `fn` once, through `Exp7Lang.score` with the atlas, and the
  record it gives back joins the scope, so the screen's parts read its fields by name. Strict fail and carry on, the screen
  alone: an arg whose path is not there (`DATA_MISSING`), a function that fails or gives something that is not a record
  (`CIRCUIT_FAILED`, `F gave 3, not a record of facts`), or a record with a name the scope already has (`APP_INVALID`,
  `F gives n, which the screen has already`: facts add to what the app gives, never take its place).
- **Budget's day actions screen.** Its marks (whether the item is one of a set of choices, the preferred one, unavailable)
  are now `Budget.Marks(Item)<reads>`, a function in Budget's circuit, and the screen reads `marked`, `pref` and `off`.
  The JavaScript that worked them out for this screen is gone. Budget.Marks matches the circuit's own Prefer and Unavailable:
  a choice is a member written `item:ID`; the JavaScript also took a bare id, which Prefer and Unavailable never did. An
  item that does not fit Budget's item (for example `alts: null`, since null fits no option, or a requirement saved as a
  list) is not there to the circuit, so it shows no marks, as Prefer already could not prefer it.
- **The composer checks the calls.** Before an agent's result can be tried, `Exp7Screens.callsWhy` checks each screen's
  facts against the result's circuit: a function it does not have, one that is not `<computes>` or `<reads>`, or other args
  than it takes is refused with where, for example `its screens: screen day-actions: Budget.Marks takes Item, and its facts
  give Thing`. The prompt's step 11 (Facts) tells the agent all this. Composer 10 (the bridge is unchanged), language 14,
  no Rust change.
- **No migration.** A copy runs Budget's own screens and circuit, so it has the new facts. An instance made before 1.8.178
  has its own screens file, whose day actions screen still reads `mark`, and its own circuit without Budget.Marks: that
  screen fails alone (`DATA_MISSING`, `mark`) until the instance's screens and circuit are changed through the agent; the
  rest of the instance runs.

The other screens' facts, and Home's, are still JavaScript; they move a few screens at a time.

### The cash list's facts from Budget's circuit (1.8.179)

The second screen whose facts move into Budget's circuit, toward Matthew's first goal (the composer able to make Budget):

- **`Budget.Cash()<reads><decides>`.** It gives `cash`, `{ rows: { cash, owned, unmarked } }`, each a list of
  `{ id, name, amount, asOf }`: the items on the asset board the atlas names (`meta.boardIds.asset`), in the board's order,
  by kind (`assetKind` `"cash"`, `"owned"`, or neither); `asOf` is `""` when the item has none. Budget's cash list screen is
  `{ parts, facts }` with `facts` `{ "fn": "Budget.Cash", "args": {} }`, and its parts read `cash.rows` as before. The
  JavaScript that gave this screen its rows (the journal's cash model) no longer does; the views' own asset board still uses it.
- **What the circuit reads, and nothing else.** An item is listed when the board holds `item:ID`, the item fits Budget's item,
  and it has values with an `amount` (a float). Strict fail and carry on, each item alone: a bare id on the board, an item that
  isn't there or doesn't fit (for example `alts: null`, which older saves wrote, or an amount saved as text), and an item with
  no amount are left out. The JavaScript also read a `cost` when there was no `amount`; Budget's item has no `cost`, so the
  circuit doesn't read one (no fallback).
- **The screen fails alone** (`CIRCUIT_FAILED`) when the atlas names no asset board or the board isn't there.
- **No migration.** A copy runs Budget's own screens and circuit. An instance made before 1.8.179 keeps its own screens file,
  whose cash list has no facts, and the app no longer gives that screen `cash`: its cash list fails alone (`DATA_MISSING`,
  `cash.rows.cash`) until its screens and circuit are changed through the agent.

Composer 10, language 14, no Rust change. Still JavaScript: the monthly, schedule and plan screens' facts, and Home's.

### Only the composer opens (1.8.187)

Matthew, 2026-12-14: "let's first establish that we will pause on the old apps and only keep the composer itself that does
mean all platform apps will disappear from this point on for now, and two we will only work from the composer and try making
a new app only using the composer, improving the composer to be able to do so", then "also remove the other app like the demo
app". The platform now opens the composer and the apps made from views, and nothing else:

- **Paused.** The shell's `PAUSED_APPS` is Budget and Exp7 (the demo). Apps lists neither, nor Budget's copies, instances and
  trials, which run Budget's page. Opening one opens the composer, and mounting one is refused, both recorded
  (`app_boundary`, `paused`). The default app is the composer.
- **No migration.** A saved last app that is paused opens the composer (`last_app`, recorded). Reading it writes nothing;
  the composer, once open, is saved as the last app, as any app is when it opens.
- **Launchers.** A Budget or demo launcher gets no acknowledgement of its launch, so it closes the platform as it closes any
  that does not confirm its limit. The universal launcher and the public viewer are unchanged.
- **No composer, nothing opens.** With no composer shipped and no apps of your own, the open fails, recorded, and Apps shows.
- **The composer.** It offers no built-in to make an app from (`Exp7Composer.BASES` is empty), so Built-in apps, Make a copy
  and Make an instance are gone, and Your apps lists only the apps made from views. Copies and instances made before stay in
  the atlas repo as they are and still load; they are not listed or opened while Budget is paused.
- **Kept, paused.** Budget's and the demo's code, circuits, screens, art and the data on this computer stay as they are, and
  their tests still run. Putting an app back is taking it out of `PAUSED_APPS` (and, for Budget, putting it back in
  `Exp7Composer.BASES`).

Composer 10, language 15, no Rust change. Tests in exp7-jrender `tests/layer-composer.mjs`.

### A person's app runs (1.8.191)

Matthew, 2026-12-14: "only work from the composer and try making a new app only using the composer, improving the composer
to be able to do so", then "The apps you make are only per test and will disappear for each composer improvement, ok now you
can make whatever apps." A small app made in the composer alone (a water counter, on 1.8.187) showed only its art: its circuit
never ran, it kept no data, and it had nothing to read or press. An app of the person's own (made from views, `base` null)
now also has:

- **Its data.** The atlas parts it owns, kept in its own database on this computer (`exp7-app-ID-v1`, key `atlas`), one owner
  per part as before. Its circuit sees exactly that record as the `Atlas`; a part it has never set is not there. No data yet
  is an empty record.
  Since 1.8.200 the record is stored as E7C2 bytes (`Exp7Codec.stored`, `exp7-store/userapp`) and read in any form by its magic
  (`docs/runtime-upgrade.md`, "An app's own data as E7C2, on a kept atlas").
  From 1.8.201 a record holding a whole number past 2^53 is not written either (`DATA_MISSING`, naming where): the circuit never
  makes one (an int past 2^53 - 1 written to the Atlas is a `NUMBER` fault), and its backup does not take one, so a save never
  holds what the circuit and the backup refuse (`docs/runtime-upgrade.md`, "1.8.201").
- **Its screens.** The atlas repo's `screens/ID.json`, an `exp7-screens/1` file whose screens are named by the app's view
  ids, each one column (`{ parts }` or `{ parts, facts }`). A view with no screen shows only its art.
- **Its parts**, from this catalog only (`Exp7Composer.PARTS`), drawn under the view's art:

  | Part | Props | Shows |
  |---|---|---|
  | `Heading` | `text` | a heading; `text` is a string or a number |
  | `Note` | `text` | a line of text; `text` is a string or a number |
  | `Button` | `label`, `fires` | a button; `label` is text, `fires` names an event of the app's circuit, written out |

  `each`, `if` and `use` work as in any screens file. Nothing else does (no gap, no piece of another view, no formatter): a
  file with any other part is not one of an app's screens files (`APP_INVALID`, `screens/ID.json: why`).
- **Buttons fire events.** Pressing a Button fires its event (`Event.Subscribe(Handler)`), with no arguments, on a copy of
  the app's data (`Exp7Lang.propose`). Every op is applied to the copy and the copy is kept, all or nothing. One press at a
  time.

A water counter, all of it (its one view is `view1`):

```
atlas := struct{glasses:?int}
facts := struct{count:int, said:string}
Count()<reads>:int =
  if (G := Atlas.glasses?):
    G
  else:
    0
Facts()<reads>:facts = facts{count := Count(), said := "{Count()} glasses so far"}
AddGlass()<transacts><decides>:void = { set Atlas.glasses = option{Count() + 1} }
Add.Subscribe(AddGlass)
```

```
{"format":"exp7-screens/1","screens":{"view1":{"facts":{"fn":"Facts","args":{}},"parts":[
  {"c":"Heading","key":"t","text":{"$":"said"}},
  {"c":"Button","key":"add","label":"Add a glass","fires":"Add"}]}}}
```

Strict fail and carry on, each its own fail point, all recorded:

- **A screens file that is not one** (`userapp:ID:screens`): the app shows only its art, and a muted line says why its parts
  show nothing. A screens file that cannot be read (no GitHub here, a bad file) does the same. No file at all is no parts.
- **No data** (`userapp:ID:data`, `DATA_MISSING`): its database cannot be opened, or what it holds is not a record. The parts
  show nothing and a muted line says why; nothing is written over.
- **A screen's facts fail** (`userapp:ID:VIEW:facts`): that screen's parts are left out.
- **A part fails** (`userapp:ID:VIEW:KEY`): a path that is not there, a Button whose label is not text, a text that is not
  text or a number. That part is left out alone; nothing is drawn in its place.
- **A press changes nothing** (`userapp:ID:fire:EVENT`, `CIRCUIT_FAILED`) when no handler takes the event, every handler
  fails, or an op does not apply; and (`userapp:ID:keep`, `DATA_MISSING`) when the copy is not kept. A press while another is
  still being kept is refused. Each press is recorded (`userapp_fire`, pass or fail).
- **No migration.** An app saved before 1.8.191 has no screens file and no data: it shows its art, as before.
- **Delete.** Deleting an app made from views also deletes its `screens/ID.json` and its database on this computer; one that
  cannot be deleted is listed as left.

What it does not do yet: the composer does not write an app's circuit or screens. Save as app still writes an empty circuit
and no screens; they are written in the atlas repo (by the agent, in a later release). The test apps that prove this one are
made and removed for the test.

Composer 10, language 15, no Rust change. Tests in exp7-jrender `tests/layer-composer.mjs`.

### Layers that hide or show (1.8.193)

Matthew, 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means we can
have pages where each page is a overlapping layer that just hides or shows, not just layers but groups." Until now Hide was
the composer's own and never saved. Now hidden is part of the view:

- **In the circuit.** `Layers.layer` gains `hidden:?logic`. A shown layer has no `hidden` key; a hidden one has
  `hidden: true`. `Layers.Hide(View, Id)` hides a shown layer and fails for one already hidden; `Layers.Show(View, Id)` shows
  a hidden one and fails for one already shown. Both are events (`Hide.Subscribe(HideLayer)`, `Show.Subscribe(ShowLayer)`).
  `Moved` keeps `hidden`, so Up, Down, Join, Place and grouping keep it.
- **The eye** in the layers view fires Hide or Show for real. It is an edit like any other: a draft goes to the bridge, and
  on an established view it goes live at once (pushed right away). The row's state reads "Hidden: nothing draws it, here, in
  the app or in the viewer".
- **Not layers alone.** Any layer can hide: an art layer, a copy of a group (`group`), a section of an app's layout
  (`section`), and the layers inside a group's file. A hidden copy draws none of its group; a hidden layer inside the group
  is left out of every copy.
- **Nothing draws a hidden layer**: not the composer's stage, not a person's app (`viewItems`, `groupDraw`), not the public
  viewer (`viewerParseView`), and so not the viewer's stored levels of detail either, which are made from what the viewer
  draws.
- **Files.** Drafts and repo files keep `hidden: true` on a hidden layer, after `depth` and before `art`. `hidden` is
  exactly `true` or left out: `false`, `"yes"`, `1` or `null` makes the file fail, left out alone, recorded
  (`layer ID: hidden is true, or left out`). A file saved before 1.8.193 has no `hidden` key, so every layer in it is
  shown. No migration, no new file version, and the bridge is unchanged (composer 10).
- **Merge.** `hidden` is a field like the box: when only one side changed it, that side's wins; when both changed it,
  this computer's wins, as for any field.

What it does not do yet: switching pages while an app runs. Hiding is set in the composer, so an app shows the same layers
every time it opens. Pages that the app's own data hides or shows (a Button that shows one page and hides the others) come
after the composer can write an app's circuit and screens; today Save as app still writes an empty circuit.

Composer 10, language 15, no Rust change. Tests in exp7-jrender `tests/layer-composer.mjs`.

### Your agent writes an app's logic (1.8.194, composer 11)

Matthew, 2026-12-20: "ok make sure your versioning is up to date, then", answering whether the composer should write an
app's logic next. Until now Save as app wrote an empty circuit and no screens, and only an instance of Budget could be
changed through the agent (1.8.168). Now an app made from views can be too:

- **Edit.** Your apps gives an app made from views Edit, with where its run stands. Its app screen takes a brief, as an
  instance's does, and needs the bridge.
- **The app draft** is `exp7-app-draft/4` (`~/Exp7/drafts/apps/ID.json`). Its run's `from` is exactly
  `{ circuit, owns, screens, art }`: the app's circuit, the atlas parts it owns, its screens file (`null` when its atlas
  repo has none yet) and, for an app made from views, art `null` (its art is its views' layers). The agent's `result` is
  exactly `{ round, text, circuit, owns, screens, art }`: the whole circuit, the whole list of parts it owns, the whole
  screens file and art `null`. An instance's draft is the same, with its art pack in `art` (an object, never `null`, in a
  result). An `exp7-app-draft/3` file fails with no hint and is left out alone.
- **Checks** before Try it or Approve, each saying why when it fails: the screens are one of an app's screens files
  (Heading, Note and Button only, "A person's app runs"); the circuit loads as the app's, with the parts in `owns`, with no
  part left out (a `set` on a part it does not own is left out at load, so it fails here); each screen's facts call a
  `<computes>` or `<reads>` function the circuit has, with the args it takes; each Button, in each and if too, fires an
  event a handler of the circuit takes (`Event.Subscribe(Handler)`); and art is `null`.
- **What it changes** is shown against the atlas repo: the circuit's lines, the parts it owns added or taken out, and the
  screens (new, or each screen and piece added, changed or taken out).
- **Try it** opens the app with the change, in its own slot, on a copy of its data (`exp7-app-ID-try-v1`, made again each
  time). A Button pressed there changes and keeps only the copy. Its own data and its files in the atlas repo are not
  touched.
- **Approve** writes `screens/ID.json`, then `apps/ID.json` with the new circuit and `owns` (everything else as the repo
  holds it). A file the repo already holds as it is is not written again. When the record is not written, the note says
  so, and Approve again sends what is left.
- **Delete** also deletes the copy a change was tried on, and the app draft through the bridge.
- **The prompt** (step 8, Apps) tells the agent how an app made from views is written: its circuit, `owns` (every part it
  sets), a screen for each view that shows parts, Heading `{ key, text }`, Note `{ key, text }` and Button
  `{ key, label, fires }`, and art `null`. The bridge is for composer 11: a composer 10 bridge brings the setup prompt back.

What it does not do yet: pages that the app's own data hides or shows while it runs. The agent can now write the circuit
and Buttons that such pages need; hiding a layer from the app's data comes next.

Composer 11, language 15, no Rust change. Tests in exp7-jrender `tests/layer-composer.mjs`.

### Pages: the layers an app's data shows (1.8.195)

Matthew, 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means we can
have pages where each page is a overlapping layer that just hides or shows, not just layers but groups", and 2026-12-20,
"Start it". 1.8.193 saved hiding in the view, set in the composer. Now an app's own data picks which layers show while it
runs:

- **shows.** A screen of an app's screens file (`screens/ID.json`, "A person's app runs") may also have `shows`,
  `{ LAYER: condition }`: LAYER is the id of a layer of that view (an art layer or a copy of a group, so groups are pages
  too), and the condition is one a screen's `if` takes (a path, `not`, `and`, `or`, `eq` or `has`), worked out in the
  screen's scope, its facts included. A screen is `{ parts }`, `{ parts, facts }`, `{ parts, shows }` or
  `{ parts, facts, shows }`; `shows` names at most 64 layers.
- **While the app runs** (and in Try it), each layer `shows` names is drawn when its condition holds and left out when it
  does not, whatever the view's own `hidden` says. A layer it does not name is drawn as the view says.
- **Pages** are overlapping layers: the app keeps which page is open in its data, the screen's facts say it, `shows` names
  each page's layer, and Buttons fire events whose handlers change it. A two-page app, all of it (view `home` has layers
  `one` and `two` in the same place):

```
atlas := struct{page:?int}
facts := struct{page:int}
Page()<reads>:int =
  if (P := Atlas.page?):
    P
  else:
    1
Facts()<reads>:facts = facts{page := Page()}
ToTwo()<transacts><decides>:void = { set Atlas.page = option{2} }
ToOne()<transacts><decides>:void = { set Atlas.page = option{1} }
Next.Subscribe(ToTwo)
Back.Subscribe(ToOne)
```

```
{"format":"exp7-screens/1","pieces":{},"screens":{"home":{"facts":{"fn":"Facts","args":{}},
  "shows":{"one":{"eq":[{"$":"page"},1]},"two":{"eq":[{"$":"page"},2]}},
  "parts":[{"if":{"eq":[{"$":"page"},1]},"then":[{"c":"Button","key":"next","label":"Next page","fires":"Next"}],
            "else":[{"c":"Button","key":"back","label":"Back","fires":"Back"}]}]}}}
```

- **Strict fail and carry on.** `shows` that is not an object of layer ids with conditions fails the screens file alone
  (`APP_INVALID`). A condition that fails (a path that is not there) leaves its layer out, recorded
  (`userapp:ID:VIEW:shows:LAYER`); facts that fail leave every layer `shows` names out, and no part shows. A name the view
  has no layer for is recorded the same way and changes nothing. The other layers and the parts carry on.
- **The composer's checks** (1.8.194's Edit) also refuse a result whose `shows` names a layer the view does not have, or a
  view the composer does not have. The prompt's step 8 tells the agent how to write pages.

Composer 11 (the bridge and drafts are unchanged), language 15, no Rust change. Tests in exp7-jrender
`tests/layer-composer.mjs`.

### A field to type into (1.8.196)

Matthew, 2026-12-20: "Do each one like you did before as a individual test for features for the composer", answering what to
do about the gaps a first piece of Budget showed when it was made in the composer alone (the cash and owned list). The first
gap: an app made from views had nothing to type into, so its Buttons could only add the same thing every time. Now an app
has a fourth part:

| Part | Props | Shows |
|---|---|---|
| `Field` | `label`, `value`, `kind`, `fires`, `arg` | its label and a box to type into; `label` is text, `value` what the box holds when drawn (a string or a number, often from the facts), `kind` is `text`, `number` or `date` (1.8.202) and `arg` names a parameter, both written out, and `fires` names an event of the app's circuit, written out |

- **Enter** in the box fires the Field's event with one argument, `arg`, what was typed: a `text` Field gives it as a
  string, as it is, at most 200 characters; a `number` Field gives a float, from a number written out (`12.50`, `-3`;
  spaces round it are dropped). Anything else, as `12a`, `1e3` or nothing, fires nothing: it is recorded
  (`userapp:ID:fire:EVENT`, `userapp_fire` fail) and a muted line under the parts says why
  (`Saved takes a number written out, like 12.50: "12a" is not one`). The line goes once a press or an Enter works.
- **The handler takes it by name.** `Event.Subscribe(Handler)` with a handler that takes exactly that one parameter, a
  `string` for a text Field and a `float` for a number Field, as any event's arguments come by name. A two-field app, all
  of it:

```
atlas := struct{name:?string, saved:?float}
facts := struct{name:string, hello:string, saved:float}
Name()<reads>:string =
  if (N := Atlas.name?):
    N
  else:
    ""
Saved()<reads>:float =
  if (S := Atlas.saved?):
    S
  else:
    0.0
Facts()<reads>:facts = facts{name := Name(), hello := "Hello, {Name()}", saved := Saved()}
SetName(Text:string)<transacts><decides>:void = { set Atlas.name = option{Text} }
SetSaved(Amount:float)<transacts><decides>:void = { set Atlas.saved = option{Amount} }
Named.Subscribe(SetName)
Saving.Subscribe(SetSaved)
```

```
{"format":"exp7-screens/1","pieces":{},"screens":{"home":{"facts":{"fn":"Facts","args":{}},"parts":[
  {"c":"Field","key":"name","label":"Your name","value":{"$":"name"},"kind":"text","fires":"Named","arg":"Text"},
  {"c":"Note","key":"hi","text":{"$":"hello"}},
  {"c":"Field","key":"saved","label":"Saved","value":{"$":"saved"},"kind":"number","fires":"Saving","arg":"Amount"}]}}}
```

- **Strict fail and carry on.** A Field whose `kind` or `arg` is not written out (a path, `"when"`, `"text"` for arg),
  whose `fires` is not, with a prop missing or one it does not take, fails the screens file whole (`APP_INVALID`). A Field
  whose label is empty, whose value is not text or a number (a path that is not there) or holds more than 200 characters is
  left out alone, recorded (`userapp:ID:VIEW:KEY`); the parts beside it show.
- **The composer's checks** (1.8.194's Edit) also refuse a result with a Field whose event no handler takes, or whose
  event has a handler that takes another parameter, more than one, or the value as another type, with where and why
  (`a Field fires Named with Text, and its handler SetName takes Who`). The prompt's step 8 tells the agent how a Field is
  written.
- **Buttons are unchanged**: they still fire with no arguments. Passing what was typed, or which row was pressed, from a
  Button is a later test of its own.

Composer 11 (the bridge and drafts are unchanged), language 15, no Rust change. Tests in exp7-jrender
`tests/layer-composer.mjs`.

### Buttons that pass values (1.8.197)

The second gap the cash and owned list made in the composer showed (Matthew, 2026-12-20: "Do each one like you did before as a
individual test for features for the composer"): a Button fired its event with no arguments, so it could not send what was
typed into a form, or say which row it was pressed on. Now:

- **`with`.** A Button may have `with`, a list of 1 to 16 `[ARG, value]` pairs. ARG names a parameter of its handler,
  written out; the value is worked out in the Button's scope like any prop (`{ "$": "r.id" }` inside an `each` gives that
  row's id), and must come to a string, a number, `true` or `false`.
- **`takes`.** A Button may have `takes`, a list of 1 to 16 keys of Fields of its screen. Pressing it sends, for each, that
  Field's `arg` what was typed into it, as its kind (a text as it is, a number written out as a float). A Field it takes
  is in that screen once and made by no `each` (inside an `if` is fine). A Field not typed into sends what it shows.
- **A form's boxes.** A Field may leave `fires` out: it is then a box of a form, and Enter does nothing. A Field that fires
  works as in 1.8.196.
- **Pressing it** fires its event with all of them, as one set of arguments, by name. A Button with neither fires with none,
  as before. A taken Field whose text is not its kind, or that is not shown, fires nothing: recorded
  (`userapp:ID:fire:EVENT`) and the line under the parts says why (`Amount takes a number written out, like 12.50: "abc" is
  not one`).

A list with a form and a Remove on each row (its circuit sets `things` and `next`):

```
{"format":"exp7-screens/1","pieces":{},"screens":{"home":{"facts":{"fn":"Facts","args":{}},"parts":[
  {"c":"Field","key":"name","label":"Name","value":"","kind":"text","arg":"Name"},
  {"c":"Field","key":"amount","label":"Amount","value":"","kind":"number","arg":"Amount"},
  {"c":"Button","key":"add","label":"Add","fires":"Add","takes":["name","amount"]},
  {"each":"rows","as":"r","index":"i","parts":[
    {"c":"Note","key":"line","text":{"$":"r.line"}},
    {"c":"Button","key":"remove","label":"Remove","fires":"Remove","with":[["Id",{"$":"r.id"}]]}]}]}}}
```

with `AddThing(Name:string, Amount:float)` subscribed to `Add` and `RemoveThing(Id:int)` to `Remove`.

- **Strict fail and carry on.** `with` that is not a list of `[ARG, value]` pairs, `takes` naming no Field of the screen, a
  Field there twice or made by an `each`, takes in a piece, or an ARG given twice fails the screens file whole
  (`APP_INVALID`). A Button whose `with` comes to something else (a list, a path that is not there) is left out alone,
  recorded (`userapp:ID:VIEW:KEY`).
- **The composer's checks** refuse a result where a Button's or a Field's handlers do not take exactly what it sends, by
  name (`a Button fires Remove with Id, and its handler RemoveThing takes Which`), or take a taken Field's value as another
  type. This now holds for a Button that sends nothing too: its handlers take nothing. The prompt's step 8 tells the agent
  about forms, `with` and `takes`.

Composer 11 (the bridge and drafts are unchanged), language 15, no Rust change. Tests in exp7-jrender
`tests/layer-composer.mjs`.

### Parts placed on the art (1.8.199)

The third gap the cash and owned list made in the composer showed (Matthew, 2026-12-20: "Start gap 3"): an app's parts were
stacked in one column under its view's art, in the platform's own look, so a list could not sit on the page it was drawn
for, and a row could not put its amount at its end. Now:

- **`Line { start, end }`.** A new part: one line, `start` at its start and `end` at its end, each text or a number (a
  name and its amount). One whose start or end is anything else is left out alone, recorded.
- **`on`.** Heading, Note, Line and Button may have `on`, the id of a layer of the view the screen is for, written out. The
  part is then drawn on that layer's box, over its art, and not under the art. The layer may be an art layer or a copy of
  a group. Parts on one layer stack from its top in order, each as tall as its text; they all shrink by one factor so they
  fit the box's height, and each line shrinks again to fit its width. Nothing is grown, cut or wrapped out of the box
  (shrink to fit).
- **A Button on its own layer.** A layer whose only part is a Button is that Button: the whole box is pressed, its label is
  centred in it, and the layer's art is how it looks, so its look is swappable like any art. A Button on a layer with other
  parts is pressed on its own line.
- **`align` and `quiet`.** Heading and Note may have `align`, `"start"`, `"center"` or `"end"`; Note and Line may have
  `quiet`, `true` for muted text (an as-of line). Both are written out, and both work under the art too.
- **Strict fail and carry on.** An `on`, `align` or `quiet` that is not written out as above fails the screens file whole,
  saying why, as any other part does. A part placed on a layer the view does not have, on a turned layer or on a section is
  left out, recorded (`composer.app:ID:on:KEY`), and a muted line under the parts says why (`Note tilted is placed on Tilt,
  which is turned; a part sits only on a layer that is not turned.`). A part on a layer the view or its pages hide is left
  out with it and says nothing, so pages hide their parts too. A Field is never placed: it is drawn under the art.

A cash list on a page (its view has the layers `top`, `rows` and `btn`; its circuit sets `things`):

```
{"format":"exp7-screens/1","pieces":{},"screens":{"cash":{"facts":{"fn":"Facts","args":{}},"parts":[
  {"c":"Heading","key":"title","text":"Cash","on":"top"},
  {"c":"Note","key":"asof","text":"Made-up figures","on":"top","align":"end","quiet":true},
  {"each":"rows","as":"r","parts":[{"c":"Line","key":"row","start":{"$":"r.name"},"end":{"$":"r.amount"},"on":"rows"}]},
  {"c":"Button","key":"add","label":"Add a sample","fires":"Add","on":"btn"},
  {"c":"Line","key":"count","start":"Holdings","end":{"$":"count"},"quiet":true}]}}}
```

Checked in Chrome on Matthew's Mac with a made-up app [MEAS]: the heading and the quiet as-of on the band, each name at the
rows box's start and its amount at its end, twenty rows shrunk to fit the box, Add pressed anywhere on its layer, the
count under the art; approved, at 390 wide, its own data kept across a reopen. A Button's label is drawn in the
platform's ink whatever its art, and a Field is not placed yet; both are noted, not changed.

**A Field on a layer (1.8.200).** Matthew's brief, 2026-12-20: a Field may have `on` too. A layer whose only part is a
Field is that box to type into: the live text field is laid over the whole box, its text sized to it (at most the
platform's field size, shrunk to fit), and it draws no box or border of its own, so the layer's art is how it looks; the
focus ring still shows. On a layer with other parts it is one line of the stack, as tall as a field, shrunk with the rest.
It shows what its value comes to, or its label when that is empty. The same rules hold: a Field on a turned layer, a
section or a layer the view lacks is left out, recorded, with a line saying why, and one on a hidden layer goes with it
(so its live field is not laid). A Field still takes no `align` or `quiet`.

**Changes the size of the change (1.8.201).** Matthew's brief, 2026-12-20: the composer's agent setup prompt asks for a circuit
whose changes stay the size of the change as an app's lists grow. A collection the app adds to and takes from is held as a map
(`[string]T`, keyed by an id) and changed one entry at a time (`set Atlas.items[K] = ...`, `set Atlas.items[K].x += N`,
`set Atlas.items -= array{K}`), or as a list changed with `set Atlas.list += array{...}` and `-= array{...}`; never a whole
collection set again to change one entry (`set Atlas.list = ...`). What a press sends back (its ops) and what the kept atlas takes
in are then the size of the change. Measured in Node on 2,000 entries, one change each [MEAS]:

| One change to 2,000 entries | Ops | Propose (median of 25) |
|---|---:|---:|
| `set Atlas.items[K] = ...` (a map entry) | 71 B | 0.06 ms |
| `set Atlas.list += array{...}` (one more) | 63 B | 1.97 ms |
| `set Atlas.list = Atlas.list + array{...}` (one more, the whole list again) | 60,473 B | 4.92 ms |
| `set Atlas.list = for ...` (one entry changed, the whole list again) | 59,824 B | 6.97 ms |

A list's `+=` keeps its ops small but still checks the whole list (`IN_LIST`), so a map is the first choice. The screens and the
app's save still read the whole data each time; that is not changed.

**Dates (1.8.202).** Matthew, 2026-12-20: "Gap 4, dates", the fourth gap the cash list made in the composer showed (today's
date and a date picker). A day is what the language's `Day[S]` gives (language 15): an int, the days since 1970-01-01 in the
proleptic Gregorian calendar, from 0000-01-01 to 9999-12-31. Nothing in the language changes.

- **A date Field.** A Field's `kind` may be `date`. Its box takes a day written `YYYY-MM-DD` (spaces round it dropped), and
  Enter fires its event with `arg` as that day, an int; its handlers take an `int`, and so does a Button that `takes` it
  (`a date Field gives When as an int, and SetOn takes it as a float` otherwise). Its `value` is a day (an int), a day written
  `YYYY-MM-DD`, or `""` for none yet; the box shows a day as `YYYY-MM-DD`. A value that is none of those (`"tomorrow"`, `1.5`,
  `"2026-02-30"`) leaves the Field out alone, recorded, saying why. Text that is not a real day fires nothing and says why
  (`Paid on takes a day written YYYY-MM-DD, like 2026-12-20: "2026-02-30" is not one`; an empty box, `Paid on has no day yet:
  pick one, or write it YYYY-MM-DD`).
- **Pick a day.** Beside a date Field's box is Pick a day. It opens the month of the day the box holds (or today's month when it
  holds none) under the Field: the month and year, Previous month and Next month, the weekdays, then the days, each a day cell of
  the composer's art pack (`DayCell`, swappable like any art), today and the held day marked. The seven columns share the width
  (bound driven: six weeks at most, shrink to fit). A day pressed is written into the box and closes the month; a Field with an
  event fires it with that day, as Enter would. Pick a day again, or another view, closes it. A date Field placed on a layer
  keeps the layer's art as its box; its Pick a day is a line under the art.
  The held day's check mark is drawn only where it clears its number; in a narrower cell (the month at 390 wide) the
  cell's held art alone shows it (the Chrome check found the mark over the number).
- **today.** Every app made from views has `today` in its scope: the person's own day where they are (their computer's date),
  an int. `{ "$": "today" }` works wherever a value does: a facts arg, a Button's `with`, a date Field's `value`. So a
  screen's facts never give a field named `today` (`Facts gives today, which the screen has already` fails the screen).
- **Formatters.** A value may have `fmt`, one of the app's three day formatters, each taking a day: `day` (`2026-12-20`),
  `longday` (`Sunday, December 20, 2026`) and `shortday` (`Sun, Dec 20`). A value given one that is not a day, or a
  formatter the app does not give, fails its part, recorded; the rest show.
- **What was typed stays.** From 1.8.202 what was typed into a box (or picked) stays there across a draw while its Field shows
  the same value, so a number that was refused can be fixed rather than typed again. A change kept gives each box its value
  again.

A date in a cash list, all made up:

```json
{"format":"exp7-screens/1","pieces":{},"screens":{"cash":{"facts":{"fn":"Facts","args":{"Today":{"$":"today"}}},"parts":[
  {"c":"Field","key":"on","label":"Paid on","value":{"$":"today"},"kind":"date","arg":"On"},
  {"c":"Field","key":"amount","label":"Amount","value":"","kind":"number","arg":"Amount"},
  {"c":"Button","key":"add","label":"Add","fires":"Add","takes":["on","amount"]},
  {"each":"rows","as":"r","parts":[{"c":"Line","key":"row","start":{"$":"r.on","fmt":"shortday"},"end":{"$":"r.amount"}}]}]}}}
```

Out of this release: a circuit that writes a day out in words itself (a year or month built-in, language 16). The formatters
cover showing one.

**Money (1.8.203).** Matthew, 2026-12-20: "Money formatting", a gap the cash list showed (its rows read `42.1`). Every app made
from views has three formatters that take an amount, a number, rounded to the cent:

| `fmt` | 1234.5 | -12.5 | 0 |
|---|---|---|---|
| `money` (Budget's journal look, its screens' formatter of that name) | `1,234.50` | `-12.50` | `0.00` |
| `dollars` | `$1,234.50` | `-$12.50` | `$0.00` |
| `signed` | `+1,234.50` | `-12.50` | `0.00` |

- The cents come from the amount's own 15 digits, so `1.005` is `1.01` and `0.1 + 0.2` is `0.30`; an amount that rounds to no
  cents (`-0.004`) has no minus. Thousands are grouped with commas.
- **Bound:** an amount past 90,000,000,000,000 either way is refused, so every cent shown is exact (a float holds whole cents
  exactly up to there).
- **Strict fail and carry on:** a value given a money formatter that is not a number (text such as `"12"`, nothing, true) or is
  past the bound fails its part alone, recorded, saying why (`the formatter money takes an amount ...`); the parts beside it show.
- The composer's prompt tells the agent to show every amount through one of these, never as the number alone. A number Field's
  box still shows what its value is, as typed.

```json
{"each":"rows","as":"r","parts":[{"c":"Line","key":"row","start":{"$":"r.name"},"end":{"$":"r.amount","fmt":"dollars"}}]}
```

**Budget's data names (1.8.204).** Matthew, 2026-12-20: "Start data names", the last gap the cash list showed: the paused
Budget still claimed `items`, `joys` and `components`, so an app made in the composer could not use Budget's names for its data
(`claims items, which a built-in app owns`).

- **A paused built-in owns nothing.** `Exp7AtlasApps.load({ builtIn, atlas, paused })` takes the ids of the built-in apps the
  platform has paused (the shell's `PAUSED_APPS`, Budget and the old demo). A paused built-in is not loaded and makes no claim, so
  a person's app may own the parts it claimed, one owner each as ever (two of a person's apps claiming `items`: neither owns it).
- **Its id stays the platform's.** A person's app named `budget` is left out (`budget is a built-in app (paused)`), and so,
  alone and saying why, is a copy or an instance of it (`its base budget is paused, so a copy of it opens nowhere until it is
  back`), the use of it by an app that uses it (`uses budget, which is paused`; the app loads without that use) and a listing of
  its functions (`lists /budget/Budget.Rename, but budget is paused`). These could not open while it is paused anyway.
- **The composer's checks** load a result with the same paused apps: the shell tells the composer when it starts
  (`Exp7Composer.pause(PAUSED_APPS)`; the composer on its own pauses nothing). Its prompt says the names are free.
- **When Budget comes back** it claims its parts again, and a person's app claiming one is refused it, as any claim on a
  built-in's part is. An app remade in the composer under Budget's names is what Budget's data moves into (the long goal's next
  steps); moving the data is not part of this release.

**Layers that grow (1.8.205).** Matthew, 2026-12-21: "Do all of them before we try and make our app", after Streaks, a habit
app made in the composer alone, showed seven gaps. The fourth: a list placed on a layer only shrank, every part getting smaller
as rows were added, with no way for the layer to grow.

- **grow.** A screen of an app's screens file may have `grow`, a list of the ids of layers of that view, 1 to 64, each once
  (`"grow": ["rows"]`). It is taken out of the screen before the screen is read, as `shows` is, and a `grow` that is not such a
  list fails the screens file whole, saying why.
- **While the app runs** (and in Try it), each layer in `grow` that has parts on it is as tall as those parts at their own size:
  never shrunk for height, each line still shrinking to fit the layer's width. Its art stretches with it as its fit says. Every
  layer whose top is at or below the grown layer's bottom moves down by what it grew, so the view keeps its order; a layer beside
  it stays where it is. The view is shown as wide as its column and as tall as that makes it, and the page scrolls.
- A layer in `grow` whose parts fit its box does not grow, and a layer not in `grow` shrinks its parts to fit its box as before
  (shrink to fit).
- **Bound.** A grown layer stays within the view's bound (`BOX.max`, 100,000 view pixels). A growth past it fails alone, recorded
  (`composer.app:ID:grow:LAYER`, `BOUNDS_UNSAT`), and that layer is drawn at its own size as if it were not in `grow`.
- **The composer's checks** refuse a result whose `grow` names a layer the view does not have, a section or a turned layer. Its
  prompt says to use `grow` for a layer that holds a list.

```json
{"screens":{"view1":{"grow":["layer1"],"parts":[{"each":"rows","as":"r","parts":[{"c":"Line","key":"row","start":{"$":"r.name"},"end":{"$":"r.streak"},"on":"layer1"}]}]}}}
```

**Room inside a layer (1.8.206).** Matthew, 2026-12-21: "Do all of them before we try and make our app". The second gap Streaks
showed: parts placed on a layer sat flush to its edges, and its art could not say where they should go (the card's rule crossed
the date line, and the streak column touched the paper's edge).

- **room.** A layer's art piece (`Layer` / `layer.art`) may have `room`, `[top, right, bottom, left]` in view pixels, each 0 or
  more: the space the art keeps between the layer's edge and the parts an app places on it (a margin, a band to keep clear of).
  The parts sit in the layer's box less its room. Art is swappable: a pack with other room moves the parts with it.
- A layer that grows (1.8.205) keeps its room: it grows by what its parts need plus its top and bottom room.
- A layer whose art gives no room has its parts on the whole box, as before.
- **Strict fail and carry on.** Room that is not four numbers 0 or more, or that leaves no space in the box, fails alone,
  recorded (`composer.app:ID:room:LAYER`), and that layer's parts sit on the whole box as if its art gave no room.
- The composer's prompt tells the agent to give `room` whenever the art has an edge or a band the parts should not cover.

```json
{"component":"Layer","slot":"layer.art","viewBox":[0,0,320,640],"fit":"stretch","room":[76,24,64,24],"variants":{"layer":{"idle":[]}}}
```

**Buttons that look like buttons (1.8.207).** Matthew, 2026-12-21: "Do all of them before we try and make our app". The third
gap Streaks showed: Buttons placed on a layer among other lines (Done today, Remove) drew as bold text, hard to tell from the
labels round them.

- A Button placed on a layer **among other lines** draws the app's Button art, its face and its shadow, the same look a Button
  has under the art (so it changes with the app's pack, as every part's look does). It is as wide as its label and padding, at
  most the box, centred across it, and as tall as a button with a gap round it; its label is plain text. Only the button is
  pressed, not the whole line.
- A layer whose **only** part is a Button is still that Button: the whole box is pressed and the layer's own art is its look.
- In a layer that shrinks its parts to fit, a Button shrinks with the rest by the same factor; in one that grows (1.8.205) it
  keeps its size.

**A press that did nothing says why (1.8.208).** Matthew, 2026-12-21: "Do all of them before we try and make our app". The fifth
gap Streaks showed: pressing Done today a second time in a day was refused by the circuit and recorded, but the app showed nothing,
so it looked as if the press was lost.

- A press of an app's Button, Enter in its Field, or a day picked for a date Field, that **changes nothing** now says why in
  the muted line under the parts (the line a Field's wrong text already used), named by the part's label:
  `Done today did nothing: its circuit refused it (line 44, col 10: FALSE, the comparison is false).`
- The reasons it gives: each handler that refused the press, as the circuit recorded it (`circuit:NAME:EVENT:LINE`, its line,
  column and fault); no handler taking the event; an op that did not apply; its data not read, or not kept on this computer;
  a press while the last one is still being kept.
- The next press that works clears the line. What a press does, its records and its rollback are unchanged.

**Apps shown full width (1.8.209).** Matthew, 2026-12-21: "Do all of them before we try and make our app". The sixth gap Streaks
showed: the app ran inside the platform's panel with its name twice above it (the app's, then the view's), and at 390 wide its
view was shrunk to about 230 wide by the panel's padding and the stage's margin.

- **Full width.** A person's app, and its Try it, has its stage outside the panel, as wide as the app's column, with no margin
  (the composer's own stage keeps its margin for the gizmo). Its view fills that width when it is wider (shrink to fit, never
  grown) and the stage is as tall as the width makes it, with no cap: the page scrolls.
- Its name and tabs are in a panel above the stage, and what the view says (a layer that shows nothing, a press that did
  nothing, its backup) in a panel below.
- **The name once.** The view's name shows only when it says something: the app's view is gone, or has no layers. Otherwise the
  title and the tabs name it.
- At a phone's width (500 or less) the app's page has no side padding and the shell no side inset while it shows, as Budget's
  journal has. The composer's stage and the public viewer are unchanged.

**Stage files you can open (1.8.210).** Matthew, 2026-12-21: "Do all of them before we try and make our app". The first gap
Streaks showed: each stage listed only its files' names and sha256s, so a stage was approved without seeing the work.

- **Open.** Each file a stage lists has Open. The composer reads it from the bridge (GET /art/VIEW/LAYER/RUN/PATH, the run's
  folder), checks it against the sha256 the stage lists and shows its text under it. One file is open at a time: Close, Back or
  opening another layer closes it.
- **Bound driven.** The first 200 lines show, each cut at 240 characters, with a line under them saying how many lines the file
  has, how many more are not shown and how many were cut.
- **Not text.** A picture (.png, .webp, .jpg, .jpeg, .gif, .avif, .bmp) is not read: it says it is not text.
- **Strict fail.** A file the bridge does not give, whose sha256 differs from the stage's, or that is not UTF-8 text (or holds a
  NUL) fails (`composer:file`) and shows why, and none of it shows. The bridge and the setup prompt are unchanged.

**A setup prompt listing only usable components (1.8.211).** Matthew, 2026-12-21: "Do all of them before we try and make our
app". The seventh gap Streaks showed: the prompt's components list named every component the platform has, the platform's own
(TopBar, AppsPanel, Gizmo and others) among them, which an agent can read as offered.

- **Step 10, for an instance.** It says it is for an instance of a built-in only, and lists the props of the screens components
  alone (`Exp7Components.budget`).
- **The others named.** The other components (those art pack pieces are made for, and the platform's own top bar, Apps picker
  and the composer's gizmo) are named as not parts. An app made from views is sent to step 8, whose five parts are all it has.
- **Strict fail.** A screens file that names one of those components fails the composer's check (`Exp7Screens.propsWhy`) with
  why, so the composer does not offer it.

**Approvals reach the agent by itself (1.8.212).** Matthew, 2026-12-21, while the agent waited after his approval of a
References stage: "I should not need to brief the agent that I approved".

- **--watch.** `python3 ~/Exp7/exp7-bridge.py --watch [--wait SECONDS]` only reads the drafts folder (it runs beside the
  bridge, or beside the editor's bridge) and returns as soon as the drafts leave the agent work: a view run's first stage
  not approved with nothing written (next), a change asked for it (asked), an app run with no result (brief) or an ask
  above its result's round (asked). It prints `{ "waiting": [...] }` and exits 0; after SECONDS (default 540, 1 to 3600)
  with nothing new it prints `{ "waiting": [] }` and exits 3.
- **Told once.** What it told of is kept in `FOLDER/.exp7-watch-seen.json`; what no longer waits is forgotten, so an ask the
  agent has answered is not told again while the draft still holds it, and the same ask made again later is.
- **Strict fail and carry on.** A draft that is not JSON or not a draft is left out alone; a `--wait` out of bounds stops
  with a line saying why.
- The setup prompt tells the agent to run it after it sets a stage or an app result, and again after each return; a stage
  waiting on the agent says the agent picks it up by itself.

**SVG stage files drawn on Open (1.8.213).** Matthew, 2026-12-21: "the svg file attached needs to render when I press open".

- **Drawn by Exp7.** Open on a stage's .svg file reads it from the bridge (checked by sha256, as for any file) and draws it
  in Exp7's own drawing, not as a browser image: its rect (with rx), circle, ellipse, line, polyline, polygon and path
  (every command, arcs as curves) become paths and strokes in its viewBox (or width and height), with fill, stroke,
  stroke-width, stroke-dasharray, opacity, fill-opacity and stroke-opacity (attributes or style) and the transforms of it and
  its groups (translate, scale, rotate, matrix). Colours: #rgb, #rrggbb, rgb() and the basic names.
- **Text** is placed over the picture at its spot, in the composer's own ink and type, its size from font-size and shrunk to
  fit; its colour and font are not kept.
- **Size.** The picture is as wide as the panel lets it be, shrunk to fit and never grown, at most 480 high.
- **Strict fail and carry on.** A file that is not XML with an `<svg>` at its root, or has no size, fails (`composer:file`)
  and says why. Any other element (a gradient, a `<use>`, an image, a filter, a clip) and a paint that is not a plain colour
  is left out alone and named in a line under the picture. Bounds: 4096 elements, 32 deep, 8192 drawn items.

**Markdown drawn on Open (1.8.214).** Matthew, 2026-12-21: "we need to do mark down rendering".

- **Drawn.** Open on a stage's .md file draws it as Markdown: `#` a title, `##` to `######` a heading, paragraphs (lines
  joined), lists (`-`, `*` or `+` with a bullet, a nested item with a dash; `1.` or `1)` numbered), quotes (`>`, muted, in a
  panel), fenced code (```` ``` ````, as code) and, in the text, `**bold**` or `__bold__`, `` `code` `` in the accent ink and
  `[text](address)` as the text and then the address in muted ink (nothing is opened). `\` before a mark keeps it.
- **No italic face.** Exp7 has none, so `*text*` and `_text_` draw upright with their marks taken off. A rule (`---`) is a gap.
- **Strict fail and carry on.** A table, HTML and a picture are left out alone and named in a line under the text with
  their line numbers; the rest draws.
- **Bound driven.** It works on the lines Open already shows (the first 200, 240 characters each), at most 400 blocks,
  and says how many more there are. Other text files (.json, .txt and the rest) still show as text.

**Stages for the whole app (1.8.215).** Matthew, 2026-12-21: "We need stages for the entire app itself alongside they
layers themselves having stages", then "Build both that way".

- **Four stages.** An app run has Plan (what the app does: its screens, the data it keeps and what each press does), Data
  (the parts of the atlas it owns and every field of them), Circuit (its logic, as the result will carry it) and Screens
  (its screens file). The agent writes each as a layer's stage is written (an input sha and a result with text and files,
  in art/APP/app/RUN), and the person approves it or asks for changes on the app screen.
- **The result comes last.** The agent writes the app's result only once all four are approved; a result written earlier
  waits, and Try it has nothing until then. An earlier stage written again takes back its approval and every one after it.
- **The composer's word.** Approvals and a stage's ask are the composer's, kept in the browser (exp7-composer-decisions/3);
  the draft file carries them for the agent (exp7-app-draft/5) and they are never taken from it.
- **Strict fail and carry on.** An exp7-app-draft/4 from composer 11 is not read, and the bridge refuses one. The bridge
  script is composer 12, and --watch tells the agent an app's next stage, a stage ask, then its result.

**A relative artboard (1.8.216).** Matthew, 2026-12-21: "we need a artboard that we can size relatively, the artboard
will always fit within the bounds of the spot where we can place views, where we can place views can snap to the artboard
grid and size will be relative to the artboard", then "Build both that way".

- **One per view, set by a ratio.** A view's artboard is `{ w, h }`, each above 0 and at most 100, at most 10 times as
  tall as it is wide or as wide as it is tall. A new view's is phone portrait, 9:19.5. The layers view offers phone
  portrait, phone landscape (19.5:9), tablet (3:4), desktop (16:9) and square, or a ratio typed as W:H.
- **Relative.** The artboard is 1200 units wide and 1200 x h / w high, with 12 columns of 100 units and square rows. A
  layer's box is in those units from its top-left corner, so every layer is placed and sized relative to the artboard. A
  new ratio keeps each box, so a layer keeps its place and size across the artboard and only the rows change. A new layer
  covers the artboard.
- **Always fits.** The stage, a person's app and the viewer show the whole artboard, shrunk to fit and never grown, and
  any layer placed past it too. The stage no longer keeps the window it showed (1.8.162): the artboard does not move, so a
  dropped layer stays where it was let go.
- **Snaps to its grid.** The artboard's edges always show. Show grid draws its columns and rows (every few where they would
  be closer than 8 screen pixels), and while it shows a move puts a layer's corner on a line and a scale keeps whole columns
  and rows. The grid step field is gone.
- **Strict fail and carry on.** A view's draft is exp7-view-draft/6 and its repo file exp7-view/6, each with its artboard;
  one from composer 12 (no artboard) is not read, and the bridge refuses one. The viewer still reads exp7-view/3 to /5 and
  shows their layers' reach. A group file has no artboard.

### Budget in the app format (1.8.139, phase A7)

Matthew decided in the apps talk (2026-11-29) that Budget and the other built-in apps use the same app format as a
person's apps, under the same owner, sharing and listing rules, and ship from the platform repo. Budget's `exp7-app/1` (since 1.8.164, `exp7-app/2`)
record is the second in the `builtin-apps` block, after the composer's:

- **What it owns:** the atlas parts Budget changes, `items`, `joys` and `components`. A built-in's part stays the
  built-in's, so a person's app that claims one is refused that claim (`APP_INVALID` in `apps:ID:owns:PART`) and its
  sets on it are left out at load (`OWNER`). Reading them still works.
- **What it shares:** its circuit's `Budget` module, with Budget's types (`Budget.item`, a record with a `name`, and
  `Budget.board`, a component with an `items` list of references) and three shared write functions a person's app can
  list:

  | Function | What it does | Fails alone, changing nothing, when |
  |---|---|---|
  | `/budget/Budget.Rename(Item, Name)` | sets the item's `name`; the rest of its record stays | the name is empty or over 60 characters, or the item isn't there |
  | `/budget/Budget.Show(Board, Item)` | adds `item:ID` to a board's or the calendar's `items` | the item isn't there, the component has no `items` list, it is already on it (`IN_LIST`), or the list holds 1000 |
  | `/budget/Budget.Hide(Board, Item)` | takes `item:ID` off that list; the item itself stays | it isn't on the list (`MISSING`) |

- **Using them:** an app lists the functions in `uses`, names Budget in `using`, and its circuit says
  `using { /budget/Budget }` and declares the parts it reaches with Budget's types, as every circuit declares the Atlas
  it touches:

  ```
  using { /budget/Budget }                     # app planner, owns [plans], using [budget],
  plan := struct{n:int}                        #   uses [/budget/Budget.Rename, /budget/Budget.Show]
  atlas := struct{plans:[string]plan, items:[string]Budget.item, components:[string]Budget.board}
  Name(Item:string, Name:string)<transacts><decides>:void = Rename[Item, Name]
  Renamed.Subscribe(Name)
  ```

- **Budget's own screens** make their changes as before, except the flows moved into Budget's circuit. Some of Budget's
  records have fields that are there only sometimes (an activity's time, a repeat's days), which needed option fields
  (1.8.140, phase O1); the move goes one flow at a time (Matthew, 2026-11-30: "Yes, add them next").

### Budget's own flows in its circuit (1.8.141, phase B1; 1.8.142, phase B2; 1.8.143, phase B3; 1.8.144, phase B4; 1.8.145, phase B5; 1.8.146, phase B6; 1.8.147, phase B7; 1.8.148, phase B8; 1.8.149, phase B9; 1.8.150, phase B10; 1.8.151, phase B11; 1.8.152, phase B12; 1.8.153, phase B13; 1.8.154, phase B14; 1.8.155, phase B15; 1.8.156, phase B16)

A flow moved into Budget's circuit works this way: the screen fires an event of Budget's circuit on the saved atlas, the
circuit makes the change or fails, and the screen saves exactly the ops the circuit made, through the views host as
before. Nothing on the screen makes up or fixes a part of the change. `Exp7Journal.budgetChange(atlas, event, args)` does
it, in the `Exp7Fail` context `budget:EVENT`; it loads Budget's circuit once from Budget's own record in the
`builtin-apps` block, calls `Exp7Lang.propose`, and fails (`CIRCUIT_FAILED`) when the circuit refuses the change or makes
an op Budget's store doesn't save (it saves `set`, `drop`, `add` and `remove`). On a fail the screen says "Save was not
accepted." and saves nothing.

The first flow is a **cash or owned entry** (the Add cash screen). Its event is `NewAsset`, whose handler calls a new
shared write function, `/budget/Budget.AddAsset(Item, Name, Kind, Amount, When)`:

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddAsset(Item, Name, Kind, Amount, When)` | a new item `Item` (cash on hand or something owned, worth `Amount` as of the day `When`), with `values` `{type: "asset", assetKind, amount, asOf, date}`, added to the asset board and the calendar the atlas names (`meta.boardIds.asset` and `meta.calId`) | the name is empty or over 60 characters, `Kind` isn't `cash` or `owned`, `Amount` is below 0, `When` isn't 10 characters, `Item` is taken (or there and unfit, `SHAPE`), the atlas names no asset board or calendar, or either has no `items` list (or holds 1000) |

What changed for that screen: the atlas must name its asset board and calendar, or the save fails as a whole (before,
the item was saved off the board). A name over 60 characters now fails. The new item's record has only what the circuit
writes: no `state`, `jreq`, `alts` or `blueprint` keys (Budget's code reads each as missing). `Budget.values` names only
the value fields Budget's circuit writes so far, each an option field, and `Budget.item` has an optional `id`; a
record's other keys are kept and not read.

The second flow is an **activity or cost** (the add an activity screen), with its repeat and time. Its event is
`NewCost`, whose handler calls a new shared write function, `/budget/Budget.AddCost(Item, Name, Amount, When, Repeat, Every, Days, Time)`.
The screen gives the repeat it read from the page: `Repeat` is `""` (none picked), `once`, `every` (with `Every`, the
days apart) or `monthdays` (with `Days`, the days of the month); `Time` is `""` (all day) or `HH:MM`.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddCost(Item, Name, Amount, When, Repeat, Every, Days, Time)` | a new item `Item` (an activity or cost of `Amount` on the day `When`), with `values` `{type: "expense", flow: "out", consume: true, charge: "per", amount: -Amount, date, repeat, every, on, time, allDay}` (each repeat field only when it is given, `allDay` true when there is no time), added to the expense board and the calendar the atlas names (`meta.boardIds.expense` and `meta.calId`) | the name is empty or over 60 characters, `Amount` is below 0, `When` isn't 10 characters, `Repeat` isn't one of the four, `Every` is given without `every` or is below 1 with it, `Days` is given without `monthdays` or is empty with it, a day is outside 1 to 31 or given twice, `Time` isn't `""` or 5 characters, `Item` is taken (or there and unfit, `SHAPE`), the atlas names no expense board or calendar, or either has no `items` list (or holds 1000) |

What changed for that screen, as for the first: the atlas must name its expense board and calendar, or the save fails as
a whole (before, the item was saved off the board), and a name over 60 characters fails. `Budget.values` now names the
repeat fields too, and `on` is a list of days of the month (`?[]int`). An item whose `on` holds anything else, such as an
item that repeats on listed dates (`repeat: "dates"`), doesn't fit, so it is left out of what Budget's circuit reads:
renaming it or showing it through Budget's shared write functions fails alone (fail first and carry on; Budget's own
screens still read and change it as before). `meta.boardIds` now names the asset and expense boards, each an option, so a
cash or owned entry still saves in an atlas with no expense board.

The third flow is **pay** (the add pay screen), with its deductions, repeat and time. Its event is `NewPay`, whose
handler calls a new shared write function, `/budget/Budget.AddPay(Item, Name, Gross, Net, Lines, When, Repeat, Every, Days, Time)`.
The screen still works out take-home pay with Budget's one rule for it (`BudgetRules.takeHome`: each deduction a percent
of gross pay or a fixed amount, each amount rounded to the cent on its own) and gives the circuit gross pay, the
take-home and the deductions takeHome counted, each with its amount (`Budget.line`, `{name, kind, value, amount}`). The
circuit checks each one and that they add up, and saves the deductions without their amounts (`Budget.deduction`,
`{name, kind, value}`). `Repeat`, `Every`, `Days` and `Time` are as for `AddCost`.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddPay(Item, Name, Gross, Net, Lines, When, Repeat, Every, Days, Time)` | a new item `Item` (pay from `Name` on the day `When`), with `values` `{type: "income", flow: "in", charge: "per", amount: Net, date, repeat, every, on, time, allDay, gross: Gross, deductions}` (each repeat field only when it is given), added to the income board and the calendar the atlas names (`meta.boardIds.income` and `meta.calId`) | the name is empty or over 60 characters, `Gross` isn't above 0, `Lines` holds more than 32, a deduction's name is empty or over 60 characters, its kind isn't `percent` or `fixed`, its value is below 0 or (a percent) over 100, its amount is a cent or more from its value (a fixed one) or from that percent of `Gross`, the amounts add up to more than `Gross`, `Net` is a cent or more from `Gross` less the amounts, `When`, `Repeat`, `Every`, `Days` or `Time` is wrong as for `AddCost`, `Item` is taken (or there and unfit, `SHAPE`), the atlas names no income board or calendar, or either has no `items` list (or holds 1000) |

What changed for that screen: only the deductions takeHome counted are saved (before, a deduction takeHome left out for
a missing field was saved as it was typed); the atlas must name its income board and calendar, or the save fails as a
whole (before, the item was saved off the board); a payee's or deduction's name over 60 characters fails; and pay can
have at most 32 deductions. `Budget.values` now names `gross` and `deductions`, and `meta.boardIds` names the income
board, an option, so a cash entry or an activity still saves in an atlas with no income board.

Pay with no deductions found a fault in the language: `Sum` of an empty list gave the int `0`, because the evaluator
sees values and an empty list has none, so `Sum(for (L : Lines) { L.amount }) <= Gross` failed for a `[]float` the
checker had typed. From language 12 the checker marks each `Sum` of a `[]float`, and its sum is the float `0.0` when the
list is empty. The built-in apps' records move to language 12.

The fourth flow is a **debt** (the add debt screen): who it is owed to, what it is for, the balance as of a day, the APR,
the number of payments left and the days between them. Its event is `NewDebt`, whose handler calls a new shared write
function, `/budget/Budget.AddDebt(Item, Creditor, Purpose, Balance, AsOf, Apr, Terms, Every, Payment)`. The screen still
works out the schedule with Budget's one debt rule (`BudgetRules.debtSchedule`: level payments, each period's interest
the APR times the days between payments over 365 of what is still owed, the payment rounded to the cent) and asks for
anything it can't work out before it saves. It gives the circuit the payment it worked out; the circuit works the level
payment out again by the same rule (`Level`, an internal function that multiplies out the periods in a `loop`) and takes
a payment less than a cent from it.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddDebt(Item, Creditor, Purpose, Balance, AsOf, Apr, Terms, Every, Payment)` | a new item `Item` named `Purpose (Creditor)` (a debt of `Balance` as of the day `AsOf`), with `values` `{type: "debt", amount: Balance, asOf, date: AsOf, every, creditor, purpose, apr, terms, payment}`, added to the debt board and the calendar the atlas names (`meta.boardIds.debt` and `meta.calId`) | `Creditor` or `Purpose` is empty or over 60 characters, or the name they make is over 60, `Balance` isn't above 0, `AsOf` isn't 10 characters, `Apr` is below 0 or over 1000, `Terms` is below 1 or over 2400, `Every` is below 1 or over 3660, `Payment` is a cent or more from the level payment, `Item` is taken (or there and unfit, `SHAPE`), the atlas names no debt board or calendar, or either has no `items` list (or holds 1000) |

What changed for that screen: the atlas must name its debt board and calendar, or the save fails as a whole (before, the
debt was saved off the board); a name (what it is for and who it is owed to, together) over 60 characters fails; and the
number of payments and the days between them must be whole numbers, since `Terms` and `Every` are ints (before, 36.5
payments was saved as typed and the schedule counted 36). `Budget.values` now names `creditor`, `purpose`, `apr`,
`terms` and `payment`, and `meta.boardIds` names the debt board, an option, so the other flows still save in an atlas
with no debt board. No change to the language.

The fifth flow is the **schedule editor**, whole (Matthew, 2026-11-30: "Grow the language"). It saves four kinds of
change, each an event with a new shared write function: an item's own schedule (`EditSchedule`), one occurrence of a
repeating item (`EditOccurrence`), this and every later occurrence (`EditFuture`), and, opened with no item, a new cost
(`NewCost`, as the add an activity screen). A repeating item's occurrence changes live in its values as overrides
(`ex`, a map from the occurrence's day to a `Budget.mark`) and phases (`then`, a `Budget.phase` that starts on a later
day and may hold its own `then`), so `Budget.values` names `ex` and `then` too. The screen still finds the occurrence
(`BudgetFlows.entryOn`) and works out what changed; the circuit makes the change.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.EditItem(Item, Name, Amount, When, Repeat, Every, Days, Time)` | the item's name (when it differs), and its charge per occurrence (`Amount`, signed by whether the item is pay or a cost), first day, repeat and time, each field set on its own so the item's other values stay; an item with no values gets them whole; an item with a date that isn't on the calendar the atlas names joins it | the item isn't there, the name is empty or over 60 characters, `Amount` is below 0, `When` isn't a day, the repeat isn't one `AddCost` takes, or the time isn't `HH:MM` or `""` |
| `/budget/Budget.EditOne(Entry, Name, Target, Depth, Key, C)` | the occurrence `Key` in the phase `Depth` steps down (0 is the values) of the item `Target` takes `C` (`Budget.change`: an amount, a time, the time it ends, a day it moves to, or a skip; since 1.8.152 the end and the skip); an override already there takes only those fields; `Entry` takes `Name` | `Key` or a day in `C` isn't a day, the time or end isn't `HH:MM` or `""`, a skip is false or comes with a day to move to, the phase isn't there, or the override or phase it writes over doesn't read in full |
| `/budget/Budget.EditFrom(Entry, Name, Target, Depth, Key, Day, First, Later, KeepNext, C)` | from the occurrence on: when it is the phase's first and doesn't move (`First`), the phase itself takes `C`; otherwise a new phase starts on the day it moves to (or `Day`), cut at `Key`, with `C`'s amount, time and end, and takes along the overrides of the days in `Later` and, when `KeepNext`, the phase that came next; a phase nothing changes stays as it is (1.8.152) | as `EditOne`, `C` skips, or a day in `Later` has no override |

The screen gives `Later` (the days of the phase's overrides after `Key`) and `KeepNext` (whether the next phase starts
after the day the new one does) because the language has no order on text, as Verse has none. Before, the screen saved
these changes as ops it built itself; the circuit's ops were compared with them on 240 occurrence edits and 40 schedule
edits over made-up items, with no difference.

What changed for that screen: an item that repeats on days of the month must name at least one; an item that repeats on
listed dates (`repeat: "dates"`) doesn't fit, as since 1.8.142, so the schedule editor can't change it; an override or phase
that holds a key `Budget.mark` or `Budget.phase` doesn't name, or a value of another type, fails the edit alone (before,
the screen copied it as it was). One case is common: the day record screen saves `was: null` in an override when an
actual cost changed and nothing was planned, and `null` fits no option (language 10), so the schedule editor can't change
that occurrence; the edit fails and saves nothing. The day record screen moved next (1.8.146, below), and no longer saves
`was: null`.

Language 13 grew for this flow:

- **A set goes into a full option.** `set Atlas.items[I].values?.amount = option{A}` sets one field of the option's
  value, and `values?.ex?[K]` one entry of an option's map; an empty option fails alone (`MISSING`). The same works on a
  local `var`. A set place can't end with `?` (`PARSE`): write the whole option, `set X = option{V}`.
- **A struct holds itself through an option field**, so a phase holds its next phase (`then:?phase`). A struct that
  holds itself any other way is still a `TYPE` error.
- **A struct's field may be a kept word**, such as `then`. Kept words are still refused as other names.
- **A whole struct, list or map isn't set over what doesn't read in full**, as for map entries since language 11.
- **An `else` lined up with an outer `if`** goes to that `if`; before, it was a `PARSE` error.

Wrapping a call that can fail in `option{...}` turns its failure into an empty option, as in Verse, and an empty option set
into the Atlas drops the key. So bind a call that can fail first (`X := F[A]`, then `option{X}`), unless an empty option
is what you want.

The sixth flow is the **day record** screen (what happened to an occurrence: as planned, a different cost or not at
all). It saves two kinds of record, each an event with a new shared write function: one occurrence (`RecordDay`) and a
different cost for this and every later occurrence of a repeating item (`RecordFuture`). The screen still finds the
occurrence; the circuit makes the record. No change to the language.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.RecordOne(Target, Depth, Key, Outcome, Amount, At, Note)` | the occurrence `Key` in the phase `Depth` steps down (0 is the values) of the item `Target` is recorded on the day `At`: `actual`, `outcome` (`"done"`, `"changed"` or `"skipped"`) and `at`; not at all also skips it (`skip`) and drops a day it moved to; a different cost sets its `amount` (`Amount`, signed by whether the item is pay or a cost) and, the first time, keeps the planned amount it replaces: `was`, when the occurrence had its own amount, or `unplanned: true`, when the schedule's amount was the planned one; as planned or not at all puts that amount back (`was`) or takes the amount off (`unplanned`); `Note`, when it isn't `""`, is kept as the record's `note` (1.8.152) | `Key` or `At` isn't a day; `Note` is over 500 characters; the outcome is another word; `Amount` isn't 0 with as planned or not at all; the item, its values or the phase isn't there; the override already there doesn't read (`was: null`, or a key a `Budget.mark` doesn't name) |
| `/budget/Budget.RecordFrom(Entry, Target, Depth, Key, Day, First, Later, KeepNext, Amount, At, Note)` | `Budget.EditFrom` with `Amount` from the occurrence on, then the occurrence recorded as a different cost on the day `At`, in the phase that now holds it: its own override when it is the phase's first (`First`), or the new phase's override on `Day`, with `Note` as `RecordOne` keeps it | as `EditFrom`, or `At` isn't a day, or `Note` is over 500 characters |

`Budget.mark` gains `unplanned` (`?logic`). Before, the screen saved `was: null` for a different cost with no planned
amount of its own, and `null` fits no option; such an override saved before still doesn't read (strict fail and carry
on), so recording or changing that occurrence again fails alone and saves nothing, and the rest of the item carries on.
The circuit's records were compared with the screen's old ops (`BudgetFlows.occOps`) on 3,960 records over made-up items
(one record and two on the same occurrence, one occurrence and this and later, over overrides and phases two deep):
each first record was as before with `unplanned` in place of `was: null`, apart from the two changes below.

What changed for that screen:

- **As planned or not at all, for this and future occurrences, records this occurrence only.** Before, it made a new
  phase that changed nothing, and not at all didn't skip the occurrence. Only a different cost changes later
  occurrences.
- **A planned amount stays planned.** An occurrence with its own amount recorded as happening, then as a different cost,
  keeps its own amount as `was`; before, it was lost, so as planned took the amount off.

The seventh flow is **alternatives**: adding an alternative to an item (the new alternative screen) and the marks
preferred and unavailable on a choice (the day item page and the alternatives panel). Each is an event with a new shared
write function. The screen still works out the repeat as for an activity; the circuit makes the change. No change to the
language.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddAlternative(Item, Step, Name, Category, Preferred, Amount, When, Repeat, Every, Days, Time)` (`NewAlternative`) | a new item `Item`, charged the way the item `Step` it replaces is (coming in when `Step`'s flow is `in`, otherwise going out, with `Step`'s type, consume and charge), `Amount` each time from `When` with its repeat and time as `AddCost` has them, on the calendar the atlas names; it joins `Step`'s choices (`alts.members`), or, when `Step` has none yet, they start as `Step` and `Item` under the category `Category`; `Preferred` marks it preferred (`alts.pref`) | the name is empty or over 60 characters, `Amount` is below 0, `When`, the repeat or the time is as `AddCost` refuses, `Item` is taken, `Step` or its values aren't there, `Step` has no choices yet and `Category` is empty or over 60 characters, or `Step` holds 1000 choices |
| `/budget/Budget.Prefer(Cat, Member)` (`PreferChoice`) | the mark preferred on `Member`, one of `Cat`'s choices; on the one that has it, the mark comes off (the key is dropped). A mark only: what is in use stays | `Cat` has no choices, `Member` isn't one of them, or it is marked unavailable and doesn't have the mark |
| `/budget/Budget.Unavailable(Cat, Member)` (`ChoiceUnavailable`) | `Member` marked unavailable (`alts.unavail`), or available again when it is marked; marked unavailable, it loses the mark preferred, and when it is the one picked for `Cat` (`state.userPick`), it stops being picked (each key dropped) | `Cat` has no choices or `Member` isn't one of them |

`Budget.item` names `alts` (`Budget.alts`: `name`, `members`, `pref`, `unavail`) and `state` (`Budget.state`:
`userPick`), each an option. Before, taking a mark off saved `null` (`pref: null`, `userPick: null`), and `null` fits no
option: an item whose choices or state hold it doesn't read, so Budget's circuit leaves it out, and any change to that
item through the circuit (a rename, the schedule editor, a day record, a mark) fails alone and saves nothing; the rest of
the atlas carries on (strict fail and carry on, no migration). A mark taken off now drops its key. The circuit's changes
were compared with the screens' old ops on made-up items: 5,832 new alternatives (to an item coming in or going out, with
or without a type, consume and charge; the first choice or a later one; preferred or not; each repeat and time) and 480
marks (on or off, with or without a preferred, unavailable or picked choice); each was the same, with a dropped key in
place of `null`.

What changed for those screens:

- **An alternative needs the item it replaces.** Before, with none, the new item was saved alone; the item it replaces
  must have its values.
- **A first alternative needs its category named.** Before, with no name, the category took the item's name; the
  category screen asks for one before this screen.
- **A choice marked unavailable can't be marked preferred.** The day item page and the panel never offered it; the
  circuit refuses it too.
- **Taking a mark off drops its key** instead of saving `null`, so the choices still read afterwards.

The eighth flow is **requirements**: adding a requirement to a choice in the alternatives panel, removing one there,
and answering reuse on the requirements review, which copies one choice's requirement for the choice it would switch
to. Each is an event with a new shared write function. The panel still works out the repeat as before; the circuit
makes the change. The language grows to version 14: `set Atlas.<map> -= array{K, ...}` takes entries out of a map on
the Atlas by their keys, saved as `drop` ops. A key that isn't there fails the handler (`DATA_MISSING`), and so does an
entry that doesn't read as the map's type (`DATA_SHAPE`), so nothing is taken out that the circuit can't read.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddRequirement(Item, For, Name, Amount, When, Repeat, Every, Days, Until, Replaces)` (`NewRequirement`) | a new item `Item`, an expense for the choice `For` (`forAlt`): going out, consumed, charged each time, all day, `Amount` each time (0 when none) from `When`, with its repeat and the end date `Until` (`""` for none), `For`'s category, and the requirement it replaces (`replaces`) when `Replaces` names one; on the expense board, the calendar and the plan | the name is empty or over 60 characters, `Amount` is below 0, `When` or `Until` isn't a 10-character date, there is no repeat or the repeat is as `AddCost` refuses, a requirement that happens once has an end date, `Item` is taken, `For` isn't there, `Replaces` names an item that isn't there, or the expense board isn't named or isn't there |
| `/budget/Budget.DropRequirement(Item)` (`RemoveRequirement`) | the requirement leaves every board and calendar that shows it, and the item is taken out of the atlas | `Item` isn't there, has no values, or isn't a requirement (no `forAlt`) |
| `/budget/Budget.CopyRequirement(Item, From, To, Name, When, KeepUntil, Drop)` (`ReuseRequirement`) | a new item `Item`, a copy of `From`'s values for the choice `To` (`copyOf` names `From`), without `From`'s own changes on a day (`ex`), its later phases (`then`) or what it replaced; it starts on `When` (`""` keeps `From`'s date) and keeps `From`'s end date when `KeepUntil`; on the calendar, the board for its type and the plan. `Drop` names an earlier copy taken away first, as `DropRequirement` does (`""` for none). `From` isn't touched | the name is empty or over 60 characters, `When` is neither `""` nor a 10-character date, `Drop` can't be taken away, `Item` is taken, or `From`, its values or `To` aren't there |

The circuit's changes were compared with the panel's old ops put through `syncCalPlanOps`, as the old save was, on
made-up items: 320 new requirements (with or without a category or a requirement it replaces; each repeat, end date and
cost), 10 removals (on none, some or all of the boards) and 270 reuses (each repeat, date and end date, with or without
changes on a day, later phases, what it replaced, and an earlier copy to take away). Each was the same.

What changed for those screens:

- **A requirement saved from the panel is on the expense board.** Before, it went to a board named `null`, which the
  store made as a new component; the stray `null` component already in an atlas stays (no migration).
- **A requirement the circuit refuses saves nothing and the form stays open.** Before, the panel saved what it had.
- **Removing takes the item out only when it is a requirement.** Before, any item could be removed this way.
- **The panel's add alternative works again.** Since 1.8.96 a local `rd` in the requirement step hid the `rd()` reader
  everywhere in `alt2Save`, so adding an alternative in the panel threw and saved nothing. Found in the Chrome check.

1.8.148 also puts right two things B2, B3 and B7 left out when their saves moved into the circuit.

- **New items join their board and the plan again.** The old saves went through `syncCalPlanOps`, which put a new item
  the save added to the calendar on its type's board and on the plan the atlas names (`meta.planId`). The circuit's
  saves skipped it, so since 1.8.142 activities, pay and alternatives saved through Budget's circuit were on no plan, and
  new alternatives were on no board. A new internal function, `Place(Item, T)`, now does what `syncCalPlanOps` did: the
  item joins the board for its type when it isn't on it, and the plan the atlas names unless the atlas keeps its own
  plan (`meta.planOwn`), the item goes on the asset or debt board, or the plan's component isn't there. `AddCost`, `AddPay`,
  `AddAlternative`, `AddRequirement`, `CopyRequirement` and the schedule editor's first join to the calendar call it.
  Compared with the old saves on made-up atlases (1,920 saves: each flow, with a plan, no plan or a plan named but not
  there, its own or not, each type), each was the same except where the plan is named but its component isn't there:
  the old save made the plan up, and the circuit leaves the item off it (fail first). Items saved since 1.8.142 stay off
  the plan (no migration).
- **A saved `null` keeps failing (Matthew's choice, 2026-11-30).** Since 1.8.147 `Budget.item` names `alts` and `state`
  as options, and `null` fits no option, so an item saved with `alts: null` (as the screens saved every new item
  before), or with a preferred or picked choice saved as `null`, doesn't read: Budget's circuit leaves it out, and any
  change to it through the circuit (a rename, the schedule editor, a day record, an alternative or a requirement for it)
  fails alone and saves nothing. It stays that way: no migration, and `null` isn't read as missing. No screen writes
  `null` now: a new item leaves out `alts`, `jreq` and `blueprint` when it has none, and taking off a mark preferred or
  picked, on the board, the day item page or the panel, drops its key.

The ninth flow is **the plan switch**: Accept on a proposal in the alternatives panel, and Accept on the journal's
requirements review. Each is an event with a new shared write function. The screens still work out what is in use now
(the pick, the mark preferred and the rank decide it) and the ids and dates of the copies; the circuit makes the change.
`Budget.state` gains `prev` (the choice the one in use took over from) and `Budget.values` gains `reqReview`, the
answers kept on a choice, a map of `review{d, ref}`.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.Switch(Cat, To, From, Answers)` (`AcceptProposal`) | `To` becomes the choice in use for the category `Cat` (`state.userPick`), and `From`, the one in use before (`""` when none was), is kept as the one it took over from (`state.prev`, left out when none was). When there are answers (`answer{req, d, ref}`: reuse with the copy it names, own, or none), they are kept on `To` as `reqReview`, in place of earlier ones | `Cat` isn't there or has no choices, `To` isn't one of them, isn't there or is marked unavailable, `From` is `To` or isn't one of the choices, an answer isn't reuse, own or none, names no requirement, is reuse naming no copy or none naming one, there are over 1000 answers, or there are answers and `To` has no values |
| `/budget/Budget.SwitchReviewed(Cat, To, From, Answers, Copies, Needs)` (`AcceptSwitch`) | each copy (`reuse{item, from, name, when, keepUntil}`) made for `To` as `CopyRequirement` makes it, each requirement written on the review (`need{item, name, amount, when, repeat, every, days, time}`) made for `To` as `AddRequirement` makes it but at its time (`""` all day) and with no repeat when none was picked, then `Switch` | anything one of those refuses, or over 1000 copies or requirements; one that fails saves none of them and no switch |

`AddRequirement` now calls a new internal `Need`, which is what it did before with a time and with no repeat allowed;
`AddRequirement` itself still asks for a repeat, all day.

The circuit's changes were compared with the old saves put through `syncCalPlanOps`, as `submitViews` saved them, on
made-up items: 360 proposals accepted on the panel (each pick, mark preferred, unavailable mark and set of answers, with
or without answers kept before) and 1,152 journal Accepts (each answer on two requirements, the requirements written on
the review with each repeat, a time and a cost of 0, start and end dates that move the copies or not, with or without a
category, with or without a pick). Each was the same, apart from the two changes below.

What changed for those screens:

- **Nothing in use leaves `prev` out.** When no choice was in use, the old switch saved `prev: null` (696 of the 1,512).
  The circuit leaves it out. Under the null rule above, a category that already holds `prev: null` doesn't read, so a
  change to it through the circuit (an alternative added, a mark, a switch) fails alone and saves nothing (no
  migration).
- **A requirement written on the journal's review takes the new choice's category**, as one added in the alternatives
  panel does. Before, it had none.
- **A switch the circuit refuses saves nothing.** On the panel the proposal stays and the note says the switch was not
  accepted; on the journal the review says the switch was not accepted and the plan is unchanged. The proposal's before
  and after says Budget does not accept the switch as it stands, in place of an after.
- **The panel keeps what is in use now as the one it took over from.** Before, it kept the choice in use when the
  proposal was made, which could have changed since. A proposal for the choice already in use is closed with a note.
- **The journal's preview and its Accept are the same change.** The review's after is the circuit's ops, as they are,
  and Accept proposes those ops; neither puts them through `syncCalPlanOps` again, since the circuit placed them.

The panel's old requirement ops (`reqAddOps`, `reqDropOps`, `copyReq`) and the old switch (`acceptOps`) are gone from
the lean; the tests keep 1.8.148's copies to compare with (`tests/fixtures/budget-1.8.148-saves.js` in exp7-jrender).
Adding an alternative in the panel moved next (it makes a new category item, unlike the journal's `AddAlternative`;
see below).

The tenth flow is **a new alternative from the alternatives panel**. It is the event `NewChoice` with a new shared write
function. The panel still works out the new ids, the choice in use now (whose type and flow the new one takes) and the
schedule from the form; the circuit makes the change. `Budget.values` gains `isCategory` and `Budget.alts` gains
`method`, which a category made in the panel holds.

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddChoice(Item, Step, Like, Name, Cat, CatName, Preferred, Amount, When, Repeat, Every, Days, Until)` (`NewChoice`) | a new item `Item` with the type, flow and category of the choice in use `Like` (consumed when the type is expense, coming in when the flow is `in` or the type is income), `Amount` each time from `When` with its repeat and end, all day. When `Step` has choices, it joins them (`alts.members`), `Preferred` marks it preferred, and when `Step` is on a type's board and it or one of its choices is dated, `Step` goes on the calendar. When `Step` has none, a new category `Cat` named `CatName` takes `Step`'s place on every board it was on, with `Step` and `Item` as its choices, `Step` picked, the method best and `Item` preferred when `Preferred`; when `Step` was on the calendar, the plan or a type's board, the category goes on its type's board and the plan | the name is empty or over 60 characters, `Amount` is below 0, `When` or `Until` isn't a day, the repeat is one it doesn't know or every 0 days, `Item` is taken, `Step` or `Like` isn't there, `Step` holds 1000 choices, or `Step` has none and `CatName` is empty or over 60 characters or `Cat` is taken |

`TypeBoardId` (internal) says whether a board is one of the type boards the atlas names.

The circuit's changes were compared with the old saves put through `syncCalPlanOps`, as `submitViews` saved them, on
made-up items: 960 new alternatives on an item with no choices and 1,152 on a category (each type, repeat, end date,
cost and mark preferred, with the item on every board, on none Budget names, off the calendar, or on the calendar
alone). Each was the same.

What changed for the panel:

- **A name or a category name over 60 characters is refused**, as for every other item. Before, the panel saved it.
- **A repeat the circuit doesn't know is refused, and `every` and `on` are saved only for their own repeat.**
- **An alternative the circuit refuses saves nothing.** The form stays open and says the alternative was not accepted.
- **The new category goes on its type's board and the plan when the item was on the calendar, the plan or a board**,
  and a category with dated choices that sits on a board but not the calendar goes on the calendar, as the old sync
  placed them; the circuit places them itself, in one order.

The panel's old save for a new alternative is gone from the lean; the tests keep 1.8.149's copy to compare with
(`tests/fixtures/budget-1.8.149-saves.js` in exp7-jrender).

The eleventh flow is **an activity or cost added from a day in the views** (the day's Add, then Activity or cost). Its
Save fires `NewCost` and saves the ops the shared `Budget.AddCost` makes, as the journal's activity or cost has since
1.8.142; the circuit needed no change. The form still checks the name, the date and the repeat and works out the new
id; the circuit makes the item.

The circuit's changes were compared with the old saves put through `syncCalPlanOps`, as `submitViews` saved them, on
made-up items: 300 activities (each repeat, with and without a time, each kind of cost typed, with a start or the day's
own, on an atlas that names a plan, one that keeps its own plan, and one with none). Each was the same, apart from the
first change below.

What changed for the views' Add activity:

- **The activity is consumed** (`consume: true`), as one added in the journal is. Before, it had no `consume`.
- **A name over 60 characters, or a time that isn't HH:MM, is refused.** An activity the circuit refuses saves nothing,
  and the form stays open saying the activity was not accepted.
- **An atlas that names no expense board or calendar can't take the activity** (it fails alone), where before it was
  saved without that place.

The views' old save for an activity is gone from the lean; the tests keep 1.8.150's copy to compare with
(`tests/fixtures/budget-1.8.150-saves.js` in exp7-jrender).

The twelfth flow is **the views' occurrence form** (a day's item, then Change or What happened). It saves through the
events the schedule editor and the day record screen fire: one occurrence (`EditOccurrence`), this and every later one
of a repeating item (`EditFuture`), what happened to one (`RecordDay`), and a different cost from it on
(`RecordFuture`). The form still finds the occurrence and works out what changed; the circuit makes the change. Skip this
occurrence is a change to one occurrence. The form's plan comparison before a record shows the circuit's change too.

The form saves three things the journal's screens didn't, so Budget's circuit grew for it (no language change):

- **`Budget.change` gains `endTime` and `skip`.** The time an occurrence ends (`HH:MM`, or `""` all day) is changed like
  its time, for one occurrence or from it on; `Budget.values` gains `endTime` (`?string`) for that. `skip` (only `true`)
  skips one occurrence and drops a day it moved to; it can't come with a day to move to, and `EditFrom` doesn't take it.
- **`Budget.RecordOne` and `Budget.RecordFrom` take a `Note`** (at most 500 characters, `""` for none), kept on the
  record. The day record screen gives `""`.
- **`EditFrom` leaves a later phase that nothing changes as it is.** Before, a change from a phase's first occurrence
  that changed nothing wrote the phase back over itself, and the form said it changed.

The circuit's changes were compared with the old ops (`BudgetFlows.occOps`) put through `syncCalPlanOps`, as
`submitViews` saved them, on made-up items, the form filled as a person fills it: 422 saves (each field changed alone and
together, skip, each outcome with and without a note; one occurrence and this and later; over overrides and phases two
deep, a pay, a one-off and a routine). 337 made the same change, 34 changed nothing in both, and the form refused 51 in
both before they reached the circuit. A record that replaced no planned amount is marked `unplanned: true` where the
old ops saved `was: null`, as the day record screen has since 1.8.146.

What changed for the views' occurrence form:

- **An occurrence whose override holds `was: null`** (a record the views saved before) doesn't read (strict fail and
  carry on): changing or recording it again fails alone, saves nothing, and the form stays open saying the change (or
  record) was not accepted. The rest of the item carries on.
- **A note over 500 characters is refused**, and so is anything else the circuit refuses; nothing is saved and the form
  says so.
- **A record keeps the planned amount it replaced as the day record screen does**: a planned amount recorded as
  happening, then as a different cost, keeps that planned amount (before, the views lost it).

The views' old ops for the occurrence form are gone from the lean; the tests keep 1.8.151's copy to compare with
(`tests/fixtures/budget-1.8.151-saves.js` in exp7-jrender), and the schedule editor's and day record's compares
(phases B5, B6) use it too.

The thirteenth flow is **the views' pay, debt and cash form** (New asset, New debt, New pay, Add cash, and Edit on a row
of the asset, debt and pay boards). It is the last form in the views that saved on its own. The form still checks what a
person typed and says what is wrong (a missing name, a debt's schedule, take-home, paydays); the circuit makes the
change and places it, through three new shared functions, each for a new item or an edit:

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.SetAsset(Item, New, Name, Kind, Amount, AsOf)` (`AssetForm`) | with `New`, a new item `Item` (cash on hand or something owned, worth `Amount`, as of `AsOf`, or with no as-of date when it is `""`) that joins the asset board the atlas names; otherwise the asset `Item` takes the name, the kind and the amount, and the as-of date when it isn't `""` | the name isn't 1 to 60 characters; the kind is another word; `Amount` is below 0; `AsOf` isn't a day or `""`; a new item is already there, or the atlas names no asset board; the item to edit isn't there or isn't an asset |
| `/budget/Budget.SetDebt(Item, New, Creditor, Purpose, Balance, AsOf, Apr, Terms, Every, Payment, Schedule, Pay, First, Until, Last)` (`DebtForm`) | the debt as `AddDebt` has it (named `Purpose (Creditor)`, `Payment` the level payment), new (`New`, joining the debt board) or the debt `Item` taking these. `Pay` names the item that makes its payments on the calendar: an expense made for this debt (`autoFor`), the one it has, or a new one when it has none. With `Schedule`, that item is named `Purpose payment` and pays `Payment` every `Every` days from `First` to `Until`, the last one `Last`; a new one joins the expense board, the calendar and the plan. Without `Schedule`, the one it has (`""` when none) leaves every board and calendar that shows it, and goes | as `AddDebt`; the debt to edit isn't there or isn't a debt; with `Schedule`, `First` or `Until` isn't a day, `Last` isn't more than 0, `Purpose payment` is over 60 characters, or `Pay` is `""` or the debt itself; `Pay` names an item that isn't made for this debt |
| `/budget/Budget.SetPay(Item, New, Name, Gross, Net, Lines, First, Repeat, Every, Days)` (`PayForm`) | pay as `AddPay` has it (gross, deductions, take-home), from the day `First`, every `Every` days (`"every"`) or on each of `Days` (`"monthdays"`), all day. With `New`, a new item in the category Pay that joins the income board, the calendar and the plan; otherwise the pay `Item` takes the name and these values (the repeat it doesn't use goes; its category and time stay) and joins the calendar, its board and the plan when it isn't on the calendar | as `AddPay`; `First` isn't a day; the repeat is another word, or doesn't fit `Every` and `Days`; a new item is already there, or the atlas names no income board; the item to edit isn't there or isn't pay |

`Budget.values` gains `payTo`, `autoFor` (each an `item:ID`) and `lastAmount` (`?float`) for a debt's payments, and
`CopyRequirement` copies them as it copies the rest. The form leaves out the circuit's writes that keep a value as it
was, so saving the form with nothing changed still saves nothing.

The circuit's changes were compared with the old save put through `syncCalPlanOps`, as `submitViews` saved it, on
made-up assets, debts (one whose payments are on the calendar, one paid by hand) and pays (one at a time of day, one not
on the calendar), the form filled as a person fills it, with the plan the atlas names, keeps or doesn't have: 3,474
saves. 588 made the same change, 6 changed nothing in both, and the form refused 2,580 in both before they reached the
circuit. The other 300 had a name over 60 characters, which the circuit now refuses.

What changed for the views' pay, debt and cash form:

- **A name over 60 characters is refused**: an asset's, a debt's `Purpose (Creditor)` or `Purpose payment`, a pay's or
  a deduction's. Nothing is saved, and the form stays open saying the asset (debt, pay) was not accepted, as it does for
  anything else the circuit refuses.
- **A new asset, debt or pay needs its board in the atlas** (and a debt's new payments the expense board and the
  calendar); before, it was saved without that place.
- **Taking a debt's payments off the calendar takes the payment item off every board and calendar that shows it**
  before it goes; before, only off the expense board, the calendar and the plan.
- **A pay saved again keeps an old `pay` list of paydays** that the form used to drop (no migration); the form reads
  its paydays from `on` and `every` as before.
- **A debt's payment item that isn't on the calendar isn't put back on it** when its first day changes; before, the old
  save's placement put it back.

The views' old save for the form is gone from the lean; the tests keep 1.8.152's copy to compare with
(`tests/fixtures/budget-1.8.152-saves.js` in exp7-jrender).

The fourteenth flow is **the boards' own saves** on a Budget atlas: a rename typed on a row, Remove, the debt an
expense pays (the debt picked, or Not a debt payment), a new resource and a resource taken away. Each fires an event of
Budget's circuit; the board proposes the ops it makes, and saves nothing when it refuses or when nothing changes.
Another app's board still saves its own ops as it did. `Rename` was already shared; four functions are new:

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.Rename(Item, Name)` (`RenameItem`) | the item's name; the board tidies the spaces first, and an empty name or the one it has isn't a rename | the item isn't there; the name isn't 1 to 60 characters |
| `/budget/Budget.Remove(Item)` (`RemoveItem`) | the item leaves every board, the calendar and the plan, and goes; so does each choice under it that nothing else uses (no list holds it and no other category holds it among its choices); an expense that paid it stops paying it (its `payTo` goes) | the item isn't there |
| `/budget/Budget.PayFor(Item, Debt)` (`PaysDebt`) | the expense `Item` pays the debt `Debt` (`payTo` is `item:Debt`) | either isn't there, `Debt` isn't a debt, or it is `Item` itself |
| `/budget/Budget.NotPaying(Item)` (`PaysNoDebt`) | the expense pays no debt (its `payTo` goes); one that pays none stays as it is | the item isn't there |
| `/budget/Budget.AddResource(Item, Name, Unit, HasStock, Stock)` (`NewResource`) | a new item, a resource named `Name`, counted in `Unit` (`""` for none) with `Stock` of it when `HasStock`, on the Resources list (`components.resources`) | an item `Item` is there; the name isn't 1 to 60 characters; the unit is over 60; the atlas has no Resources list, or it holds 1000 |
| `/budget/Budget.RemoveResource(Item)` (`ResourceRemoved`) | the resource leaves every list and every item that used it (`uses`), and goes | it isn't there or isn't a resource |

`Budget.values` gains `kind`, `unit`, `stock` (`?float`) and `uses` (`?[]string`, each an `item:ID`), and
`CopyRequirement` copies them as it copies the rest.

The circuit's changes were compared with the old saves put through `syncCalPlanOps`, as `submitViews` saved them, on a
made-up atlas with two categories sharing a choice, choices on the calendar and off it, debts with a payment made for
one and an expense paying the other, and two resources used by items, with the Resources list or none and the plan the
atlas names or keeps: 810 saves. 337 made the same change, 165 changed nothing in both, and the circuit refused 308:
87 names over 60 characters (a rename's or a resource's), 30 units over 60, 132 payments for an item that isn't a
debt or for the debt itself, 20 new resources with no Resources list, 36 resources taken away that weren't resources,
and 3 removes of an item that isn't there, which the board now sends nothing for.

What changed for the boards' own saves on a Budget atlas:

- **A name over 60 characters is refused**, a rename's or a new resource's, and so is a unit over 60. A refused rename
  saves nothing and the row goes back to the name it has; a refused resource keeps the form open.
- **Remove takes an item off every list** that shows it, and the choices under it that go with it too; before, only off
  its board, the calendar and the plan, and the choices stayed listed.
- **An expense that stops paying a debt loses its `payTo`**; before, it kept an empty one.
- **The debt an expense pays has to be a debt**, and not the expense itself.
- **A new resource needs the Resources list in the atlas**; before, the save made one. A resource taken away leaves
  every list, not only the Resources list.

The boards' old saves stay in the lean for other apps' boards; the tests keep 1.8.153's Budget copy to compare with
(`tests/fixtures/budget-1.8.153-saves.js` in exp7-jrender). The boards' other saves (a sign, values, a new category or
item, an alternative, the marks and sorting) still used `submitViews` in 1.8.154.

The fifteenth flow is **the boards' remaining saves** on a Budget atlas: the sign on a values form, Set values, a new
item category and a choice taken off its category. Each fires an event of Budget's circuit through `budgetBoardSave`,
as the boards' own saves do; a refused save saves nothing and its form stays open. Four functions are new:

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.SetAmount(Item, Amount)` (`AmountSign`) | the item's amount, its sign turned | the item isn't there or has no values |
| `/budget/Budget.SetValues(Item, When, Repeat, HasAmount, Amount)` (`ItemValues`) | the item's day (`""` takes it off), its repeat when one is given, its amount when `HasAmount`; then each category that holds it, or the item itself, goes on the calendar when it is on a type board and dated | the item isn't there or has no values; the day isn't `""` or 10 characters; the repeat isn't `once`, `every` or `monthdays`; `every` with no `every` of 1 or more, or `monthdays` with no days |
| `/budget/Budget.AddCategory(Item, Board, Name, Uses, Requires)` (`NewCategory`) | a new item category `Name` on `Board`, its type the one `meta.boardIds` gives that board (income flows in, the rest out; an expense is consumed), using `Uses` and requiring `Requires` (`""` for nothing), then on the plan unless the atlas keeps its own or the board is assets or debts | the name isn't 1 to 60 characters; an item `Item` is there; the board isn't; one of `Uses` or `Requires` isn't there |
| `/budget/Budget.RemoveChoice(Cat, Member)` (`ChoiceRemoved`) | the choice leaves the category's choices, its unavailable list, its preferred and the pick; it goes when nothing else uses it; then the category's place on the calendar is checked again | the choice isn't listed, unavailable, preferred or picked |

`Budget.item` gains `jreq` (`?string`, the `item:ID` a new category requires). The new internal `Calendared(Cat)` is
the calendar rule `syncCalPlanOps` follows: a category on a type board that is dated, or has a dated choice, goes on
the calendar.

Budget's flows now claim only the form Cancel button. Before, they claimed every `form:` button and did nothing with
the form's own Save, Create and sign buttons, so on a Budget atlas those buttons did nothing and only Enter saved
(since 1.8.141), and the new item form's Requires button didn't open its picker; they now reach the host.

The circuit's changes were compared with 1.8.154's saves put through `syncCalPlanOps`, as `submitViews` saved them, on
a made-up atlas with two categories sharing a choice, choices on the calendar and off it, an item on a day of the month,
one repeating every week and one with no values, a resource, and the plan the atlas names or keeps: 2078 saves. 502 made
the same change, 378 changed nothing in both, 8 put a shared choice's other dated category on the calendar too, and the
circuit refused 1190: 480 amounts that aren't numbers, 220 days not written `YYYY-MM-DD`, 132 repeats Budget doesn't
have, 120 `every` with no `every` and 120 `monthdays` with no days, 88 signs or values on an item with no values, and
30 names over 60 characters.

What changed for these saves on a Budget atlas:

- **An amount that isn't a number is refused**, and the form stays open saying so; before, Set values wrote `NaN`.
- **A day has to be `YYYY-MM-DD` and a repeat has to be one Budget has and can follow**; before, any text was saved.
- **The sign and Set values need an item with values**; before, they made them.
- **Set values with no day takes the day off**; before, it saved an empty one.
- **A day on a shared choice puts every dated category on a board that holds it on the calendar**; before, only the first.
- **A category name over 60 characters is refused**, and its type comes from `meta.boardIds`; before, from the board's id.

A board's sort and filter stay outside the circuit: typing the board's `state` would make every board whose saved state
is `null` fail as a whole when the circuit reads the components, and a whole failed board would drop out of the
calendar rule as well, so they keep their old saves. The tests keep 1.8.154's Budget copy to compare with
(`tests/fixtures/budget-1.8.154-saves.js` in exp7-jrender).

The sixteenth flow is **the calendar's saves** on a Budget atlas: a new item, an item or a step put on the selected
days (Add on selected days, or Span across selection) with a day, a span or a repeat, and Remove on the selected days.
Each fires an event of Budget's circuit through `budgetBoardSave`; a refused add saves nothing and keeps the form open.
Three functions are new:

| Function | What it does | Fails alone, changing nothing, when |
|---|---|---|
| `/budget/Budget.AddDated(Item, Name, Type, Category, HasAmount, Amount, When, Span, Repeat, Every, Days, Until, AllDay, Time, EndTime)` (`CalendarNew`) | a new spending or income item on `When`: over `Span` days, or once, every `Every` days or on the days of the month `Days` until `Until` (`""` for no end), all day or at `Time` to `EndTime`; its amount signed by its type (income in, spending out and consumed), its category when given; then on its type board, the calendar and the plan as Budget's saves place items | the name isn't 1 to 60 characters; the type isn't `expense` or `income`; the category is over 60 characters; an item `Item` is there; the day, span, repeat, end day or times aren't good (below) |
| `/budget/Budget.PlaceDated(Item, Target, When, Span, Repeat, Every, Days, Until, AllDay, Time, EndTime)` (`CalendarPlace`) | `Target` (the item, or the dated choice of a category) gets the day, the span or repeat and the times; a time that is `""` is taken off. `Item` goes on the calendar when it isn't on it, and then on its type board and the plan; every category on a board holding `Target` goes on the calendar as `Calendared` has it | `Target` isn't `Item` or one of its choices; `Target` has no values or repeats on days picked one by one; the day, span, repeat, end day or times aren't good |
| `/budget/Budget.Unschedule(Items)` (`CalendarRemoved`) | each item leaves the calendar, and the plan the atlas names when there is one; it keeps its boards | the list is empty or over 1000 items; one isn't on the calendar |

A day is `YYYY-MM-DD`; a span is 0 or 2 or more days and doesn't repeat; a repeat is `""` (once), `every` or
`monthdays`; an end day is `""` or a day, and only on a repeat; all day has no times, otherwise a time is `HH:MM` and
an end time `""` or `HH:MM`. `Budget.values` gains `days` (`?int`, how many days a span runs).

The circuit's changes were compared with 1.8.155's saves put through `syncCalPlanOps`, as `submitViews` saved them, on
a made-up atlas with a category and its dated choice, an item on a day of the month with an end day, a span, one
repeating every week at a time, one on days picked one by one, income, an asset, an item with no type and one with no
values, and the plan the atlas names or keeps: 6730 saves over one day, three days in a row and two days apart, seven
repeats and four times. 3672 made the same change, 2162 changed nothing in both, 224 left an item with no type off the
boards, and the circuit refused 672: 224 names and 224 categories over 60 characters, and 224 placements of an item with
no values.

What changed for these saves on a Budget atlas:

- **A time or end time that is all day is left out**; before, it was saved as `""`.
- **A name or a category over 60 characters is refused**, and the form stays open saying so.
- **An item with no values isn't placed**; before, the calendar made them.
- **An item with no type isn't put on a board**; before, it went on the board the atlas opens on.

Three things stay outside the circuit. Days picked one by one (the `dates` repeat), and an item that repeats on them,
keep their own ops: such an item's `on` holds days, where `Budget.values.on` holds days of the month, so the circuit
can't read it. A new routine keeps its own ops: Budget has no routines list for it to join. Moving between months is
view state, not a save. The tests keep 1.8.155's calendar copy to compare with
(`tests/fixtures/budget-1.8.155-calendar.js` in exp7-jrender).

### Bitwise and bit-vector built-ins (1.8.181, runtime upgrade phase 1)

For combinational-logic circuits, on 64-bit ints: `BitAnd(A, B)`, `BitOr(A, B)`, `BitXor(A, B)`, `BitNot(A)`, `PopCount(A)`,
and the failable shifts `ShiftLeft[A, N]` (bits past the top are gone), `ShiftRight[A, N]` (keeps the sign) and
`ShiftRightLogical[A, N]` (fills with zeros); a count outside 0 to 63 fails (`SHIFT`), so a shift needs a failure context.
Verse has none of these; they are Exp7 library functions named the Verse way. Language stays 14 (an addition; see
[runtime-upgrade.md](./runtime-upgrade.md)). An int past 2^53 still can't be given back across JSON.


### Planners (1.8.217)

Matthew, 2026-12-22: "Sad to see exp7 / userApp to degrade from the exp6", then "do it all". JFactor Exp6 had a planner
(FastBest) that the circuit language never took over, and a scheduler written as a circuit was thousands of times slower
than the same search in JavaScript. Two built-ins, in Rust beside the language (`rust/lang/src/plan.rs`, `schedule.rs`), and
a cheaper way back for a failure context (below). The language stays 15: they are additions, and an app saved before loads
as it did. Only a circuit that named a function of its own `RunPlan` or `FindSchedule` is told `NAME_TAKEN`.

Both only work an answer out; neither reads nor changes the Atlas. What can't be done fails alone (`PLAN`, `SCHEDULE`), so
each is called with `[ ]` in a failure context. The circuit declares the structs it gives them, under any names; a field
that is missing or of another type is a `TYPE` fault when the circuit loads.

**`RunPlan[Stocks, Layers, Root]`** runs acts that move amounts between stocks, repeated in layers, and gives
`tuple([string]float, [string]int)`: what each stock holds at the end and how many times each act ran.

```
stock := struct{name:string, start:float, down:logic}
act := struct{name:string, by:string, scale:float, from:string, to:string, x:float, y:float, after:?string}
step := struct{act:?act, run:?string}
layer := struct{name:string, atomic:logic, repeat:int, steps:[]step}
```

A step has one of an act and an earlier layer's name. `by` is exp6's method: `direct`, `indirect` or `neutral`, with its
scale (0 for none). An act can't be from and to one stock: exp6 took it and could take more than the stock held. A layer
that repeats is summed up rather than walked, so a day repeated a million times costs about what one does.

As in exp6: when a layer's acts can only go in one order (one act, or each after the one before) and one can't be done,
the plan fails, `atomic` or not; otherwise an act that can't be done is left out, or fails the layer when it is `atomic`.
`down` lets a stock that starts at 0 go below it, but only in a layer whose acts have no fixed order, so hold a debt as a
stock of what is owed.

**`FindSchedule[Jobs, Free, Seed, Changes]`** finds when each job happens and which of its choices it uses, and gives
`[string]tuple(int, int)`: each job's choice and the slot it starts in.

```
need := struct{of:string, choices:[]int}
choice := struct{rank:int, miss:int, length:int, uses:[string]int, needs:[]need}
window := struct{from:int, to:int}
place := struct{choice:int, start:int}
job := struct{choices:[]choice, after:[]string, windows:[]window, only:?int, pin:?int, was:?place}
```

`Free` is what each resource has free in each slot. A job lies in one of its windows, after the jobs in `after`, with one of
the choices its needs allow; `only` fixes its choice, `pin` its start, and `was` is where it was before. It gives up as
little `rank` as it can, then as little `miss`, then moves as few jobs from `was`, then moves them least. It places the
jobs, then `Changes` times takes a few out, puts them back another way and keeps that when it is no worse. The same `Seed`
gives the same schedule. It is a search, so it can miss a better schedule, and now and then one that exists; more
`Changes` help. It runs on the page's thread, about 50 to 100 ms for 40,000 changes on 13 to 60 jobs in Node on a cloud
machine.

**Failure contexts cost what they changed (1.8.217).** A context used to copy every change made so far when it opened, so a
handler with many `if (set ...)` slowed with the square of its changes. Now each change notes what it replaced and only a
context that fails goes back. Reading a part of a local value no longer copies the whole value. Same results and the same
steps. In Node on a cloud machine: a press that changes 1,600 values from 1,264 ms to 27 ms.

Tests in exp7-jrender `rust/lang/tests/lang.rs` and `tests/layer-planners.mjs`.

**Adding to a list costs what is added (1.8.244).** Adding one item to a list copied the whole list first, so a loop that
built a list (`set L = L + array{X}` or `set L += array{X}`) took time in the square of its length; so did adding to a text,
and changing a part of a var in a failure context (`if (set L[I] += 1) {}`, `if (set M[K] = V) {}`), which copied the whole
var each time for going back. Now:

- a list or a text is added to where it lies, with `set X = X + R` (when `R` holds no block, `if`, `for` or `option{}`)
  and with `set X += R`;
- a list or a map given to another name, passed to a function or read from a var shares its items until one of them is
  changed, which then copies it once (copy on write), so a value is still a value: after `var B:[]int = A` and
  `set B = B + array{2}`, `A` is as it was;
- a failure context notes only the part it changed (or a list's or a text's old length) and puts back that alone.

Nothing in the language changes: the same results, the same steps counted, the same failures and bounds (`LIMIT`,
`OVERFLOW`, `TYPE`, 200,000 steps). A text read from a var is still copied, as it was. Made-up plans in Node on a Mac
(the platform's own module, the least of three runs): a list built by 32,000 `set L = L + array{I}` from 6,910 ms to
5 ms; 36 months of 30 entries each, with a total for each month and a map of entries, from 309 ms to 2.5 ms. Tests in
exp7-jrender `rust/lang/tests/scaling.rs`.

**In the setup prompt (1.8.218).** Step 12 tells the agent when an app's circuit should call a planner instead of searching
in loops of its own, what each struct field means, to call it in a handler and keep the answer in the app's data, and that
a search that fails proves nothing. It has a whole circuit for each, and `tests/layer-composer.mjs` takes both out of the
prompt, loads them and presses them. Composer 13 and the bridge are unchanged, so a bridge that runs keeps working; the
prompt has to be copied into the agent again for it to know. No Rust change.


### Layout apps (1.8.219)

A layout made in the composer's MCP App (`exp7-composer-mcp`) runs as an app of the person's own, beside the apps made from views.
Its boxes are built pages, and it can have one circuit of its own (1.8.232); they share data through `exp7` (`exp7-composer-mcp/README.md` has the calls).

- **The file.** `finish_layout` writes `ID.exp7-app.json`: `{ format: "exp7-layout-app/1", id, name, board, pages?, shape?, groups?, uses?, kinds?, circuit?, boxes }`, each box
  `{ id, name, box, depth, group?, page?, kind, content }`. No brief, reference image or shared data is in it. Push app in the
  composer writes `layouts/ID.json` in the data repo, over the one of that id; the platform reads it whole, or not at all.
- **Reading.** Each sync reads the folder as it does `apps/`. A file whose own fields fail is no app; a box that fails is left out
  alone, recorded in context `layouts:ID:BOX`.
- **Running.** Every box runs from the start, apart from this page ("How a person's app runs"; in a sealed frame until 1.8.223). A built page can load
  nothing and go nowhere, so what it is given can't leave. 
- **In a sheet (1.8.226).** iOS moves the sheet a page is shown in (the Shortcuts app's), and closes it, with any drag down that nothing in the page
  takes. `touch-action` does not count; a `touchmove` whose default is prevented does, heard on a document or an element, not on a window. So a drag in
  an app is prevented once it is 8 pixels on the screen (a box is drawn scaled, so its own pixels are not those), unless it scrolls something, is in a
  field or is a pinch (`Exp7Apart.still`). An app needs to do nothing for it. The platform's own bar and lists still move the sheet, as in any app.
- **Filling the window (1.8.225).** An app has the whole window under the bar, inside the safe areas, and does not scroll as a whole: each edge of a
  box keeps its distance from the artboard's edge it is nearer to (`host.fill`, as the platform's own screens). `unit` says how large a unit of the
  artboard is there: its full width on a phone, a phone's size (932 tall, at most 1280 across) in a wider window. A file with `shape: "keep"` keeps
  its artboard's shape instead: its full width on a phone, scrolling, and whole in a window. Any other `shape` is no app.
- **A box on every page (1.8.236).** `all: true` on a box, in an app with `pages`, and `but`, the pages it is not on. It is one box: one frame, one worker, shown on each of those
  pages, so it keeps what it is doing while they turn, and may turn them (`exp7.page`) from any of them. `page` is still one of the app's, the one it was made on. Each box hears the page
  shown when it starts and at each turn: `exp7.on('page', f(id))`. In a low window it is as large as the page shown has its boxes. An older platform leaves such a box out, and says so.
- **States of a group (1.8.228).** `groups` lists the groups that have states: `{ id, states: [state ids] }`, 2 or more, and a box of such a group may
  name one (`state`). One is shown at a time, the first to begin with; a box that names none is in every one. `exp7.show(group, state)` switches it,
  from any box on any page. A box out of sight keeps running, as on another page, but does not paint: `requestAnimationFrame` waits till it is seen (1.8.229); each box of the group hears `state`, with the state's id, when it
  starts and at each switch. Which is shown is not kept: an app that should come back to a level keeps that in its shared data.
- **The planner (1.8.230).** `exp7.ask('schedule', { slots, jobs, free, early, effort, seed })` from any box is answered by the shell with `FindSchedule` (`Exp7Planner`, block
  `layout-planner`, the composer's `screen/planner.js` word for word, where each field is explained): each job's `start`, `end` and `choice`, or `skipped`, or `{ why }`. It checks the
  whole question first, 200 jobs, 5000 slots, 16 choices and 50 of `free` at most, and answers one question at a time. The composer's server answers the same with the language out of this file.
- **One app with another (1.8.231).** An app's file may list other apps (`uses`, 1 to 4 ids). A box reaches one of these, and no other, with `exp7.app(id)`: `watch(key, f)` for a key the
  other app lends (`exp7.lend`), `ask(name, value)` for what it offers (`exp7.offer`). The first time, the shell runs that app out of sight beside the open one (`layoutOther`), with its own
  data, kept and sent as when it is open (`layoutRuns`); leaving the open app stops it, and the next app reads its data after it is kept (`LA.left`). It is not started when it has no
  data on this computer, and it reaches no third app. What can't be done is answered with `{ why }`. The code between them is the composer's `screen/apps.js`, word for word.
- **An app of a kind (1.8.233).** An app's file may list kinds (`kinds`, 1 to 4 names). An app is of a kind when a box of it offers that by a name written out (`exp7.offer('score', f)`; `Exp7LayoutApps.gives`). A
  box that names the kind outright, `exp7.apps('score')`, gets the apps in Apps that are of it with `list()`, and asks one of them with `ask(id, value)`: that offer and nothing else, whatever else the app offers
  or lends. It runs beside as any other (`layoutOther`), 4 at a time with those of `uses`. So which app it is can be the person's choice, and one made later needs no rebuild of the app that asks.
- **Its own circuit (1.8.232).** An app's file may hold one circuit (`circuit`, its text, 262,144 characters at most): the rules and sums all of its boxes share. A box calls a `<computes>` or
  `<reads>` function of it with `exp7.ask('circuit', { call, with, atlas })`: `with` is its parameters by name and `atlas` what it reads as `Atlas`, both given by the box. The answer is `{ value }`, or
  `{ why }` with the line that failed. It is `Exp7Lang.score`: nothing is changed, so a box keeps what it wants kept with `exp7.set`, and a `<transacts>` handler has nobody to fire it. It owns no part of
  an atlas and uses no other circuit. A declaration that is wrong is left out alone when it loads. The bounds are the language's (200,000 steps a call); 104 made-up items of 4 choices each, with 1,826
  dated amounts over 60 months, take one call and about 0.12 s in Node on a cloud machine. The composer's server answers the same, with the same code (`screen/planner.js`).
- **A low window (1.8.227).** In a window lower than the artboard, that rule makes boxes one under another down the middle meet or vanish. On a page
  where two boxes that are apart on the artboard would meet, or one would have less than half its share of the height, every box has its share of
  the height instead (`y` and `h` by the window's height over the artboard's), and a unit is smaller, 0.7 of what it was at the least.
- **What is not the app's own.** Numbers for the pages that have a box, unless a box turns pages itself (`exp7.page`). What the backup says is in the
  Account page, and under the app only when it failed or asks for something. A message is over the app's bottom edge.
- **Saving.** The shared data is the app's data, under the id `layout_ID`: E7C2 in `exp7-app-layout_ID-v1` on this computer, then
  sealed to `exp7-app-v1/apps/layout_ID/atlas.sealed.json`, at most every 5 seconds, by the same code as every user app's backup
  (key code, Restore and Replace too). What was kept while GitHub was out of reach is sent when the app opens again.
- **An app more than one person changes (1.8.240).** The owner adds someone in People, by their GitHub name, and sends an invite, `exp7-with:OWNER/REPO/SID`, with no key in it. Who joins has the
  app in Apps beside any of their own of that name, under an id of its own, `APP_with_OWNER_abcd`; it runs the owner's file as it is now. Up to 8 people.
  - *Where it is.* Each person writes only to their own data repo and reads the others'. `exp7-app-v1/with/SID.json`: the owner's lists the people, each with the app's key wrapped for them alone; one
    who joined has `{ sid, id, app, by, repo }`. `with/SID/data.sealed.json` is that person's copy of the whole, sealed with the app's key. `exp7-app-v1/me.json` is the public half of a P-256 pair that
    everyone's Exp7 makes once, when signed in; `me.sealed.json` is the other half, sealed as a backup is, so another device needs the key code. Anyone can read who shares an app with whom, and its id;
    no one can read its data.
  - *Putting it together* is the lean's block `together` (`Exp7Together`), which `exp7-apps-mcp` runs too. Each value has when and by whom it was last changed (a Lamport count), and the later one is
    kept; a list whose things have ids of their own is kept thing by thing; what was taken away stays away. It comes out the same in any order. When two changed one thing without having seen each
    other's, the one whose change was not kept is asked under the app, and can put it back. A key that begins with `my.` stays with each person.
  - *When.* A change is sent 2 seconds after it, and everyone's copies are looked at every 4 seconds while the app is open, by tags, so what did not change costs nothing.
  - *An agent* reads all the copies and writes its own person's (`LOGIN/agent` in the marks), so each person has their own. The app's usual backup is not written while it is shared.
  - *Taking someone off* gives the app a new key, wrapped for those who stay. Who left keeps what they had. An owner who deletes the app ends it for all, and each keeps what they have.
- **An app shared (1.8.239).** Two things are kept apart: sharing an app gives someone their own copy with their own data; adding a person to an app is for changing the same data (1.8.240, above).
  Share this app copies words that end in `exp7-app:LOGIN/REPO/ID` (`appInvite`): no key, nothing of the data. Given in People (`appTake`), the file `layouts/ID.json` is read from that person's
  public data repo, read whole, and put in one's own in one commit (`repoCommit`), with `exp7-app-v1/from/ID.json`, `{ format: "exp7-app-from/1", app, from, repo, is }`, `is` the SHA-256 of the
  file as it came. Given again, a copy that still is that file is brought up to date and keeps its data. One changed since, or an app of one's own of that id, is left alone. A private data repo
  can't be shared from. A copy is not brought up to date by itself. It runs apart, as every person's app does.
- **The Account page (1.8.238).** What was the shell's account menu is page 3 of the platform's own layout, and what an app's backup asks is the box Needs you on page 2, there only while
  it asks (`layoutUnder`, `asksShow`); the app has the room above it. The shell shares `platform.sync`, `platform.key`, `platform.people`, `platform.backup`, `platform.needs` and `platform.version`;
  a press is `platform.ask { do, n, text }` (`platAsk`), done once for each `n`; `platform.done { do, ok, n }` answers a copy. The GitHub key and a key code are typed in the shell's own two fields,
  laid over the frame a box draws (`platform.field`, `platform.codeField`), and a key code is copied by the shell: none is ever shared with a box. In a window too low for the page, its boxes
  scroll over the one behind them (`host`'s `on.reel`). Still drawn by the shell: page numbers of an app that does not turn its own pages, and an app's short messages over its bottom edge.
- **An app deleted (1.8.237).** Delete, in the Apps list, asks, then takes the app's file and its sealed backup out of the data repo in one commit (`repoDrop`: both or neither, never forced),
  and then its data on this computer (`layoutWipe`). The commit leaves `exp7-app-v1/deleted/layout_ID.json`, `{ format: "exp7-app-deleted/1", app, at }`, so another device lets go of its
  copy at its next sync (`layoutGone`), unless something was kept there after `at`. The layout in the composer stays; pushed again, the app begins with nothing. Earlier commits keep the sealed backup.
- **A change made elsewhere (1.8.234).** The record of the last backup says what that held (`is`, a SHA-256 of the data with its names in order; `ubIs`). The open app's backup is looked at every
  4 seconds, and when the window is seen, turned to or pressed (`ubLook`: its folder's listing, not the file, with the tag of the last answer; 1.8.235, once a minute before). A newer one is taken in when the data here is still what was last sent (`ubTake`): the boxes hear it by
  `exp7.watch`, nothing starts over, and what was here is kept as `atlas.beforeRestore`. When both changed it is a conflict as before: Restore or Replace.
- **A public data repo.** The platform makes a new data repo public (private from 1.8.62 to 1.8.218). An existing one stays as it is.
  In the open there: apps, views, screens, layouts, art, and the GitHub names in a share. Sealed: Budget's data and every app's.

### How a person's app runs (1.8.224)

The Shortcuts app's web view runs no script in a frame that loads something, a sealed one included, and an empty frame, which does run there, can
read the platform's page and the GitHub key in its memory. Nor can the platform ask which it is: a frame that loads leaves every frame made after it
with no script there. So a person's app runs apart, the same in every window (`Exp7Apart.run`, block `layout-apart`), so what works in one works in all:

- **Its code is in a worker**, one a box. A worker has no page and no way to one. It is made in the box's frame, so it has that frame's
  policy: no network, no address, no code from elsewhere. Storage is taken away before the app's code runs.
- **It has a page of its own there**: elements, text, `innerHTML`, selectors, classes, styles, events, inputs, templates, canvas (2D, and WebGL on
  one in the page's own markup), `data:` pictures, `matchMedia`, `ResizeObserver`, `requestAnimationFrame`. Each change is sent out and drawn in the frame.
- **The frame holds no script.** Its markup, and everything the worker asks for, goes through one rule (`attrOk`, `TAGS`): nothing that runs, loads from
  an address, sends or leads away. The worker is not trusted; what is not allowed is not done, and is said once.
- **Not there:** sound, `getComputedStyle`, `animate()`, `toDataURL`, `elementFromPoint`, module scripts, handlers written as attributes, WebGL on a canvas made
  later. Each fails where it is used, alone. Sizes are those of the last press, resize or change. `preventDefault` on a key or a touch works from
  its second time on; use CSS (`touch-action`) for the first.

`exp7`, the shared data, saving and the pages are as in any window. `exp7-jrender/tests/apart` checks it in a browser and in WebKit under that rule.

### The platform's own screens (1.8.220)

The top bar, the Apps list and the App page are the layout `platform`, made in the composer. Its file,
`exp7-platform/screens/platform.exp7-app.json`, is in the lean whole (`platform-screens`; the `layouts` tests compare them) and runs
as any layout app does, `exp7` its boxes' way out. Four things are the platform's:

- **They are written, not sealed (1.8.221).** The Shortcuts app shows a page in its own web view, whose rule for each load is: no script
  unless the frame is the main one (read from `WFWebViewController` on macOS 27.3). A sealed box there is a picture. The platform's and the
  launcher's boxes are this program's own code, so `host` with `own: true` writes each into an empty frame, which loads nothing and runs.
  Such a box could reach the page around it, so the tests refuse one whose code does (`tests/lib/reaches.mjs`). A person's layout app is
  never run this way: it stays sealed, and where no sealed box runs it says so after 3 seconds.
- **It fills the window** (`fill` of `Exp7LayoutApps.host`): each edge of a box keeps its distance from the artboard's edge it is nearer
  to, one unit being the window's width / 1200, or 430 px / 1200 in anything wider than a phone. A box on the artboard's own edge
  runs under a phone's notch and is told by how much.
- **The shell keeps its shared data.** It sets `platform.apps` (`[{ id, name, line }]`), `platform.open` (`{ id, name }`), `platform.me`
  (`{ initials, photo }`), `platform.safe` (`{ top, right, bottom, left }`, artboard units) and `platform.status` (why there is no app). A
  box setting `platform.open` and turning to page 2 opens that app; turning to page 1 is Back; `platform.account` true or false
  opens and closes the Account page (page 3 since 1.8.238). No other app's boxes reach these: each layout has its own shared data.
- **The open app is over the box `box1`** of page 2, wherever the layout puts it. With no app there, the box itself shows.

The GitHub key is never in a box: its field is the shell's own, over the frame a box draws. How the screens look is that layout's alone: it
is not a theme, and no colour of it is in the platform's page or in any other app. To change them: change the layout in the composer,
`finish_layout`, put the file in `exp7-platform/screens/` and in the lean, and release. Page and box ids the shell names are in `PLAT`.

**As the person's own app (1.8.247).** Matthew, 2027-01-01: "we make the platform an app that doesn't show on the app list and still stored in the app-data". `layouts/platform.json` in the data repo, pushed or
taken from another person, runs in the place of the screens in the lean (`platLook`, `platUse`, `platHost`).

- It runs apart, as any app of a person's, and not written: no code of it reaches the page or the GitHub key. So the original's boxes use nothing that is not there when apart.
- It needs the pages and boxes `PLAT` names (`platWhy`; the composer asks the same before a push). A file without them is not run, and why is said.
- The person's own run at once, and the shell asks whether to keep them. Another person's (by the note `exp7-app-v1/from/platform.json`, while the file is as it came) run only after a yes, each time the
  file is another one: their boxes can ask for what the platform's ask, `platform.ask` and `platform.remove`.
- The shell's own bar (`platBar`) asks, over whatever the screens draw, and has the original ones a press away when a box fails or nothing runs. Nothing goes back by itself.
- `platform.screens` `{ using }`, `own` or `original`, is there when the person has their own; `platform.ask` `screens` goes to the other.
- Kept on the computer: `platform|LOGIN`, the file said yes to, and the one put away. Signed out, the original ones run.

### Resident circuits and column scores (1.8.183, runtime upgrade phase 3)

A circuit is parsed, linked and checked once per circuit-wasm instance (`open`) and kept there under a handle. `score` and `fire`
then send only the handle, the call and the atlas, and answer exactly as before. `Exp7Lang.resident(c, atlas)` keeps an Atlas
with it. `Exp7Lang.scoreRows(c, name, names, cols[, atlas])` scores one function once per row from `Float64Array` columns,
giving a `Float64Array` (NaN where a row fails, each failing row listed). The language and its version (14) are unchanged.
See [runtime-upgrade.md](./runtime-upgrade.md).


## Loading: each declaration fails alone

When a circuit loads, each declaration is parsed and checked on its own. One that doesn't parse or fails a check is left
out, with its line, column and code, and the rest of the circuit loads:

| Code | Why |
|---|---|
| `PARSE` | it doesn't parse, including an old spelling (`==`, `!=`, `[a, b]`, `first[l]`, `score`, `fn`, `on`, `when`, `@a`, `delta`, `add`, `remove`, `ref`, a parameter or result with no type, `var X := E`), a new keyword used as a name (from language 13 a struct's field may be a kept word, as `then`), a tab in an indent, a block's lines not lined up, an `else`, `then` or `do` not lined up with its header, a named parameter or struct field with a default, an int too large for 64 bits and a `<#` with no closing `#>` (which leaves out only the declaration it is in) |
| `TYPE` | a value that isn't the type wanted: a result, an argument, a field, a `set`, an operator's operands (`int + float`), a comparison, text with `{X}` in it, a map's key or a list's index; `.k` on a map; a struct that holds itself (from language 13, it may through an option field, as a phase that holds its next phase); an `atlas` struct that holds an option, tuple, rational or task; a handler whose parameter a request can't give |
| `UNKNOWN_TYPE`, `UNKNOWN_FIELD`, `FIELDS` | a type name that isn't declared; a field or enum value that isn't there; a field not given or given twice when a struct is made |
| `NO_ATLAS` | it reads or changes the Atlas and the circuit declares no `atlas` struct |
| `USES_LEFT_OUT` | it uses a struct, enum or module that was left out, so it is left out too |
| `EFFECT` | effects that aren't one of computes, reads or transacts (none, two, or one Exp7 refuses), `<suspends>` with `<decides>`, a `<computes>` function that reads the Atlas, a `set` on the Atlas in a function that isn't `<transacts>`, a call to a function with a larger effect, a step that suspends in a function that isn't `<suspends>`, a handler that isn't `<transacts>` |
| `NAME_TAKEN` | a name declared twice (the first is kept), a built-in's or a type's name, a module named like another name, a local named like a module, a `using` given twice or of another circuit's module named like one here, a parameter, field or enum value named twice, an enum with no values, a handler subscribed to the same event twice |
| `FAILABLE_OUTSIDE` | a failable step outside a failure context, such as `F(Id:string)<reads>:int = Atlas.items[Id].amount`, `set Atlas.a = 1` outside one, `H(X:int)<computes>:rational = X / 2`, or `G(L:[]int)<computes>:int = first(X : L) { X }` |
| `SET_IN_FILTER` | a `set` in a `for` or `first` filter |
| `NOT_VAR` | a `set` on a name bound with `:=` or a parameter, not with `var` |
| `UNKNOWN_NAME`, `UNKNOWN_FUNCTION`, `NOT_A_FUNCTION`, `ARITY` | a name with no value, a call to (or a subscription of) nothing (an old built-in name is just unknown), a wrong count of arguments, a named argument not given, given twice or not the function's |
| `NOT_OPERAND` | `not` used as a value in a comparison or arithmetic (`not A = B`); write `not (A = B)` |
| `CALL_BRACKETS` | a failable call written with `( )`, or a pure one with `[ ]` |
| `BREAK` | a `break` outside a loop, or one that would leave a `for` or `first` body, a failure context or a `defer` |
| `RETURN` | a `return` in a failure context or a `defer`; a value returned from a `void` function, or none from one that gives a value |
| `UNREACHABLE` | a statement after `break` or `return` in the same block |
| `NO_EXIT` | a `loop` with no `break` or `return` in it, or with nothing but `break` |
| `DEFER` | an empty `defer`, one in a condition, or one whose body can fail |
| `CASE` | a `case` with no arms, a pattern of another type, a pattern given twice, `_` before the last arm or never reached |
| `SUSPENDS` | a step that suspends inside a larger expression, a failure context or a `defer` |
| `ARMS` | a `sync`, `race` or `rush` with fewer than two arms, or an arm that is a statement or doesn't suspend; a `branch` with nothing in it that suspends |
| `ARM_SET` | a `set` in an arm or a branch on a name from outside it |
| `SPAWN` | a `spawn` that isn't one call to a `<suspends>` function, or one in a failure context or a `defer` |
| `ACCESS` | a module or member with no `<public>` or `<internal>`, two of them, `<private>`, `<protected>` or an unknown one; a specifier outside a module; an `<internal>` member reached from outside its module, or an `<internal>` module of another circuit named in `using` |
| `MODULE` | a module that holds a module, a subscription or a `using` |
| `NO_MODULE` | `M.F` where M isn't a module here; a `using` of a module that isn't there, or of a circuit the request doesn't carry |
| `UNKNOWN_MEMBER` | `M.F` where M has no F |
| `AMBIGUOUS` | a name written alone that is in two places (this circuit or the module it is written in, and a module named in `using`) |
| `OWNER` | a `set` on a part of the atlas the circuit's app doesn't own (phase A1) |
| `UNLISTED` | a call to another circuit's shared write function the circuit doesn't list (phase A1) |
| `CALLS_LEFT_OUT` | it calls (or subscribes) a function that was left out, so it is left out too, found at load |

A failure's message says what is wrong and nothing more: "Peek is <computes> and reads the Atlas", "T isn't a var", "?By isn't given",
"+ can't take int and float", "y isn't given", "expected \"(\", found S".

## Bounds

Bound driven, as the design system is: every evaluation has known limits, and passing one is a `LIMIT` fault for that
handler or score alone.

| Bound | Value |
|---|---|
| steps in one handler or score (every pass of a `for`, `first` or `loop` counts) | 200,000 |
| numbers in one range | 200,000 |
| text inside `{...}` inside text | 16 deep |
| an `int` | 64 bits (past them `OVERFLOW`) |
| an `int` read from or written to JSON (the Atlas, a request, a score) | up to 2^53 - 1 either way |
| calls nested | 64 |
| nesting in the text (brackets, blocks) | 64 |
| JSON depth of the atlas and arguments | 256 |
| circuit text | 1 MiB |
| other circuits one request carries (`libs`), each 1 MiB at most | 16 |
| modules inside a module | none |
| parts a circuit owns, shared write functions it lists | 256 each, none twice |
| apps `Exp7AtlasApps` loads | 64 (each past it left out alone) |
| one request (circuit, atlas and arguments) | 64 MiB |
| WebAssembly stack | 8 MiB |
| tasks in one handler or score | 1,024 |
| a `RunPlan`: acts, stocks | 2,048, 1,024 |
| a `FindSchedule`: jobs, choices of one job, slots, `Changes` | 1,024, 64, 20,000, 100,000 |
| the request's clock | 86,400 seconds |

A 20,000-item atlas: a score over all of it takes about 60 ms in Node, a handler on one item about 40 ms, each including
passing the atlas in as JSON.

## Exp7Lang

```js
await Exp7Lang.ready;                    // true, or false when the module did not start (recorded, CIRCUIT_FAILED)
const s = Exp7Lang.load('shared', lib, [], ['chores'], []);  // uses no other circuit's modules, owns chores, lists nothing: never implied
const c = Exp7Lang.load('budget', src, [s], ['joys'], ['/shared/Tasks.Done']);  // using lines name /shared/M; each bad declaration recorded as CIRCUIT_INVALID and left out
const n = Exp7Lang.fire(c, 'Paid', { Bill: 'i7', Amount: 12 }, atlas, Exp7Lang.apply(atlas)); // { done, failed, tasks }
const v = Exp7Lang.score(c, 'Left', { Joy: 'fun' }, atlas);  // a <computes> or <reads> function's value, or Exp7Fail.FAIL
const p = Exp7Lang.propose(c, 'Paid', { Bill: 'i7', Amount: 12 }, atlas); // { ops, done, failed, tasks }: the ops, applied to nothing
Exp7Lang.check(src, [s], ['joys'], []);  // { decls, invalid, libs, owns, listed }, recording nothing
```

- Each handler subscribed to the event runs in its own `Exp7Fail` context, named `circuit:NAME:EVENT:LINE` with the
  subscription's line, so a test can force one to fail. A handler that works stages its ops; `apply(op)` runs for each only
  when its context and every context around it succeed.
  Called inside a larger context that then fails, the ops are dropped with it.
- A task that failed alone in a handler that worked is recorded as `CIRCUIT_FAILED` under the handler's context name
  ("a task failed alone and was rolled back, fault at line L, col C: CODE, ..."), and `tasks` counts them; a change left
  out with it is recorded the same way ("a change was left out when a task was rolled back, at line L, col C: UNDONE, ..."); the handler's ops still apply. In a
  score, each is recorded under `circuit:NAME:FUNCTION` and the score gives its value.
- An op is `{ op, path, value }` with `op` one of `set`, `delta`, `add`, `remove` and `path` as `a/b/c`; `delta` carries
  the signed amount, and `add` and `remove` one item each. Since 1.8.140 an emptied option field is `{ op: 'drop', path }`
  with no value: its key leaves its record. `Exp7Lang.apply(atlas)`
  applies ops to a plain JSON atlas. An op that no longer fits when it is applied (an earlier handler's op replaced its place)
  is recorded and left out alone.
- `propose` (since 1.8.141) runs an event's handlers as `fire` does, each in its own context, and gives back the ops the
  ones that worked made, in order, instead of applying them: the caller saves them (Budget's screens send them through the
  views host). Unlike `fire`'s staged `apply`, the ops come back when the handlers end, even inside a larger context.
- `check`, `load`, `fire`, `propose` and `score` are failable steps: they return `Exp7Fail.FAIL` when the language can't answer (the
  module did not start, a request over 64 MiB), recorded in the context around the call. `check` and `load` also fail when
  `uses` is not a list of loaded circuits, two different circuits in it share a name, or `owns` or `listed` is not a list
  of names (a part given twice, or past 256, fails in the language).
- `uses` lists the loaded circuits whose modules a circuit's `using { /circuit/M }` lines may name; a circuit records them
  and the circuits they use in turn as `libs` (`{ name: { src, owns, listed } }`) and every request carries them, at most 16.
- `check` lists each declaration: `{ kind: 'function', name, line, params, types, named, named_types, result, effects,
  decides }` (types written as in the circuit, `[]string`), `{ kind: 'struct', name, line, fields }` (each `F:t`),
  `{ kind: 'enum', name, line, values }` or `{ kind: 'subscribe', name, line, event, handler }` (`name` is the event).
- Failure codes added to `Exp7Fail`: `CIRCUIT_INVALID` (a declaration left out at load) and `CIRCUIT_FAILED` (a handler or
  score that failed, a task that failed alone, an op left out, the module not running).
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

Version 5 (1.8.128, Verse's types): checked in Chrome on Matthew's Mac (2026-11-29, the lean by its sha at 83ec15e, which
matches release.json, made-up data only). The platform booted with no failure recorded and no page error, and `Exp7Lang`
started at version 5 with WebGPU present. A circuit in V4 syntax did what it says: a struct made from an enum argument
(`{"x":2,"y":10}`), `Floor[7 / 2]` 3 and `Floor[-7 / 2]` -4, a float share of 3.5, an Atlas map read whole with an entry
that didn't fit left out, and the subscribed `PayBill` taking 12 and adding "paid", then failing alone with `IN_LIST` and
nothing applied when fired again. An enum argument that isn't a value and a float given as an int each failed with
`ARG_TYPE`, a zero share with `DIV_ZERO`, an Atlas value that isn't its type with `SHAPE` (not a fault), and a handler
writing an int past 2^53 as a `NUMBER` fault with the Atlas kept. `int + float`, a struct with a field not given, `var V := 1`,
`AsNumber` and an untyped parameter were each left out with a plain message, and the rest of the circuit worked. The test
page's storage was cleared after.

Version 6 (1.8.129, the rest of Verse's control flow): checked in Chrome 158 on Matthew's Mac (2026-11-29, the lean by its
sha at aced8e0, which matches release.json, made-up data only). The platform booted with no failure recorded and no page
error, and `Exp7Lang` started at version 6 with WebGPU present. A circuit in V5 syntax did what it says: `case` over an enum
and over text in the indented form, failing with `NO_MATCH` (not a fault) when nothing matched; `loop` and `break` counting
to 4; `return` out of a `for` giving 2, and -1 when nothing matched; two defers running last first (521); `if:` with two
conditions giving "mid" and "out"; a loop that never breaks ended by the step bound as a `LIMIT` fault; and the subscribed
`Keep` returning early with nothing proposed, then writing 6. A loop with no way out, a statement after `return`, a `defer`
that can fail, a `case` that can fail outside a failure context, an `_` never reached, a `break` out of a `for` and a tab in
an indent were each left out with a plain message, and the rest of the circuit worked. The test page's storage was cleared
after.

Version 7 (1.8.130, Verse's concurrency): checked in Chrome 158 on Matthew's Mac (2026-11-29, the lean by its sha at
433ad4a, which matches release.json, made-up data only, again after failed tasks were made to roll back). The platform booted with no failure recorded and no page error,
and `Exp7Lang` started at version 7. A circuit in V6 syntax ran on the request's own clock: two spawned tasks and the
handler wrote 10, 20, 30 in clock order; `race` gave the first arm (10) and cancelled the other; `sync` waited for both arms
(10, 20, then 1); `rush` gave the first arm and let the other finish while the call lasted (10, 11, 20); `branch` ran beside
the call and was cancelled when the call ended (10, 15); a score that races gave 1. A spawned task that overflowed failed
alone, recorded as `CIRCUIT_FAILED` in its handler's context, while the handler carried on and what the task wrote was
rolled back (the list held 20 alone); when the handler had removed an item that only the failed task added, that removal
was left out too and recorded as `UNDONE`, and the handler's later change was kept (30);
a `Sleep` past a day failed the handler as a `LIMIT` fault and nothing was kept. A function that sleeps without
`<suspends>`, a suspending call inside a larger expression, a `race` with one arm and `<suspends>` with `<decides>` were
each left out with a plain message, and the rest of the circuit worked. The test page's storage was cleared after.

Version 8 (1.8.131, Verse's modules and access specifiers): checked in Chrome 158 on Matthew's Mac (2026-11-29, the lean
by its sha at d4afdcb, which matches release.json, made-up data only). The page loaded with no page error and `Exp7Lang`
started at version 8. A circuit `shared` with a `<public>` module `Money` loaded clean; its public `Money.Twice` scored 8
from 4, and its `<internal>` `Money.Secret` was refused as a score. An app with `using { /shared/Money }`, loaded with
`shared` in its uses, scored 42 through `Money.Twice`, and `/shared/Money.Twice` was refused as a score of the app. An app
calling `Money.Secret` had that function left out with `ACCESS` (`/shared/Money.Secret is <internal>`) while its other
function loaded. The same app loaded with no uses left out both its using and the function that needed it with
`NO_MODULE`. Uses that weren't a list, or held something that isn't a loaded circuit, failed the load with `CIRCUIT_FAILED`.
The test page's storage was cleared after.

Version 9 (1.8.132, owners and shared write functions, with `Exp7AtlasApps`): checked in Chrome 158 on Matthew's Mac
(2026-11-29, the lean by its sha at 5bdd1f3, which matches release.json, made-up data only). The page loaded with no page
error and no failure recorded, Budget's calendar drew, and `Exp7Lang` started at version 9 with `Exp7AtlasApps` present. A
circuit owning `ledger` had its `set` on `Atlas.chores` left out with `OWNER` ("changes Atlas.chores, which this circuit
doesn't own"). A circuit owning `chores` shared `Tasks.Done`; a `ledger` circuit listing `/chores/Tasks.Done` marked a
chore done through it, and without the listing its caller was left out with `UNLISTED` and its subscription with
`CALLS_LEFT_OUT`. `Exp7AtlasApps.load` with a built-in `chores` app and four of a person's apps loaded `chores`, `ledger`,
`r1` and `r2` with owners `chores` and `ledger`; it recorded and left out, each alone, an app written for language
version 8, `ledger`'s claim on the built-in's `chores`, its listing of `Tasks.Count` (not a shared write function) and the
two uses that made `r1` and `r2` a ring. The loaded `ledger` app's circuit marked the built-in's chore done. The test
page's storage was cleared after.

Apps read from the repos (1.8.133, phase A2): checked in Chrome 158 on Matthew's Mac (2026-11-29, the lean by its sha at
cd285f7, which matches release.json, made-up data only, GitHub's answers made up in the page so nothing reached a repo).
The page loaded with no page error and no failure recorded, `Exp7Lang` started at version 9, the `builtin-apps` block read
as an empty list and the account panel had its apps line. With an `apps` folder holding `ledger.json` (a good app),
`broken.json` (not JSON), `old.json` (written for language version 8) and `readme.md`, the line read "Your apps: Test
ledger. Left out: apps/readme.md is not named ID.json; apps/broken.json is not JSON; old (written for language version 8;
the language is version 9)." and only `ledger` loaded. A second sync with nothing changed read no file again. A failed read
kept `ledger` and said "The apps loaded last keep running."; no folder gave "No apps of your own yet"; signing out
cleared the apps and the line. The test page's storage was cleared after.

The composer (1.8.134, phase A3): checked in Chrome 158 on Matthew's Mac (2026-11-29, the lean by its sha at 4fcdb5d,
which matches release.json, made-up data only). The page loaded with no failure recorded and the Apps picker listed
Budget, the Exp7 demo and the composer. Opening the composer showed the agent setup prompt, drawn on canvas in the
platform's look; Dismiss left the layers view. A view "Home" got three layers, each new one on top (House, Hills, Sky);
Up on the top layer and an empty layer name were each refused alone with their note and nothing changed (recorded as
`CIRCUIT_FAILED`); Down, Open, Back and Remove did what they say; the top layer's Up and the bottom layer's Down were
drawn disabled. A name typed into the live field and Add layer clicked put "Trees" on top and cleared the field. Agent
setup brought the prompt back and Copy prompt copied it ("Copied. Paste it into your agent."). Budget then opened as
before with the composer's slot hidden. The test page's storage was cleared after.

The bridge (1.8.135, phase A4): checked in Chrome on Matthew's Mac (2026-11-30, the lean by its sha at 71fab93, which
matches release.json, made-up data only). The real bridge can't run on his Mac from a cloud session, so the page's
fetch was given a stand-in bridge that answers exp7-bridge/1 the same way (it is tested for real in jrender). Opening
the composer showed the setup screen with the bridge code field. "zz" was refused with its note; a wrong code gave "The
bridge refused that code"; the right code linked, kept the code in the browser and moved to the layers view, which said
"Saved on this computer as drafts through the bridge." Of two drafts on disk, the good one loaded and the bad one was
left out alone with its reason. A new view and a new layer were each written to the bridge after the act; a draft the
agent changed showed within 2 seconds, and a draft the agent deleted took its view away. A bridge for composer 2 left the
composer working, unlinked, with `APP_INVALID` (offered 2, needed 1). Stopping the bridge unlinked it with a note. This
check found a bug: a layer added while the bridge was down was undone when it came back. After the fix (only a typed
code starts fresh), the layer added meanwhile stayed and was written once the bridge was back, and a draft the agent
changed meanwhile still won. The test page's storage was cleared after.

The atlas repo (1.8.136, phase A5): checked in Chrome on Matthew's Mac (2026-11-30, the lean by its sha at 174165b and
again at cf39eed, each matching release.json, made-up data only). The page's fetch was given a stand-in for GitHub's
contents API for `views/` (the real repo was not touched). The first read found no views folder and nothing was sent.
A view "Home" with two layers was not sent with one layer past its stages and was sent as `views/view1.json`
(`exp7-view/1`, top first) once both had passed; the layers view then said "Established: in your atlas repo" and each
row "Passed its stages". A new layer was not sent until it passed; moving and removing layers went to the repo at once.
With the repo's file changed meanwhile (a layer renamed, one added on top), removing a layer here wrote, read the
repo's file, joined both and wrote again, keeping both changes. With the second write failing too, the repo's version
stood, the composer said "Your atlas repo's version of Home stands. Your edit stays here as a draft and goes through its
stages again.", the view sent nothing, and once its layer passed again it was sent. A view another computer added came
in; a file that was not JSON and one not named `ID.json` were left out alone with their reasons. A write refused with
403 kept the view, said so and was not tried again until the view changed; a write with no network said it waits and
went on the next push. On a fresh page with no bridge, both views came in from the repo and showed as established,
with nothing sent. This check found two bugs: a file not named `ID.json` was named "my view.json.json" in the note, and
a view just written was read again on the next sync. Both were fixed (cf39eed), and the note was checked again on the new lean. The test page's
storage was cleared after.

The art stages (1.8.137, phase A6): checked in Chrome on Matthew's Mac (2026-11-30, the lean by its sha at faf4f0a, then
33676c1 and 770aa9b, each matching release.json, made-up data only). The page's fetch was given a stand-in for the
bridge that keeps drafts in memory (composer 2, `exp7-view-draft/2` only). In the layer's context view the brief was typed
and Start pressed with real clicks: run1 started, stage 1 said "Waiting on your agent." and the other seven "Waits for the
stage before it." When the agent wrote stage 1 (with an approval for it written into the draft too), the stage showed its
line and files with Approve and Ask for changes, and the approval in the draft was not taken. A change asked for by a real
click went into the draft as `asked`; the agent's new input put the stage back in review. Approve, clicked, opened stage 2
and wrote the approval into the draft. When the agent changed stage 1's input it went back to review and stage 2 waited;
when the agent put the approved input back, that approval counted again. The other stages were approved in turn and the last by a real click: the layer
passed and its view was what would go to the atlas repo (`exp7-view/1`), with no failure records. After a reload the
kept approvals were read back and the layer had still passed; kept approvals that were not whole counted for nothing and
the composer said so; a bridge for composer 1 left the composer unlinked with `APP_INVALID` (offered 1). This check found
two bugs: the draft kept an old `asked` until the next act (fixed in 33676c1: a draft read from the bridge is written back
where the composer's view differs), and the note that kept approvals could not be read was hidden by the bridge's note
(fixed in 770aa9b: they are read after the bridge links). Both were checked again on the new lean. The test page's storage
was cleared after.

1.8.138 (the art in the atlas repo) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded from the branch
at 02866af and again at 5e7f144 (its sha256 matching `release.json` each time), with a stand-in bridge and a stand-in
GitHub inside the test page's own fetch and made-up data only. A layer's eight stages were approved, the last with a real
click, with two art files in the Views stage (`art/sky.svg`, `art/sky2.png`): the page listed `art/`, wrote both files as
`art/SHA256.EXT` with the bytes the bridge gave, then wrote `views/view1.json` as `exp7-view/2` naming them, and the
context view said "Its art in your atlas repo". A second layer naming one file the repo already held sent only its new
file. With that file missing from the bridge, and then changed after it was approved, the view was not sent and the note
named the file ("is not the file that was approved"); with no bridge it waited for the next sync. After a reload, a
release kept in the browser went with its file, a kept release the repo already held was settled, and the kept decisions
were written again with none left. This check found that a stale note stayed after a push went (fixed in 02866af: the
note says which views went) and that kept releases outlived their push (fixed in 5e7f144). The test page's storage was
cleared after.

1.8.139 (Budget in the app format) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded from the branch
at 3c11b54 (its sha256 matching `release.json`), with made-up data only and no GitHub. The page loaded with no errors and
the language at version 9; the built-in apps loaded with Budget's circuit whole, owning `items`, `joys` and `components`
beside the composer's `views`. A made-up app listing Budget's three functions loaded and, on a made-up atlas, renamed an
item (its amount kept), showed it on the calendar and hid another; an empty name failed alone and changed nothing. A
made-up app claiming `items` was refused that claim and its set was left out (`OWNER`). Budget opened and drew its
calendar as before, and the composer made a view and a layer through its circuit. The test page's storage was cleared after.

1.8.140 (option fields) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded from the branch with its
sha256 matching `release.json`: no page errors, the language at version 10, and both built-in apps (language 10) loading
with the same owners as before. A made-up circuit with `act := struct{name:string, at:?int}` loaded with nothing left out.
On a made-up atlas a full `at` read as 7, an empty one (no key) failed alone, and a `null` failed; a whole record came
back as `{"name":"Swim"}`. Setting `at` wrote `"at":5`, emptying it took the key out and kept the record, and emptying it
on a record that wasn't there failed alone and changed nothing. Budget opened and drew its calendar, and the composer made
a view and a layer through its circuit. The test page's storage was cleared after.

1.8.141 (Budget's first own flow through its circuit) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded
from the branch with its sha256 matching `release.json`: no page errors and the language at version 11. On a made-up atlas
`Exp7Journal.budgetChange` gave the new owned item, its place on the asset board and its place on the calendar, and left
the atlas as it was; an empty name, a name over 60 characters, another kind, a negative amount, a short day, a taken id, an
unfit entry (`SHAPE`) and an atlas with no asset board each failed alone. `Exp7Lang.propose` gave a handler's op and applied
nothing. Budget opened and drew its calendar, and on its Add cash screen a made-up owned item (a name, 640, Owned) saved
through Budget's circuit: the item was on the asset board and the calendar and showed under Owned on the cash list. The
test page's storage was cleared after.

1.8.142 (Budget's second own flow, an activity or cost) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean
loaded from the branch with its sha256 matching `release.json` and the language at version 11. On a made-up atlas
`Exp7Journal.budgetChange` gave a new cost on days 1 and 15 of the month at 23:45, its place on the expense board and its
place on the calendar, and left the atlas as it was; an empty name, a negative amount, every 0 days, day 32, the same day
twice, a time that isn't HH:MM, a taken id, an unfit entry (`SHAPE`) and an atlas with no expense board each failed alone.
On Budget's add an activity screen a made-up activity (a name, 07:30, every 14 days, 3.50) saved through Budget's circuit:
the item had its repeat and time, was on the expense board and the calendar, and showed at 07:30 on the day's schedule.
One page error showed while moving the pointer between screens (`fillState` reading a layout that is gone, in code this
change doesn't touch). The test page's storage was cleared after.

1.8.143 (Budget's third own flow, pay with its deductions, and language 12) was checked in Chrome on Matthew's Mac on
2026-11-30, the lean loaded from the branch with its sha256 matching `release.json` and the language at version 12. On
Budget's add pay screen a made-up pay entry (a payee, gross 1,500.00, every 14 days, one 12.5% deduction, take-home
1,312.50 as the screen worked it out) saved through Budget's circuit: the item had its gross pay, its take-home and the
deduction without its amount, was on the income board and the calendar, and showed on the day's schedule; nothing was
recorded as failed. The same page error as for 1.8.142 showed while moving the pointer (`fillState`, in code this change
doesn't touch). The test page's storage was cleared after.

1.8.144 (Budget's fourth own flow, a debt) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded from the
branch with its sha256 matching `release.json` and the language at version 12. On Budget's add debt screen a made-up debt
(a creditor and purpose, balance 2,400.00, APR 9.5%, 12 payments 30 days apart, payment 210.30 as the screen worked it
out) saved through Budget's circuit: the item, named for what it is for and who it is owed to, had its balance, APR,
payments and level payment, was on the debt board and the calendar, and showed on the day's schedule; nothing was
recorded as failed. The same page error as for 1.8.142 showed while moving the pointer (`fillState`, in code this change
doesn't touch). The test page's storage was cleared after.

1.8.145 (the whole schedule editor through Budget's circuit, and language 13) was checked in Chrome on Matthew's Mac on
2026-11-30, the lean loaded from the branch with its sha256 matching `release.json` and the language at version 13. A
made-up weekly activity was added, then changed three ways in the schedule editor, each saved through Budget's circuit
with nothing recorded as failed: its first occurrence only (6.25 at 07:30, an override on that day), this and every
later occurrence from two weeks on (5.50, a new phase cut on that day), and its own schedule with no repeat (the item's
amount, day and repeat, its other values kept). The same page error as for 1.8.142 showed while moving the pointer
(`fillState`, in code this change doesn't touch). The test page's storage was cleared after.

1.8.146 (the day record screen through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean
loaded from the branch with its sha256 matching `release.json` and the language at version 13. A made-up activity every
14 days (6.00, all day) was added, then recorded on its first day as a different cost, this occurrence only: the day's
override read `actual`, outcome `changed`, the new amount and `unplanned: true`, and the day's schedule showed the new
amount. Recording the same day as planned then took the amount and `unplanned` off and left outcome `done`; the item's
own amount stayed 6.00. Both saved through Budget's circuit with nothing recorded as failed. The test page's storage was
cleared after.

1.8.147 (alternatives through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded
from the branch with its sha256 matching `release.json`. A first alternative was added to a made-up activity every 14 days
(6.00, all day) through the screens (category Exercise, a made-up name, preferred): the new item took the activity's type,
flow, amount and repeat, the activity's choices became the two of them under Exercise, and the new one was preferred.
On the new one's day item page, taking the mark off dropped `pref`, marking it preferred set it again, marking it
unavailable added it to `unavail` and dropped `pref`, and marking it available took it out. Each saved through Budget's
circuit with nothing recorded as failed. Accept on the requirements review recorded `DATA_MISSING` (step) because the
made-up activity is on no plan; that screen is unchanged in 1.8.147 and moves with the plan switch. The test page's
storage, its databases included, was cleared after.

1.8.148 (requirements through Budget's circuit, and language 14) was checked in Chrome on Matthew's Mac on 2026-11-30,
the lean loaded from the branch with its sha256 matching `release.json` and the language at version 14. A made-up
activity every 14 days (6.00), saved through Budget's circuit, was on the expense board, the calendar and the plan. In
the alternatives panel, through its own actions saved by Budget's views host: a first alternative under Exercise, which
had thrown before the `rd` fix found in this check; a requirement for it (80.00, once), an expense for that choice on
the expense board, the calendar and the plan; that requirement removed, off every board and out of the items; a
requirement for the activity (12.00), reused for the alternative on the requirements review, the copy on the expense
board, the calendar and the plan; and the answer changed to own, which took the copy away and left the requirement it
copied. Nothing was recorded as failed. The test page's storage, its databases included, was cleared after.

1.8.149 (the plan switch through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-11-30, the lean loaded
from the branch with its sha256 matching `release.json` and the language at version 14. With a made-up activity every 14
days (6.00), a first alternative under Exercise and a requirement for the activity (12.00), a proposal in the alternatives
panel to switch Exercise to the alternative, with that requirement answered Reuse, showed its after; Accept saved the
switch through Budget's circuit (the alternative in use, the activity kept as the one it took over from), the answer on
the alternative, and the copy for it on the expense board, the calendar and the plan, and closed the proposal. The
journal's Accept on the requirements review then switched back to the activity: the copy answered Reuse (a new copy for
the activity) and a requirement written on the review (9.00, once) made for the activity, on the expense board, the
calendar and the plan, and the alternative kept as the one it took over from. A switch with a requirement whose date
isn't a day was refused whole: nothing was saved, not even its copy, and the journal said the switch was not accepted.
Nothing else was recorded as failed. The test page's storage, its databases included, was cleared after.

1.8.150 (a new alternative from the panel through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-11-30,
the lean loaded from the branch with its sha256 matching `release.json`. With a made-up activity every 14 days (6.00) on
the calendar, the plan and the expense board, a first alternative in the alternatives panel (a new category Exercise, the
alternative 4.00 on the activity's schedule, marked preferred) went through Budget's circuit: Exercise took the
activity's place on the calendar, the plan and the expense board, with the activity picked, the method best and the
alternative preferred, and nothing was recorded as failed. A second alternative with a name of 61 characters saved
nothing, and the form stayed open saying the alternative was not accepted; with the name Yoga (3.00, once) it joined
Exercise's choices. The test page's storage, its databases included, was cleared after.

1.8.151 (an activity added from a day in the views through Budget's circuit) was checked in Chrome on Matthew's Mac on
2026-12-01, the lean loaded from the branch with its sha256 matching `release.json`. A made-up activity added from a day
in the views (6.00 every 14 days at 07:30) went through Budget's circuit: consumed, at its time, on the expense board,
the calendar and the plan, the form closed, and nothing was recorded as failed. One with a name of 61 characters saved
nothing, and the form stayed open saying the activity was not accepted; with the name Yoga (3.00, once) it was added
all day, in the same three places. The test page's storage, its databases included, was cleared after.

1.8.152 (the views' occurrence form through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-12-01, the
lean loaded from the branch with its sha256 matching `release.json`. On a made-up activity (6.00 every 7 days at 07:30),
the views' form changed one occurrence's cost and end time, moved this and later occurrences to 09:00 to 10:00 (a new
phase from that day), skipped one, and recorded a different cost with a note, which kept the planned amount it replaced
and showed the plan comparison; each went through Budget's circuit with nothing recorded as failed. A record with a note
of 501 characters saved nothing, and the form stayed open saying the record was not accepted. The test page's storage,
its databases included, was cleared after.

1.8.153 (the views' pay, debt and cash form through Budget's circuit) was checked in Chrome on Matthew's Mac on
2026-12-01, the lean loaded from the branch with its sha256 matching `release.json`. A made-up cash balance (250.00), a
debt (5,000.00 at 7.5% over 24 payments 30 days apart, its payments put on the calendar) and a pay (2,000.00 gross, 10%
deduction, every 14 days) went through Budget's circuit: the cash on the asset board, the debt on the debt board, its
payments (224.76, the last 224.88) made for it on the expense board, the calendar and the plan, the pay in Pay on the
income board, the calendar and the plan, and nothing was recorded as failed. Saving the debt again with nothing changed
saved nothing; taking its payments off the calendar took the payment item off everywhere and it went, the debt kept.
A cash balance with a name of 61 characters saved nothing, and the form stayed open saying the asset was not accepted.
The test page's storage, its databases included, was cleared after.

1.8.154 (the boards' own saves through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-12-01, the lean
loaded from the branch with its sha256 matching `release.json`. On a blank Budget, a made-up debt (1,200.00 with its
payments on the calendar) and a resource (Flour, 3 kg) went through Budget's circuit. Renaming the payments
`  Bike   monthly ` saved "Bike monthly"; Not a debt payment took their `payTo` off, and picking the debt put it back;
the resource taken away left the Resources list and went; Remove on the debt took it off every list, and the payments
stopped paying it. A rename of 61 characters and a payment for the resource (not a debt) each saved nothing, recorded in
`budget:RenameItem` and `budget:PaysDebt`, and nothing else was recorded as failed. The test page's storage, its
databases included, was cleared after.

1.8.155 (the boards' remaining saves through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-12-01,
the lean loaded from the branch with its sha256 matching `release.json`. On a blank Budget, `BudgetFlows` claimed only
the Cancel button, not Save, Create or the sign. A new item category, Groceries, went on the expense board and the plan
as an expense; one with a name of 61 characters saved nothing and kept the form open. On Groceries, Set values with the
amount `abc` saved nothing and said the amount is not a number; the repeat `weekly` and the day `Dec 5` each saved
nothing and kept the form open; 2026-12-05, once, -40.00 saved and put Groceries on the calendar; the sign made it
40.00; Set values with no day took the day off. With two made-up choices, taking off the preferred one took it off the
choices and the preference and it went, the other kept; taking it off again sent nothing. The long name, the repeat and
the day were recorded in `budget:NewCategory` and `budget:ItemValues`, and nothing else was recorded as failed. The test
page's storage, its databases included, was cleared after.

1.8.156 (the calendar's saves through Budget's circuit) was checked in Chrome on Matthew's Mac on 2026-12-01, the lean
loaded from the branch with its sha256 matching `release.json`. On a blank Budget, a new spending item, Coffee, 4.50 in
Treats on 2026-12-05 at 8, went on the expense board, the calendar and the plan as an expense of -4.50, once, at 08:00.
Spanned across 2026-12-10 to 2026-12-12 it took the first day and 3 days, all day, and the time went. Every 7 days from
2026-12-14 until 2027-01-31 took the new repeat. A new item with a name of 61 characters saved nothing and kept the form
open, recorded in `budget:CalendarNew`, and nothing else was recorded as failed. A new routine, Stretch, saved its own
ops without Budget's circuit. Remove on 2026-12-14 took Coffee off the calendar and the plan through `CalendarRemoved`
and kept it on the expense board. The test page's storage, its databases included, was cleared after.

1.8.157 (the composer's stage, composer 4) was checked in Chrome on Matthew's Mac on 2026-12-04, the lean loaded from the
branch with its sha256 matching `release.json`, with a stand-in for the bridge in the page that served a made-up
`exp7-view-draft/3` view, Home, of three layers: Sun and Sky, each with a made-up art pack from their first stage, and
Hill, with no run. Linked with a made-up code, the composer went to the layers view; Home showed Sky and Sun drawn in their
boxes from their art packs, with thumbnails in their rows, and Hill drew nothing. A press on Sun picked it and put the gizmo
on it. Dragging it moved it to x 303.38, y 118.31; its bottom-right handle scaled it to 189.21 by 189.21 with its top-left
corner kept; a drag just outside its top-left corner turned it 45.17 degrees. Each release wrote the draft once through the
bridge as `exp7-view-draft/3`. Hiding Sky left nothing behind the layers and wrote nothing. Picking Hill in the panel moved
the gizmo to its box. A new layer, Cloud, went on top with the view's bounds as its box (640 by 400 at 0, 0) and was
picked. At 390 wide the stage stacked above the Layers panel and shrank to fit. The only failure recorded was a bridge code
typed in the wrong shape, as it should be. The check also turned up an older error (since 1.8.86): hovering a node while
another was still lifted set that one down with no centre, which threw on every frame; each now settles about its own
centre, and the same check at that commit showed no errors. The test page's storage, its databases included, was cleared
after.

1.8.161 (layers share depths, views removed, x and y, the grid, composer 6) was checked in Chrome on Matthew's Mac on
2026-12-05, the lean loaded from the branch with its sha256 matching `release.json`, with a stand-in for the bridge in the
page for composer 6, linked with a made-up code. A new view, Scene, took three layers, Hill, Sun and Cloud, each on its own
depth (rows "Depth 1 of 3" to "Depth 3 of 3", the top row's Up and Join above and the bottom row's Down greyed). Join above
on Sun, in the same box as Cloud, was refused with "That layer did not join the depth above: it would overlap Cloud, which
is on that depth." Sun's typed x of 330 and Move put it beside Cloud, and Join above then gave both "Depth 2 of 2, beside"
the other, with Hill at "Depth 1 of 2". A typed x of 100 for Sun was refused with "That layer did not move: it would overlap
Cloud, which is on that depth." Up on Hill took it past the shared depth, to "Depth 2 of 2", with Cloud and Sun at "Depth 1
of 2". Show grid drew the 20 pixel grid, and a drag of Sun put it at x 360, on a line. Remove view asked first ("Remove
Scene and its 3 layers?"), Keep it left it, and Remove it took the view off and sent `DELETE /drafts/view1`, leaving no
draft. No failure was recorded. The check also turned up an older error: a button hovered or pressed and then greyed by the
next layout (Join above on the top depth, Up on the top layer), or a row then gone, made the next hover throw; that node now
goes back at rest, and the same check at that commit showed no errors. The test page's storage, its databases included, was
cleared after.

1.8.162 (the stage stays put after a drag, whole grid cells) was checked in Chrome on Matthew's Mac on 2026-12-05, the lean
loaded from the branch with its sha256 matching `release.json`, with a stand-in for the bridge in the page for composer 6,
linked with a made-up code. First the bugs on main (1.8.161): a new view, Scene, with one layer, Hill, dragged right was
saved at x 110 but drawn back in the centre of the stage, and Show grid drew a cut row along the top and a cut column down
the left. On 1.8.162 the same drag left Hill where it was let go (x 110), a drag back left left it at x -70, and with the
20 pixel grid showing a drag put it on a line (x 0) where it was dropped. The grid's first and last lines closed every edge,
top, left, bottom and right, with whole cells only. No failure was recorded and the console showed no errors. The test
page's storage, its databases included, was cleared after.

1.8.163 (Move moves the layer, and a drag on the stage never scrolls the page) was checked in Chrome on Matthew's Mac on
2026-12-05, the lean fetched at its commit and its SHA-256 matched, with a stand-in bridge and made-up data (view Scene,
layer Hill, 320 by 320 at 0, 0). On 1.8.162 a drag up 150 pixels on Hill scrolled the page 150 and left Hill at y 0, a drag
across moved Hill to x 140 but framed the stage again so Hill stayed in the middle, and Move to x 400 did the same. On
1.8.163 a drag up 80 left the page where it was and moved Hill to y -80, a drag across moved it to x 100 with the page and
the stage frame unchanged, Move to x 200 and then to x 1200, y 600 put Hill there with the stage zooming out to take it in
(it was not put back in the middle), the mouse wheel over the stage still scrolled the page, and with the grid shown a drag
up and left kept the page and the grid where they were and moved Hill to x 840, y 440. No failure was recorded. The iframe,
the budget-app-v1 and exp7-platform-app-v1 databases and the page's storage were removed and the tab closed afterwards.

1.8.164 (A view saved as an app) was checked in Chrome on Matthew's Mac on 2026-12-06, the lean fetched at its commit and
its SHA-256 matched, with a stand-in atlas repo and made-up data (view Sunny hill with three layers, Sun, Hill and Sky, each
with its own art in the repo, and an `exp7-app/1` record, Old app). The composer showed the App name field and Save as app
under the established view. Saving it as "Sunny hill app" wrote apps/app1.json as `exp7-app/2` with views `["home"]`, an
empty circuit and the language version, cleared the field and said it was saved. Apps then listed Sunny hill app ("Your
app · 1 view") after Budget, Exp7 and the composer, and left Old app out. Opening it drew the view's three layers from their
art in the repo, at 1080 and at 390 pixels wide. The check found the app's page drawing 32 pixels wider than its padding
(the page scrolled sideways at 1080); the canvas now sits in its own box inside the padding, and on the fixed lean the page
no longer scrolled sideways at either width. No failure was recorded. The iframe, the budget-app-v1 and
exp7-platform-app-v1 databases and the page's storage were removed and the tab closed afterwards.

1.8.165 (Groups of layers) was checked in Chrome on Matthew's Mac on 2026-12-06, the lean fetched at its commit and its
SHA-256 matched, with a stand-in atlas repo and made-up data (view Sunny hill with three layers, Sun, Hill and Sky, each with
its own art in the repo). Ticking Sun and Hill and pressing Group with the name "Sunny hill pair" wrote groups/group1.json
with the two layers' boxes moved into the group's 320 by 190 space, and the view in the repo became one copy of group1 above
Sky. The check found the stage then drawing only Sky: once a copy was in the repo, reading the layers' art stopped at the
copy, which has no art of its own. On the fixed lean the group's Sun and Hill drew in the copy. Place copy added a second copy
on top and Place instance added Sun and Hill as the view's own layers, each with its art loaded. Changing group1.json in the
repo (named "Pair two", Sun taken out) and reading the groups again made both copies read "A copy of Pair two" and draw only
Hill, while the instance's Sun stayed. Ungroup on the first copy put an instance of the group as it now is (Hill) in its
place, and the repo file matched the view. No failure was recorded. The iframe, the budget-app-v1 and
exp7-platform-app-v1 databases and the page's storage were removed and the tab closed afterwards.
