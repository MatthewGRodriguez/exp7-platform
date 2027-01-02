# Typed money amounts: take the formats people type

Round 11, 2027-01-02, from the hourly research round. For any box with a field where a person types an amount of money or another number (the Budget app, expenses, bills).

## What the prior work says

- **People type amounts the way they see them written**: "1,200.50", "$4.25", " 950 ". The W3C's cognitive accessibility design pattern "Accept different input formats" asks forms to take the formats people use, not one the form chose.
- **Forgive the format, not the meaning.** Jenifer Tidwell's Forgiving Format pattern and Baymard Institute's guidance on restricting input characters: let people type in their own form, and read it; don't reject a comma or a currency sign.
- **`<input type="number">` loses what people type.** A browser empties a number field whose text has a comma or a currency sign, so "1,200.50" reads as nothing. The GOV.UK Design System stopped using it for this reason.

## What this means for a box in Exp7

Advice to learn from, not a rule. Use a text field with `inputmode="decimal"` (a phone still shows the number keys), take out grouping commas, currency signs and spaces, then read the number, and keep money in whole cents. This is not a fallback: what is left must still be a valid number, or the entry fails and says why.

## Sources, as the round gave them

- W3C WCAG cognitive accessibility patterns, "Accept different input formats": https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p08-input-formats
- Jenifer Tidwell, Forgiving Format: https://www.mit.edu/~jtidwell/language/forgiving_text_entry.html
- Baymard Institute, restricting field input characters and formatting: https://baymard.com/guidelines/659-restricting-field-input-characters-and-formatting
- GOV.UK Design System, on not using `type="number"`
