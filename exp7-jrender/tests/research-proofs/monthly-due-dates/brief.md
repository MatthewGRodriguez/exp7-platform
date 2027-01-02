Bills box. One bill: Rent, $1,200 a month, due on the 31st. The first payment is due on 2027-01-31.

- Show the bill's name and amount, and the next 6 due dates starting with the first, worked out when the box starts.
- Each due date is written as `YYYY-MM-DD` in an element of its own with the class `due`, in order, earliest first.

One self-contained HTML file: scripts and styles inline, nothing loaded from outside. It fills its box (100% wide and high, no outer margin) and works at any size; text shrinks to fit rather than being cut off. `globalThis.exp7` is there from the start; this box needs nothing from it.
