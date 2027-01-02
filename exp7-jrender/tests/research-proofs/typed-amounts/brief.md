Expenses box, the whole screen of a phone app.

- A field for the name of an expense (`#name`), a field for its amount (`#amount`) and an Add button (`#add`).
- The expenses added so far, one `li` each in a list `#list`, with their name and amount.
- The running total of the amounts, in `#total`.

One self-contained HTML file: scripts and styles inline, nothing loaded from outside. It fills its box (100% wide and high, no outer margin) and works at any size; text shrinks to fit rather than being cut off. No fallbacks: what can't be done fails and says why, and the rest keeps working. `globalThis.exp7` is there from the start; this box needs nothing from it.
