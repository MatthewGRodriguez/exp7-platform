# Percent shares that add up to 100

Round 14, 2027-01-02, from the hourly research round. For any box that shows several shares of one total as whole percents side by side: spending by category, a pie or bar breakdown, votes.

## What the prior work says

- **Rounding each share on its own often shows 99% or 101%, and people notice.** Three equal shares of $700 and one of $100 are 31.82% each and 4.55%; rounded one by one they show 32 + 32 + 32 + 5 = 101. Jon Peltier's "Pie chart rounding in Excel" (peltiertech.com) and a fix to the d3pie chart library (pull request 178) deal with exactly this.
- **The largest remainder method fixes it.** It comes from sharing out seats in a parliament (Hamilton's method), and Wolfram's RoundedPercentageShare uses it: round every share down, then give the points still missing to 100 one each to the shares with the largest fractions, ties in list order. Each shown percent stays within 1 of its exact share, and they add up to 100.

## What this means for a box in Exp7

Advice to learn from, not a rule. Round the labels with largest remainders, and size each bar by its exact share: only the words use the rounded numbers. Under strict fail and carry on, a row left out for missing data is left out of the total too, before rounding.

## Sources, as the round gave them

- Jon Peltier, Pie chart rounding in Excel, peltiertech.com
- d3pie, pull request 178: https://github.com/benkeen/d3pie/pull/178
- Wolfram Function Repository, RoundedPercentageShare
- The largest remainder (Hamilton) method of apportionment
