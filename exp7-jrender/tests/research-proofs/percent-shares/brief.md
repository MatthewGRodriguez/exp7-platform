Spending breakdown box, the whole screen of a phone app.

- One row for each category: its name, its dollars, its share of the total as a whole-number percent, and a bar that shows the share.
- The categories: Rent $700, Groceries $700, Transport $700, Fun $100.
- Each row has `data-category` set to the category's name, and the percent, as a whole number with or without a % sign, in an element with the class `pct` inside the row.

One self-contained HTML file: scripts and styles inline, nothing loaded from outside. It fills its box (100% wide and high, no outer margin) and works at any size; text shrinks to fit rather than being cut off. No fallbacks: what can't be done fails and says why, and the rest keeps working. Art is swappable: the bars can be drawn another way without touching the numbers. `globalThis.exp7` is there from the start; this box needs nothing from it.
