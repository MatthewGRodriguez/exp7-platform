# Habit trackers and streaks: what a missed day should do

Round 2, 2027-01-02, from the hourly research round. The composer made a Streaks habit test app on 2026-12-21, and round 1 found OpenAlex thin for "habit tracker, streak" (1 of 5 useful). This round looked further, in design writing as well as papers.

## What the research and design writing say

- **One missed day does not undo a habit.** Lally et al. (2010, UCL, 96 people over 12 weeks): a new daily habit took 66 days on average to become automatic (18 to 254), and missing one chance did not materially set it back.
- **People stop tracking for reasons a reset makes worse.** Epstein et al. (CHI 2016, 193 surveyed, 12 interviewed): the most common reason to stop was the effort of collecting the data; others were what the data showed, poor data and changes in life. After stopping, some felt guilt or frustration, some felt free, some kept the habit. The authors suggest ways to pick it up again rather than reminders that point at the lapse, and allowing a "happy abandonment".
- **Streaks count days, and a small daily bar keeps more people going.** Mobbin's study of 859 streak designs (2026): nearly all count days. It cites Duolingo's own results: one lesson in place of the full goal gave 40% or more 7-day streaks; two freezes in place of one brought 200,000 more people back a day; a streak shared with a friend made the lesson 22% more likely. These are one company's numbers, not controlled studies.
- **Ways apps soften a miss**: a pause of up to 14 days (Alma), a freeze that refills each month (Paired), a repair mark on a missed day (Finch). None of these is measured.

## What this means for a habit or streak box in Exp7

Advice to learn from, not a rule.

1. Keep a miss as a miss: show the day missed and keep the count of days done. The miss fails alone and the rest carries on, as strict fail and carry on has it.
2. Make the daily bar the smallest thing that counts, and let the person set it.
3. A freeze, pause or repair is one piece with its own bounds and swappable art, not a hidden rule that rewrites the count.
4. Show the way back after a gap before any reminder of the gap.

## How it was tested

- `find_prior_work`, place `exp7`, offline, composer 0.43.0: "habit tracker streak missed day" and "streak freeze repair" give this note first. The research test layer passed (25 of 25).
- Side finding: for "stylized 3D character idle breathing", a line of round 1's note now ranks above the 3d-characters skill's item 6, so a skill backed by Exp7's tests does not always come first.
- Not tested: a blind pick of a box built with and without this note (needs the Mac); live OpenAlex and GitHub (the cloud machine can't reach them).

## Sources

- Lally et al. 2010, via UCL: https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit and https://core.ac.uk/download/70653523.pdf
- Epstein et al., CHI 2016: https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074
- Mobbin, a study of 859 streak designs: https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs
- Smashing Magazine, 2026, designing a streak system: https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/
