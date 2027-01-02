# Set structures that keep agents from looking further

Round 1, 2027-01-02. Matthew asked to "review the current repo for anything that goes against this and instead defines set structures": places where the repo fixes one way to do something, where an agent could instead look at what others found and learn from it.

Line numbers are on `main` at 17f672a (platform 1.8.253, composer 0.42.0). Nothing here is changed by this round's pull request except where it says so. Each suggestion keeps his rules: no fallbacks, strict fail and carry on, bounds on everything, swappable art, shrink to fit.

A rule that keeps an app safe or sealed (a built box loads nothing from outside, runs sealed, can't reach the GitHub key) is not a set structure in this sense. It limits what a box does, not what an agent may learn before it builds one, so it is left out of this list.

## The list, most important first

1. **The optional skills are the only place an agent is pointed to for craft.** `exp7-composer-mcp/src/composer.ts:44`: "list this server's optional skills and read the matching one before you build that box". Nothing told an agent it may look further, or that Exp7 keeps its own findings anywhere. *Changed in this round:* a second line points to the optional `find_prior_work` and says the agent's own search is fine too.

2. **Skills come from one folder, fixed in the package, and the whole composer stops without it.** `exp7-composer-mcp/src/server.ts:90-93`: the server will not start if `skills/` is missing or has no skill. The skills are optional advice, so under strict fail and carry on a missing folder should fail alone: the composer starts, and the skills list says why it is empty. There is also no way for a person to add a folder of their own notes. *Suggestion:* let `--skills FOLDER` be given a few times (8 at most), each folder failing alone with its reason logged. Not changed: it changes how the server starts, which is his call.

3. **The 3D skill reads as a ban on looking outside.** `exp7-composer-mcp/skills/3d-characters/SKILL.md:23`: "Do not wire outside repos, paid services or online APIs." It is meant for what goes into a box (a box loads nothing), which `write_result` already says. Read alone it also forbids learning from outside work. *Suggestion:* "Learning from outside work is fine; the box itself loads nothing from outside and wires in no paid service." Not changed: the skill came from Ash's and Cursor's blind picks, so the wording is theirs to agree to. *Changed since, when Matthew asked for it: line 23 now says learning from outside is welcome, and that the limit is on the built box.*

4. **The design system says components are the only way to build a screen.** `docs/design-system.md:247` ("Components are the only way a screen is built"), with a fixed set of components in 6.1 and one complete token set per app in 5.1 and 5.2 (line 223). These were decided on 2026-11-14 for the Budget app, which is paused; the composer's boxes are built as free HTML or SVG and use none of it. An agent that reads the doc may take it as binding on every box. *Suggestion:* say at the top of sections 5 and 6 what they cover now (the platform's own design code, the paused apps), and that composer boxes are not held to them. His decision, so not changed. *Changed since, when he asked for it: the top of the doc and sections 5 and 6 say so.*

5. **Time is always placed by the platform's planner, "never a search of your own".** `exp7-composer-mcp/src/composer.ts:138`, in `write_result`. One planner for everything in time keeps apps alike and tested, which fits his rules. But it also stops an agent from bringing in a better way it finds. *Suggestion:* keep the rule, and add that when the planner can't do what a brief needs, the agent says what is missing (and what it found on it) rather than working around it, so the planner can grow. Not changed.

6. **The composer's words are written for one person.** `exp7-composer-mcp/src/composer.ts:25` and on: the instructions say "Matthew" and "he" throughout (on 26 lines), while the README now offers the composer to anyone, with a platform of their own (1.8.253). Another person's agent reads instructions about Matthew. *Suggestion:* "the person" in the instructions. Not changed.

7. **Splitting a box follows one fixed recipe.** `exp7-composer-mcp/src/composer.ts:31`: "Look for all four each time" (boxes, pieces, states, pages), 2 to 16 boxes. The bound of 16 is a bound and fits his rules. The four kinds are a good frame, but written as a procedure. *Suggestion:* leave it. It works, and the split tests rest on it. Listed only so the next round can check whether it still fits.

## Smaller ones

- `write_result` names `examples/day` and `examples/todo` as the examples to copy for the planner and for apps that work together (`composer.ts:138`). Good starting points; a later round could add research notes on other ways, which `find_prior_work` would then find.
- `exp7-apps-mcp` has no fixed prompts or reference lists of this kind.

## What to look at next round

Whether items 2, 3 and 4 were taken up, and whether any new skill or note fixes a way of working instead of offering one.
