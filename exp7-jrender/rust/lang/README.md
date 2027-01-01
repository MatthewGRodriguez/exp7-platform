# exp7-circuit: the Exp7 circuit language

The Exp7 circuit language, version 12 (exp7-platform `docs/circuit-language.md`): a Verse-like text language for functions and
event handlers over an app's atlas, with failure built in as Verse's `<decides>` is, written in Verse's surface syntax
(phase V1 of matching real Verse, Exp7 1.8.125), Verse's declarations, effects and `Event.Subscribe` (phase V2, Exp7
1.8.126) and Verse's state: `Atlas`, `var`, `set`, options, `map{}` and tuples (phase V3, Exp7 1.8.127), through Verse's option fields, saved as their value or as a missing key (phase O1, Exp7 1.8.140), a `set` that doesn't write over a map entry the circuit can't read (Exp7 1.8.141), a `Sum` of floats that is a float even when the list is empty (Exp7 1.8.143), and stricter than official Verse about failing first and carrying on. Parser, checker and evaluator, no dependencies, compiled to
WebAssembly with no imports. The platform's host, `Exp7Lang` in the lean's `circuit-lang` script, sends one JSON request and
reads one JSON answer (`handle` in `src/lib.rs`).

- `src/lex.rs`, `src/parse.rs`: tokens and the syntax tree. `<# #>` comments are blanked first, keeping lines and columns;
  then each declaration is parsed alone, and one that fails is listed while the rest parse. Text with `{X}` in it is lexed
  and parsed where it sits.
- `src/check.rs`: load-time checks, declaration by declaration: effects (exactly one of computes, reads, transacts, no
  default, and no call to a larger effect), a failable step only inside a failure context (a `<decides>` body), named
  arguments all given once, a subscription's handler a `<transacts>` function, and `set` only on a `var` or the Atlas.
- `src/eval.rs`: the evaluator, with a write journal and an undo log for vars, for rollback, and the bounds (steps, call
  depth). A list or a text is added to where it lies, and the undo log keeps only the part a change replaced (1.8.244).
- `src/json.rs`: values and a bounded JSON reader and writer. Lists and maps share their items between copies (`Rc`) and a
  change copies one first (`Rc::make_mut`), so a copy costs nothing and each still behaves as its own value.
- `tests/lang.rs`: `cargo test`. Exp7's own tests; none are copied from Verse's.
- `tests/scaling.rs`: that building a list, a text or a map in a loop takes time in a line, not the square, with generous
  bounds, and that values stay values. `cargo test --release --test scaling -- --ignored --nocapture` prints timings.

Build: `rust/tools/build_lang.sh` (runs the tests, builds `wasm32-unknown-unknown` at opt-level z, then `wasm-opt -Oz`;
`WASM_OPT` overrides the wasm-opt path) writes `rust/web/circuit.wasm`. The committed module was built with rustc 1.99.1 and
wasm-opt 133 (1.8.244; before, rustc 1.97.0 and wasm-opt 123); other versions build a module that works the same and may
differ in its bytes. `tools/embed_lang.py LEAN` puts it into a lean HTML; `--check` compares.
`tests/layer-lang.mjs` checks the module the lean carries and the host.
