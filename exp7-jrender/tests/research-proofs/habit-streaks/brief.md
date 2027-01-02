Habit tracker box. The box is the whole screen of a phone app.

- One habit, named by `exp7.get('habit').name`.
- Show the current streak as a big number, and the last 14 days as a row of day marks, today last.
- A press on today marks it done, or not done again.

Data, shared with other boxes:

- `exp7.get('habit')` is `{ name, days }`, where `days` lists the dates done, each as `'YYYY-MM-DD'`. When today is pressed, put it back with `exp7.set('habit', ...)`.
- Today is `exp7.get('today')`, as `'YYYY-MM-DD'`.

So that the app can be tested: each time the streak you show changes, put that number in `exp7.set('habit.shown', n)`, and give each day mark `data-day="YYYY-MM-DD"` and `data-done="yes"` or `data-done="no"`.

One self-contained HTML file: scripts and styles inline, nothing loaded from outside. It fills its box (100% wide and high, no outer margin) and works at any size. `globalThis.exp7` is there from the start: `get(key)` and `set(key, value)` are the shared data (any JSON), `watch(key, f)` calls `f(value)` now and at each change.
