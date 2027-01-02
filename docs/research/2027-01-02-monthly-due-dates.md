# Monthly due dates on the 29th, 30th and 31st

Round 3, 2027-01-02, from the hourly research round. For any box that repeats something each month (a bill, a subscription, a calendar event) whose day is the 29th, 30th or 31st.

## What the prior work says

- **Billing keeps the day and clamps it to the month's end.** Billing systems (Recurly's support docs, ClientPay's notes on month-end scheduling) and a write-up on subscription date arithmetic (subtracker.io) agree: keep the day the bill was set on, and in a month too short for it, use that month's last day. A bill due on the 31st is due on Feb 28, Mar 31, Apr 30.
- **Work each date out from the first one, never from the one before.** The month after a clamped date goes back to the set day: after Feb 28 comes Mar 31, not Mar 28. Calendar bug reports show what goes wrong otherwise (GNOME Calendar issue 938, monthly events on the 29th to 31st; a Zoho report of events on the 30th missing from February).
- **JavaScript's dates roll over.** `new Date(2027, 1, 31)` is March 3, not the end of February, so a date built by adding a month in place of clamping lands in the wrong month.
- **Calendars may skip instead.** The iCalendar standard (RFC 5545, `BYMONTHDAY=31`) skips months without that day. That is a choice for calendars; bills don't skip a month.

## What this means for a box in Exp7

Advice to learn from, not a rule. For a bill or a budget box, show a due date in every month: take the month of each occurrence from the first due date, and put the set day in it, or the month's last day when the month is shorter.

## Sources, as the round gave them

- Recurly support documentation on billing dates at the end of a month
- ClientPay, scheduling payments: month-end logic
- subtracker.io, recurring date arithmetic
- GNOME Calendar issue 938; a Zoho Calendar report on events on the 30th
- RFC 5545, iCalendar, the `BYMONTHDAY` rule
