# Budget: implementation prompt (current through 1.8.70)

**Base:** `MatthewGRodriguez/exp7-platform`, branch `main`, SHA `54d0b1e` (release 1.8.70). Much of this prompt has already landed in 1.8.62–1.8.70; treat every item as a requirement to verify and finish, not as new work to redo. The agreed behaviours in `docs/budget-direction.md` and `BUDGET_DIRECTION.md` still stand. This prompt adds phone-first layout and closes gaps found against those documents.

The items below are requirements, not claims about the current implementation. Do this work in the order given. Keep the existing architecture: views host → JRViews → JRender. Improve the real Exp7 views. No substitute app, disconnected demo, or second renderer.

Branch from current `main`, open a pull request, and bump the platform version in the usual way (`release.json` and the lean file). Do not merge unless you are told to.

The 13 approved phone-study ZIPs are in the `studies/` folder of this bundle:

- `budget-phone-schedule-editor-20261111.zip`
- `budget-phone-debt-entry-20261111.zip`
- `budget-phone-pay-entry-20261111.zip`
- `budget-phone-resilience-calendar-20261111.zip`
- `budget-phone-home-20261111.zip`
- `budget-phone-plan-alternatives-20261111.zip`
- `budget-phone-cash-owned-20261111.zip`
- `budget-phone-day-item-path-20261111.zip`
- `budget-phone-monthly-expenses-20261111.zip`
- `budget-phone-add-item-20261111.zip`
- `budget-phone-add-alternative-20261111.zip`
- `budget-phone-plan-switch-review-20261111.zip`
- `budget-phone-date-picker-20261111.zip`

These are static studies. Follow them for structure, grouping, type scale, and tap-target size. Do not paste them in as production artwork, and do not invent a new visual system.

---

## 1. Phone-first layout

Portrait, 390 pt wide, is the primary layout. Type must stay readable: body at least 17 pt, secondary at least 15 pt, captions 13 pt only. Every tappable control is at least 44 pt high, with a full-width hit area. Content scrolls. Do not shrink type or targets to fit a phone screen.

Then let the same single-column journal design fill wider screens. The old three-column layout and the legacy calendar/plan/timeline components are removed completely; only the new journal design remains at every width. The mini month is the only month calendar on every width; there is no full-page month view.

The thirteen studies show:

