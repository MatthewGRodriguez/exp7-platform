# Rules for agents

- Every change goes in a pull request. The owner merges. Never merge or force-push.
- Never put keys, tokens, passcodes or real financial data in the repo, in tests or in built apps. Tests use made-up data.
- The owner's real data is read only, and never shown to an agent without the owner asking.
- Strict fail and carry on: what fails, fails alone and says why, and the rest keeps working. No fallbacks.
- Everything has bounds: sizes, waits and lists have a stated limit.
- Apps have to work in the Shortcuts app on iPhone and Mac, not only in a browser.
- Art must be swappable everywhere: anything drawn that isn't live text can be replaced with other art.
- Layouts shrink to fit what they are given. Nothing is cut off or spills out.
- The platform (`exp7-platform/exp7-platform-lean.html`) stays one HTML file to download. Never split it into source files.
- Tests live only in `exp7-jrender/tests/`. The one exception is the Rust code's own `cargo test` tests, which stay with their crate in `exp7-jrender/rust/`.
- Show the owner new artwork or a new visual direction before building it.
- Ask before changing anything on the owner's computer outside this repo.
- Say plainly what was tested, and what was not.
- Write to the owner in plain words.

What is where, and how to build, test and release, is in [README.md](README.md).
