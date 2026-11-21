# exp7-circuit: the Exp7 circuit language

The Exp7 circuit language v1 (exp7-platform `docs/circuit-language.md`): a Verse-like text language for rules over an app's
atlas, with failure built in as Verse's `<decides>` is. Parser, checker and evaluator, no dependencies, compiled to
WebAssembly with no imports. The platform's host, `Exp7Lang` in the lean's `circuit-lang` script, sends one JSON request and
reads one JSON answer (`handle` in `src/lib.rs`).

- `src/lex.rs`, `src/parse.rs`: tokens and the syntax tree. Each declaration is parsed alone; one that fails is listed and
  the rest parse.
- `src/check.rs`: load-time checks, declaration by declaration. The central one: a failable step only inside a failure context.
- `src/eval.rs`: the evaluator, with a write journal for rollback and the bounds (steps, call depth).
- `src/json.rs`: values and a bounded JSON reader and writer.
- `tests/lang.rs`: `cargo test`.

Build: `rust/tools/build_lang.sh` (runs the tests, builds `wasm32-unknown-unknown` at opt-level z, then `wasm-opt -Oz`;
`WASM_OPT` overrides the wasm-opt path) writes `rust/web/circuit.wasm`. The committed module was built with rustc 1.97.0 and
wasm-opt 123 and rebuilds byte for byte. `tools/embed_lang.py LEAN` puts it into a lean HTML; `--check` compares.
`tests/layer-lang.mjs` checks the module the lean carries and the host.