- **Schedule.** A day-schedule row, and a full-page editor reached with a back control, grouped as Item, Timing, Repeat, Amount, and Scope (this occurrence only, or this and future).
- **Debt.** Labelled rows for creditor, purpose, amount owed on the as-of date, as-of date, APR, number of terms, and days between payments, plus a read-only calculated payment and the first payment dates.
- **Pay.** Gross pay, Percent/Fixed deductions, and a calculated take-home amount.
- **Resilience month.** The earlier month study describes the day tints, colour-blind shape cues (open circle, one bar, two bars), a plain-words legend, and the reason for the selected day, as used on Home’s mini month. There is no separate full-page month view. No what-if controls.
- **Home.** Date heading with the shared picker, compact mini month (the only month calendar) with resilience tints and shape cues, Today rows, short Plan list as Step | Selected item, and Monthly expenses and Cash and owned items links below the fold. A tap on a Home schedule row opens the actions page (day-item-path State A).
- **Plan and alternatives.** Plan rows with a chevron on the selected item; a checked alternatives list where Preferred is a mark, not a selection, and Unavailable choices stay visible but not selectable (the Preferred label may stay as shown); a requirement review for the new choice seeded from the current choice's JReqs (Needs its own / Reuse a copy / Not needed, + Add requirement), with Accept disabled until each is resolved.
- **Cash and owned.** A read-only list grouped Cash (spendable) and Owned (net worth only); each row shows its as-of date quietly, with one right-aligned amount column and no add row. Items are added or updated from a calendar day, and that day is the as-of date. The add page has Name, Amount (USD), an explicit Kind that defaults to Cash, and a read-only as-of date from the day. Do not infer kind from the name.
- **Day item.** A Home schedule row tap opens this actions page (Change, Alternatives and requirements, Mark preferred, Mark unavailable, Record what happened). The Mark preferred action and the Preferred label on the alternatives list may stay as shown. Record offers As planned / Different cost / Did not happen and this occurrence or this and future; a dismissible before-and-after sheet shows the plan before and after and hiding it does not cancel the record.
- **Monthly expenses.** A read-only page: month heading with the shared picker, groups for income and expenses dated through today and scheduled this month, one right-aligned amount column, subtotals (Pay less costs where pay and costs mix) and a plain month total. Every item has a date. No edit or add controls; rows open that day. There is no undated or “No date set” group.
- **Add an item.** From a calendar day on the mini month, an Add to [that day] row opens a chooser: Activity or cost, Pay, Debt, or Cash or owned item (each a full-width row). Activity or cost is a form prefilled with that date, grouped like the schedule editor (Item, Timing, Repeat, Amount), with Repeat as Does not repeat, Specific dates each month, or Every X days. Pay, Debt, and Cash or owned item use their existing forms, with the day as the date or as-of date.
- **Add an alternative.** From the Family car alternatives list (Used gas car checked in use, City bike share Unavailable) a + Add an alternative row opens the add path. The first alternative asks the user to name the shared category (What do these choices have in common?); the category is not invented. The new alternative form has Name, a star under the item name, Cost each time, Starts, and Repeat (Same schedule as the current choice, Does not repeat, Specific dates each month, Every X days), and Continue to requirements. State C has a star under the item name; pressing it toggles this alternative preferred (filled star when preferred); preferred is a mark, not a selection. The study draws the star unpressed (outline, ink/lavender) with a quiet Mark preferred label. Continue goes to the requirement review already drawn in Plan and alternatives. The current plan stays until Accept.
- **Plan switch review.** After choosing an alternative in Plan (Family car: Used gas car to Tesla), the review shows the full plan before and after — dependencies and sequence, not a cost summary. On the phone the two sides are stacked as Before and After sections. Affected earlier and later steps are highlighted with muted lavender (before) and mint (after). Accept is the primary action; Keep current leaves the current plan. The current plan stays until Accept. Requirements are already resolved in the earlier Plan and alternatives review.
- **Date picker.** The shared date picker opens from a date heading (for example Wednesday, November 11, with a chevron) on Home, and from the monthly expenses heading. On the phone it is an inline expansion, not a card or a hover popup: month browse with previous and next, a day grid that matches the mini month (44 pt or larger day cells, resilience tints), today and the selected day both marked, a Today button, and Dismiss. There is no full-page month view.

Keep the journal style on Home and on every full view: a white continuous page, thin rules, Source Sans, ink text, muted lavender and mint, and one right-aligned amount column. No cards, glass, dashboards, hero metrics, tabs, binder, or cursive.

## 2. Product fixes

The mini month on Home is the only month calendar; there is no full-page month view. **Board and Plan** must use the same journal presentations as Home, including compact Plan rows as Step name | Selected item, with the selected item opening alternatives. Do not show in-scene Home/Calendar/Board/Plan tabs or dashboard figures on those views. Remove the leftover what-if path, including “Clear what-if,” from the Budget Plan. The Plan review of a proposal remains the full dependencies and sequence, before and after — not a cost summary — and still requires explicit Accept. On the phone the before and after sides are stacked as sections (see the Plan switch review study); on a wide screen they may stay side by side. Keep current leaves the current plan.

**Selecting a calendar item.** A tap on a Home schedule row opens the actions page shown in the day-item-path study (State A). The same actions page opens from a day opened on the mini month. That page offers Change, Alternatives and requirements, Mark preferred, Mark unavailable, and Record what happened. “Record what happened” is one option on that path, not the automatic destination of the row tap. The Mark preferred action may stay as shown on that page. Recording still offers this occurrence only or this and future, still shows a dismissible before-and-after comparison that does not cancel the update, and still has no special warning or recovery flow.

**When proposing an alternative,** seed the requirement review from the current choice’s Exp7 JReq JGroups — for example fuel and maintenance on a gas car — then ask whether each has a Tesla (or other) alternative, can be reused as a separate copy, or is not needed, and whether the new choice has extra JReqs of its own. Do not require the user to re-enter those requirements as `forAlt` values first. Prior requirements stay reusable. Do not invent the shared category; the user names it when adding the first alternative.

**Cash and owned items** are added or updated from a calendar day, not on the list and not on the Board asset overlay. That calendar day is the item’s as-of date (`asOf` in 1.8.61). The cash/owned list is a read-only view, grouped Cash (spendable) and Owned (net worth only); each row shows its as-of date quietly. There is no add row on the list. On the day add page, each item has an explicit kind, Cash or Owned; a new item defaults to Cash and the user can switch it to Owned. The as-of date is read-only and comes from that day. Do not infer spendability from the item’s name, and do not treat unmarked pre-1.8.55 assets as cash because the name matches check, saving, bank, or wallet. These items are balances as of that date, not recurring calendar charges, and they must not appear as undated rows in monthly expenses.

**Every date heading** — Home’s date heading and the monthly expenses heading — opens the shared date picker. On the phone that picker is the inline expansion in the date-picker study (month browse, Today, today and selected marks, Dismiss), not a 30 pt hover popup and not a full-page month. There is no full-page Calendar month heading.

**Adding an item** happens from a calendar day on the mini month. That day’s schedule includes an Add to [that day] row, which offers four kinds: Activity or cost, Pay, Debt, and Cash or owned item. The activity-or-cost form is prefilled with that date and is grouped like the schedule editor (Item, Timing, Repeat, Amount). Pay, Debt, and Cash or owned use their existing forms, with the selected day as the date or as-of date.

**When capping a month’s occurrences,** use that month’s last valid day, not `month + '-31'`.

**Budget is calendar-first.** Every item is added through the calendar and has a date. In 1.8.61 the monthly expenses ledger still includes a **No date set** group: `ledgerModel` treats an item with no `values.date` as undated (it records a blank-keyed `budgetAmount`). Remove that group from monthly expenses, and remove any add path that creates an item without a date. Existing undated items should be shown for dating — the user is asked to give them a date — rather than silently listed.

Debts, pay, and cash/owned entries must also come from the calendar or be given a date. Cash and owned items are added from a calendar day; that day is their as-of date; the cash/owned list is a read-only view of those balances.

There is no first-visit setup flow, and no setup links such as Enter assets and cash or Enter debts. People just enter information in the right places through the calendar: cash and owned items, debts, pay, and activities are added from a calendar day, as already specified above. In 1.8.61, `nav:board:asset` and `nav:board:debt` still open Board `fin` forms rather than a calendar day (asset save writes `asOf` and does not set `values.date`; debt save writes `asOf` and may add a payment expense with `date: S.first`). Those leftover paths should be removed or sent to the calendar day. Do not turn them into a setup screen.

## 3. Automatic private data repo

Today, after GitHub sign-in, a missing data repo is a 404 on `GET /repos/{login}/{repo}` (default name `exp7-app-data`). The account menu then shows a **Create public {login}/{repo}** button the user must click (added in 1.8.48; 1.8.47 sealed Budget data because the data repo was required to be public). That button calls `POST /user/repos` with `private: false` and `auto_init: true`. `validate()` then rejects a private repo: “Repo must be yours and public.”

Change this: once GitHub access is available, if no usable data repo exists, Budget creates it automatically. There is no manual create step and no create button.

- The new repo is **private by default**.
- Creation is idempotent. If the repo already exists and this key can use it, use it; do not create a second repo and do not change an existing repo’s visibility or contents.
- Never overwrite an existing repo.
- Accept an existing data repo that this account owns and this key can see, whether it is private or already public. Remove the rule that the data repo must be public.
- The managed hidden encryption key and optional transfer code stay in force even when the repo is private. Do not weaken sealing, and do not require a routine encryption password.
- If creation or access fails, say so clearly, including the permission GitHub reports (fine-grained keys still need Administration write on all repositories to create one). Local saving continues. Do not leave the user on a silent failure or a required create button.

## 4. Docs

**Docs.** `docs/budget-direction.md` still says the 1.8.55–1.8.61 work is “Not merged, not deployed.” It is on `main`. Correct that and any other stale status in that page.

## 5. Sources, tests, and the two-file release

Check the `budget-rules` and `budget-flows` sources, and the 72 unit plus 231 integration tests, into this repository in a way that stays compatible with the two-file release rule (the shipped tree remains the lean HTML file plus `release.json`). Do not add a sidecar folder to the repo: PRs may only add or modify docs files, the platform itself (`exp7-platform/exp7-platform-lean.html`), `exp7-platform/release.json`, and the launchers. Keep sources and tests outside the repo (or in docs) and report results. Run the tests and report the results.

## 6. Verification and report

Verify the journeys in the actual application, including the new phone-first layout and the fixes above. Label every check honestly: **[MOCK]**, **[MEAS]**, or **[USER-HW]**. Include a touch and small-screen check in a phone viewport. Say plainly what you could not verify.

List what Matthew must test on his iPhone and Mac, at least:

- Phone layout, type size, and 44 pt targets on a real iPhone, and the wide Home and side-by-side editor on a Mac.
- Cash/owned entry from a calendar day, with that day as the as-of date and Cash as the default kind; the cash/owned list stays read-only; debt payment dates; pay deductions and take-home; day-item change versus Record what happened. There is no first-visit setup flow.
- Alternative review seeded from a real JReq JGroup (gas-car requirements when adding Tesla).
- Date headings opening the shared picker (phone inline expansion, with Today and 44 pt day cells); the mini month as the only month calendar; the Plan switch review (before and after, Accept / Keep current); adding an item from a calendar day with the four kinds; short-month occurrence caps.
- Local autosave and restore; transfer code on a second device; conflict review.
- Automatic creation of a private data repo when none exists, and safe reuse of an already existing repo, once GitHub access is available.


## Decisions made after the studies (these override anything above)

- **Plan lives only on Home.** There is no separate full-plan page. A plan step's selected item opens its alternatives; Back returns to Home scrolled to the plan step you came from.
- **One way into a day's schedule:** tap a mini-month day to select it, tap the selected day again to open its schedule. No separate "View day schedule" row.
- **Untimed items** (pay, debt, cash/owned) appear in an All day section at the top of the day schedule and on Home.
- **Times are 24-hour** (HH:MM) in every display and input, not AM/PM.
- **Every date field** uses the shared journal mini calendar as an inline expansion that pushes the rows below it down (never overlapping), and shows the long label (for example "Sunday, November 1"), never `YYYY-MM-DD`.
- **Text inputs** appear exactly over the drawn field and move with scroll.
- **Repeat** options are all selectable; option-specific subrows (specific dates each month, every N days) reflow without overlap, and N is editable.
- **Amount** has one label, "Amount (USD)".
- **Pay deductions:** the Percent/Fixed toggle, value entry, and + Add deduction all work; take-home updates.
- **Debt:** every field is editable and the calculated payment updates live; the as-of date uses the mini calendar.
- **New alternative** has the star under the name, plus date (mini calendar), 24-hour time, repeat, every N, and amount.
- **+ Add requirement** opens a form laid out like New alternative; a saved requirement appears in the requirements list, and Accept stays disabled until every requirement is resolved.
- **Long plan step names** wrap above the lighter gray secondary text, never over it.
- **Sync:** rejected sync versions are dropped, not kept; fine-grained GitHub keys are acceptable.
- **Testing:** drive every form on real hardware (Safari and Chrome on Matthew's Mac, at phone and window sizes) by real taps and real typing, and confirm saved values appear on the day, the mini month, and Home.

## Later (not this prompt)

Do not invent artwork or a new visual system for these in this pass. They can be studied later:

- Transfer code and sync conflict screens.
- GitHub sync status and error art.
- A broader preferred design beyond the add-alternative star (and the existing actions-page Mark preferred action and alternatives-list Preferred label) may come later if needed.

Keep renderer and view architecture unchanged. No new artwork production beyond implementing the approved journal and phone-study structure.
