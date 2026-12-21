#!/usr/bin/env python3
"""Build the four approved 11 Nov 2026 Budget phone journal studies."""
from __future__ import annotations

import calendar
import datetime
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from journal_common import (
    C, PHONE_W, PHONE_H, Study, desk_header, measure, page_frame,
)

TODAY = datetime.date(2026, 11, 11)
assert TODAY.strftime("%A") == "Wednesday"
assert datetime.date(2026, 11, 1).weekday() == 6  # Sunday
YELLOW = {13, 20, 25}
RED = {28}

SIDE = 66
PAGE_Y = 148
GAP = 24
FOLD = 844


def level_of(day):
    if day in RED:
        return "red"
    if day in YELLOW:
        return "yellow"
    return "green"


def tint_of(level):
    return {"green": C["mintFill"], "yellow": C["yellowFill"], "red": C["redFill"]}[level]


def write_study(out: Path, stem, s: Study, W, H, title, desc, layer_labels, extra, native_title):
    out.mkdir(parents=True, exist_ok=True)
    s.write(out, stem, W, H, title, desc, layer_labels, extra, native_title)
    # keep a copy of the shared helper with the study
    # Keep this study's local journal_common (do not overwrite from Home).
    if not (out / "journal_common.py").exists():
        src = Path(__file__).resolve().parent / "journal_common.py"
        if src.exists() and src.resolve() != (out / "journal_common.py").resolve():
            shutil.copy2(src, out / "journal_common.py")


# ---------------------------------------------------------------------------
# 1. Phone Home
# ---------------------------------------------------------------------------
def build_home():
    out = Path("/workspace/budget-phone-home-20261111")
    stem = "budget-phone-home"
    layers = ["page", "header", "home", "annotations"]
    s = Study(layers)
    PAGE_H = 980
    W = SIDE + PHONE_W + SIDE
    H = PAGE_Y + PAGE_H + 72

    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone Home", 22, 600, C["ink"], 44),
        ("One portrait journal page. The page continues past the fold.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("The date heading opens the shared date picker.", 13, 400, C["ink3"], 106),
        ("Full-page Home", 15, 600, C["ink2"], 136),
    ])
    PX, PY = SIDE, PAGE_Y
    page_frame(s, PX, PY, PHONE_W, PAGE_H)
    PL, PR = PX + 20, PX + PHONE_W - 20

    # Date heading, 44 pt, subtle chevron affordance
    y0 = PY + 16
    s.hit("date-heading", PX, y0, PHONE_W, 44,
          "Date heading opens the shared hover date picker. Full-width 44 pt hit.")
    date = "Wednesday, November 11, 2026"
    tw, asc, desc = measure(date, 17, 600)
    tb = y0 + 22 + (asc - desc) * 0.28
    s.T(PL, tb, date, 17, 600, C["ink"], group="home")
    s.chevron(PL + tw + 18, y0 + 22, "home", color=C["ink3"], size=5)
    s.L(PL, y0 + 44, PR, y0 + 44, C["rule"], 1, group="home")

    # Compact mini month (Sunday-first, 48 pt rows so numeral + mark stay clear)
    weeks = calendar.Calendar(firstweekday=6).monthdayscalendar(2026, 11)
    assert len(weeks) == 5
    weekday_y = y0 + 44 + 10
    cell_w = PHONE_W / 7
    cell_h = 48
    labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    for i, lab in enumerate(labels):
        cx = PX + cell_w * i + cell_w / 2
        s.T(cx, weekday_y + 16, lab, 15, 400, C["ink3"], anchor="middle", group="home")
    grid_y = weekday_y + 22
    for r, week in enumerate(weeks):
        for c, day in enumerate(week):
            x = PX + c * cell_w
            y = grid_y + r * cell_h
            if day == 0:
                # trailing/leading: November starts on Sunday so only trailing December
                continue
            # out-of-month handled below via monthdayscalendar returning 0 for empty...
            # monthdayscalendar uses 0 for days outside the month. November 2026 starts Sunday
            # so week 0 is 1-7, last week 29,30,0,0,0,0,0. Good.
            lvl = level_of(day)
            tint = tint_of(lvl)
            s.R(x + 1, y + 1, cell_w - 2, cell_h - 2, tint, group="home")
            is_today = day == 11
            if is_today:
                s.R(x + 2.5, y + 2.5, cell_w - 5, cell_h - 5, tint, stroke=C["accent"], sw=1.5, group="home")
            numeral = str(day)
            nw, asc, desc = measure(numeral, 17, 600 if is_today else 400)
            # numeral toward the top of the cell, mark below
            nb = y + 18 + (asc - desc) * 0.22
            s.T(x + cell_w / 2, nb, numeral, 17, 600 if is_today else 400, C["ink"],
                anchor="middle", group="home")
            s.risk_mark(x + cell_w / 2, y + cell_h - 11, lvl, "home")
            s.hit("day-%d" % day, x, y, cell_w, cell_h,
                  "Mini-month day cell, November %d. Today is the 11th." % day
                  if is_today else "Mini-month day cell, November %d." % day)
    # Out-of-month December 1-5 in last week
    last = weeks[-1]
    for c, day in enumerate(last):
        if day != 0:
            continue
        dec_day = c - 1  # last week: 29,30,0,0,0,0,0 -> Dec 1 is column 2
        # columns with 0: 2,3,4,5,6 -> Dec 1-5
        zeros_before = sum(1 for d in last[:c] if d == 0)
        dec_day = zeros_before + 1
        x = PX + c * cell_w
        y = grid_y + 4 * cell_h
        s.R(x + 1, y + 1, cell_w - 2, cell_h - 2, C["page"], stroke=C["ruleSoft"], sw=1, group="home")
        _, asc, desc = measure(str(dec_day), 15, 400)
        nb = y + 18 + (asc - desc) * 0.22
        s.T(x + cell_w / 2, nb, str(dec_day), 15, 400, C["ink3"],
            anchor="middle", group="home")

    month_bottom = grid_y + 5 * cell_h

    # Today
    y = month_bottom + 18
    s.T(PL, y + 14, "Today", 17, 600, C["ink"], group="home")
    s.L(PL, y + 24, PR, y + 24, C["rule"], 1, group="home")
    rows = [
        ("today-riverside", None, "Riverside Clinic", "Every 14 days", "+2,239.00", False),
        ("today-uber", "8:00 AM", "Take an Uber", "Every 14 days", "18.40", False),
        ("today-lunch", "12:00 PM", "Pack lunch", None, None, False),
    ]
    ROW_H = 56
    y = y + 24
    for i, (name, time, title, repeat, amount, _sel) in enumerate(rows):
        ry = y + i * ROW_H
        s.hit(name, PX, ry, PHONE_W, ROW_H, "Full-width Today schedule row.")
        if i:
            s.L(PL, ry, PR, ry, C["ruleSoft"], 1, group="home")
        tb = ry + ROW_H / 2
        # two-line if time exists: time 15 above? Keep single baseline like schedule study,
        # time at left, title, amount right.
        if time:
            tw, asc, desc = measure(time, 15, 400)
            tby = ry + ROW_H / 2 + (asc - desc) * 0.28
            s.T(PL, tby, time, 15, 400, C["ink3"], group="home")
            s.T(PL + tw + 12, tby, title, 17, 400, C["ink"], group="home")
        else:
            _, asc, desc = measure(title, 17, 400)
            tby = ry + ROW_H / 2 + (asc - desc) * 0.28
            s.T(PL, tby, title, 17, 400, C["ink"], group="home")
        if amount:
            s.T(PR, tby, amount, 17, 400, C["ink"], anchor="end", group="home")
        if repeat and amount:
            aw, _, _ = measure(amount, 17, 400)
            s.T(PR - aw - 10, tby, repeat, 15, 400, C["ink2"], anchor="end", group="home")
    today_bottom = y + len(rows) * ROW_H
    s.L(PL, today_bottom, PR, today_bottom, C["rule"], 1, group="home")

    # Plan short list
    y = today_bottom + 18
    s.T(PL, y + 14, "Plan", 17, 600, C["ink"], group="home")
    s.L(PL, y + 24, PR, y + 24, C["rule"], 1, group="home")
    plan_rows = [
        ("plan-clinic", "Get to the clinic", "Take an Uber"),
        ("plan-car", "Family car", "Used gas car"),
        ("plan-dinner", "Weeknight dinner", "Cook at home"),
    ]
    y = y + 24
    for i, (name, step, item) in enumerate(plan_rows):
        ry = y + i * ROW_H
        s.hit(name, PX, ry, PHONE_W, ROW_H,
              "Full-width Plan row. The selected item opens alternatives.")
        if i:
            s.L(PL, ry, PR, ry, C["ruleSoft"], 1, group="home")
        _, asc, desc = measure(step, 17, 400)
        tby = ry + ROW_H / 2 + (asc - desc) * 0.28
        s.T(PL, tby, step, 17, 400, C["ink"], group="home")
        # trailing selected item, then chevron
        s.chevron(PR - 2, ry + ROW_H / 2, "home", color=C["ink3"], size=5)
        s.T(PR - 16, tby, item, 17, 400, C["ink"], anchor="end", group="home")
    plan_bottom = y + len(plan_rows) * ROW_H
    s.L(PL, plan_bottom, PR, plan_bottom, C["rule"], 1, group="home")

    # Fold then monthly expenses
    fold_y = PY + FOLD
    s.T(PL, fold_y - 14, "844 pt fold - content continues", 13, 400, C["ink3"], group="annotations")
    s.fold_line(PL, fold_y, PR, "annotations")
    ex_y = fold_y + 16
    s.hit("monthly-expenses", PX, ex_y, PHONE_W, 44,
          "Link to this month's expenses, below the fold. Full-width 44 pt hit.")
    _, asc, desc = measure("Monthly expenses", 17, 400)
    tby = ex_y + 22 + (asc - desc) * 0.28
    s.T(PL, tby, "Monthly expenses", 17, 400, C["ink"], group="home")
    s.chevron(PR - 2, ex_y + 22, "home", color=C["ink3"], size=5)
    s.T(PL, ex_y + 44 + 20, "Opens this month's expenses.", 15, 400, C["ink3"], group="home")
    s.T(PL, ex_y + 44 + 40, "Amounts in USD. Sample values are illustrative.", 13, 400, C["ink3"], group="home")

    extra = dict(
        pages={"home": [PX, PY, PHONE_W, PAGE_H]},
        fold_y=fold_y,
        today_bottom=today_bottom,
        plan_bottom=plan_bottom,
        month_bottom=month_bottom,
        sample={
            "date": "Wednesday, November 11, 2026",
            "today": "November 11, 2026",
            "yellow": sorted(YELLOW),
            "red": sorted(RED),
            "riverside_takehome": "+2,239.00",
            "uber": "18.40",
            "illustrative": True,
        },
    )
    write_study(
        out, stem, s, W, H,
        "Budget phone Home (static layout study, illustrative data)",
        "One portrait journal page: date heading, compact resilience month, Today's schedule, a short Plan list, and a monthly expenses link below the 844 pt fold. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("home", "Home"), ("annotations", "Study annotations")],
        extra, "Budget phone Home",
    )
    print("home", W, H, "hits", len(s.hits), "fold content above", plan_bottom - PY)


# ---------------------------------------------------------------------------
# 2. Plan + alternatives (three states)
# ---------------------------------------------------------------------------
def build_plan():
    out = Path("/workspace/budget-phone-plan-alternatives-20261111")
    stem = "budget-phone-plan-alternatives"
    layers = ["page", "header", "state_a", "state_b", "state_c", "annotations"]
    s = Study(layers)
    HA, HB, HC = 844, 844, 844
    W = SIDE + PHONE_W * 3 + GAP * 2 + SIDE
    PAGE_H = max(HA, HB, HC)
    H = PAGE_Y + PAGE_H + 80
    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone Plan and alternatives", 22, 600, C["ink"], 44),
        ("Three portrait journal pages: the Plan, alternatives for Family car, and a requirement review.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("Preferred is a mark, not a selection. The current plan stays until Accept.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    XC = SIDE + (PHONE_W + GAP) * 2
    page_frame(s, XA, PAGE_Y, PHONE_W, HA)
    page_frame(s, XB, PAGE_Y, PHONE_W, HB)
    page_frame(s, XC, PAGE_Y, PHONE_W, HC)
    s.T(XA, PAGE_Y - 12, "State A  -  Plan", 15, 600, C["ink2"], group="header")
    s.T(XB, PAGE_Y - 12, "State B  -  Alternatives", 15, 600, C["ink2"], group="header")
    s.T(XC, PAGE_Y - 12, "State C  -  Requirement review", 15, 600, C["ink2"], group="header")

    def toolbar(px, py, back, group, hit_name):
        s.hit(hit_name, px, py + 16, 180, 44, "Text back control, 180 x 44 pt.")
        _, asc, desc = measure(back, 17, 400)
        tb = py + 16 + 22 + (asc - desc) * 0.28
        s.T(px + 20, tb, back, 17, 400, C["ink"], group=group)
        s.L(px + 20, py + 60, px + PHONE_W - 20, py + 60, C["rule"], 1, group=group)

    # ----- State A -----
    g = "state_a"
    toolbar(XA, PAGE_Y, "< Home", g, "a-back-home")
    AL, AR = XA + 20, XA + PHONE_W - 20
    s.T(AL, PAGE_Y + 92, "Plan", 22, 600, C["ink"], group=g)
    s.T(AL, PAGE_Y + 116, "Step name and the item now in use.", 15, 400, C["ink3"], group=g)
    s.L(AL, PAGE_Y + 132, AR, PAGE_Y + 132, C["rule"], 1, group=g)
    plan_rows = [
        ("a-row-clinic", "Get to the clinic", "Take an Uber"),
        ("a-row-car", "Family car", "Used gas car"),
        ("a-row-dinner", "Weeknight dinner", "Cook at home"),
    ]
    ROW_H = 56
    y = PAGE_Y + 132
    for i, (name, step, item) in enumerate(plan_rows):
        ry = y + i * ROW_H
        s.hit(name, XA, ry, PHONE_W, ROW_H,
              "Full-width Plan row. Chevron marks the selected item as tappable.")
        if i:
            s.L(AL, ry, AR, ry, C["ruleSoft"], 1, group=g)
        _, asc, desc = measure(step, 17, 400)
        tby = ry + ROW_H / 2 + (asc - desc) * 0.28
        s.T(AL, tby, step, 17, 400, C["ink"], group=g)
        s.chevron(AR - 2, ry + ROW_H / 2, g, color=C["ink3"], size=5)
        s.T(AR - 16, tby, item, 17, 400, C["ink"], anchor="end", group=g)
    a_bottom = y + len(plan_rows) * ROW_H
    s.L(AL, a_bottom, AR, a_bottom, C["rule"], 1, group=g)
    s.T(AL, a_bottom + 24, "Tap a selected item to see alternatives.", 15, 400, C["ink3"], group=g)

    # ----- State B -----
    g = "state_b"
    toolbar(XB, PAGE_Y, "< Plan", g, "b-back-plan")
    BL, BR = XB + 20, XB + PHONE_W - 20
    s.T(BL, PAGE_Y + 92, "Family car", 22, 600, C["ink"], group=g)
    s.T(BL, PAGE_Y + 116, "Used gas car is in use.", 15, 400, C["ink3"], group=g)
    s.T(BL, PAGE_Y + 136, "Preferred is a mark, not a selection.", 15, 400, C["ink3"], group=g)
    s.L(BL, PAGE_Y + 152, BR, PAGE_Y + 152, C["rule"], 1, group=g)
    alts = [
        ("b-alt-gas", "Used gas car", "in use", True, False, False),
        ("b-alt-tesla", "Tesla", "Preferred", False, True, False),
        ("b-alt-bike", "City bike share", "Unavailable", False, False, True),
    ]
    y = PAGE_Y + 152
    ALT_H = 56
    for i, (name, title, tag, checked, preferred, unavail) in enumerate(alts):
        ry = y + i * ALT_H
        if not unavail:
            s.hit(name, XB, ry, PHONE_W, ALT_H,
                  "Full-width alternative row. Used gas car is the current selection."
                  if checked else "Full-width alternative row. Preferred is a separate mark.")
        if i:
            s.L(BL, ry, BR, ry, C["ruleSoft"], 1, group=g)
        cx = BL + 8
        cy = ry + ALT_H / 2
        if unavail:
            s.checkbox(cx, cy, False, g)
        else:
            s.checkbox(cx, cy, checked, g)
        fill = C["ink3"] if unavail else C["ink"]
        wt = 600 if checked else 400
        _, asc, desc = measure(title, 17, wt)
        tby = ry + ALT_H / 2 + (asc - desc) * 0.28
        s.T(BL + 28, tby, title, 17, wt, fill, group=g)
        s.T(BR, tby, tag, 15, 400, C["mintInk"] if preferred else (C["ink3"] if unavail else C["ink2"]),
            anchor="end", group=g)
    b_bottom = y + len(alts) * ALT_H
    s.L(BL, b_bottom, BR, b_bottom, C["rule"], 1, group=g)
    s.T(BL, b_bottom + 24, "Unavailable choices stay visible and are not selected.", 15, 400, C["ink3"], group=g)

    # ----- State C -----
    g = "state_c"
    toolbar(XC, PAGE_Y, "< Plan", g, "c-back-plan")
    CL, CR = XC + 20, XC + PHONE_W - 20
    s.T(CL, PAGE_Y + 92, "Requirements for Tesla", 22, 600, C["ink"], group=g)
    s.T(CL, PAGE_Y + 116, "Seeded from the gas car JReqs.", 15, 400, C["ink3"], group=g)
    s.T(CL, PAGE_Y + 136, "The current plan stays until you accept.", 15, 400, C["ink3"], group=g)

    def req_block(y, req_name, hit_prefix):
        s.T(CL, y + 16, req_name, 17, 600, C["ink"], group=g)
        s.T(CR, y + 16, "Not decided", 15, 400, C["ink3"], anchor="end", group=g)
        s.L(CL, y + 26, CR, y + 26, C["rule"], 1, group=g)
        y = y + 26
        opts = ["Needs its own", "Reuse a copy", "Not needed"]
        keys = ["own", "reuse", "none"]
        for i, (lab, key) in enumerate(zip(opts, keys)):
            ry = y + i * 44
            s.hit("%s-%s" % (hit_prefix, key), XC, ry, PHONE_W, 44,
                  "Full-width requirement choice. None is selected yet.")
            s.radio(CL + 8, ry + 22, False, g)
            _, asc, desc = measure(lab, 17, 400)
            tby = ry + 22 + (asc - desc) * 0.28
            s.T(CL + 28, tby, lab, 17, 400, C["ink2"], group=g)
        return y + 3 * 44

    y = PAGE_Y + 156
    y = req_block(y, "Gas", "c-gas")
    y += 12
    y = req_block(y, "Maintenance", "c-maint")
    y += 8
    s.hit("c-add-requirement", XC, y, PHONE_W, 44,
          "Add a Tesla-specific requirement. Full-width 44 pt hit.")
    _, asc, desc = measure("+ Add requirement", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(CL, tby, "+ Add requirement", 17, 400, C["ink"], group=g)
    y += 52
    # Disabled Accept
    s.hit("c-accept-disabled", XC, y, PHONE_W, 44,
          "Accept is disabled until every requirement is resolved. 44 pt row.")
    s.R(XC + 8, y, PHONE_W - 16, 44, C["ruleSoft"], rx=3, group=g)
    _, asc, desc = measure("Accept", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(XC + PHONE_W / 2, tby, "Accept", 17, 600, C["ink3"], anchor="middle", group=g)
    y += 56
    s.T(CL, y, "Accept is unavailable until every", 15, 400, C["ink3"], group=g)
    s.T(CL, y + 20, "requirement is resolved.", 15, 400, C["ink3"], group=g)
    c_bottom = y + 36

    extra = dict(
        pages={
            "state_a": [XA, PAGE_Y, PHONE_W, HA],
            "state_b": [XB, PAGE_Y, PHONE_W, HB],
            "state_c": [XC, PAGE_Y, PHONE_W, HC],
        },
        a_bottom=a_bottom, b_bottom=b_bottom, c_bottom=c_bottom,
        sample={
            "step": "Family car",
            "selected": "Used gas car",
            "preferred": "Tesla",
            "unavailable": "City bike share",
            "jreqs": ["Gas", "Maintenance"],
            "accept": "disabled",
            "illustrative": True,
        },
    )
    write_study(
        out, stem, s, W, H,
        "Budget phone Plan and alternatives (static layout study, illustrative data)",
        "Three portrait journal pages: Plan rows of step name and selected item, a checked alternatives list for Family car, and a Tesla requirement review seeded from gas and maintenance JReqs, with Accept disabled. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("state_a", "State A Plan"),
         ("state_b", "State B Alternatives"), ("state_c", "State C Review"),
         ("annotations", "Study annotations")],
        extra, "Budget phone Plan and alternatives",
    )
    print("plan", W, H, "hits", len(s.hits), "c_bottom local", c_bottom - PAGE_Y)


# ---------------------------------------------------------------------------
# 3. Cash and owned
# ---------------------------------------------------------------------------
def build_cash():
    out = Path("/workspace/budget-phone-cash-owned-20261111")
    stem = "budget-phone-cash-owned"
    layers = ["page", "header", "list", "entry", "annotations"]
    s = Study(layers)
    PAGE_H = 844
    W = SIDE + PHONE_W * 2 + GAP + SIDE
    H = PAGE_Y + PAGE_H + 80
    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone cash and owned items", 22, 600, C["ink"], 44),
        ("Two portrait journal pages. A read-only list, and adding from a calendar day.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("The day is the as-of date. Kind is required. It is not inferred from the name.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    PY = PAGE_Y
    page_frame(s, XA, PY, PHONE_W, PAGE_H)
    page_frame(s, XB, PY, PHONE_W, PAGE_H)
    s.T(XA, PY - 14, "State A  -  Read-only list", 15, 600, C["ink2"], group="header")
    s.T(XB, PY - 14, "State B  -  Add from a calendar day", 15, 600, C["ink2"], group="header")

    AL, AR = XA + 20, XA + PHONE_W - 20
    BL, BR = XB + 20, XB + PHONE_W - 20
    ROW_H = 64

    # ----- State A: read-only list -----
    g = "list"
    s.hit("a-back-home", XA, PY + 16, 180, 44, "Text back control: '< Home' returns to Home.")
    _, asc, desc = measure("< Home", 17, 400)
    tb = PY + 16 + 22 + (asc - desc) * 0.28
    s.T(AL, tb, "< Home", 17, 400, C["ink"], group=g)
    s.L(AL, PY + 60, AR, PY + 60, C["rule"], 1, group=g)

    s.T(AL, PY + 92, "Cash and owned items", 22, 600, C["ink"], group=g)
    s.T(AL, PY + 116, "Cash is spendable. Owned items count", 15, 400, C["ink3"], group=g)
    s.T(AL, PY + 136, "toward net worth only.", 15, 400, C["ink3"], group=g)
    s.T(AL, PY + 160, "Read-only. Add or update from a calendar day.", 15, 400, C["ink3"], group=g)

    def group_head(y, title, group, left, right):
        s.T(left, y + 16, title, 17, 600, C["ink"], group=group)
        s.L(left, y + 26, right, y + 26, C["rule"], 1, group=group)
        return y + 26

    def amount_row(y, name, amount, as_of, hit_name, note):
        s.hit(hit_name, XA, y, PHONE_W, ROW_H, note)
        _, asc, desc = measure(name, 17, 400)
        tby = y + 24 + (asc - desc) * 0.28
        s.T(AL, tby, name, 17, 400, C["ink"], group=g)
        s.T(AR, tby, amount, 17, 400, C["ink"], anchor="end", group=g)
        s.T(AL, y + 46, as_of, 15, 400, C["ink3"], group=g)
        s.L(AL, y + ROW_H, AR, y + ROW_H, C["ruleSoft"], 1, group=g)
        return y + ROW_H

    y = group_head(PY + 180, "Cash - spendable", g, AL, AR)
    y = amount_row(
        y, "Everyday checking", "3,420.00", "as of Nov 11", "a-cash-checking",
        "Full-width cash row. Opens Wednesday, November 11, the as-of day.",
    )
    y = amount_row(
        y, "Cash on hand", "80.00", "as of Nov 11", "a-cash-on-hand",
        "Full-width cash row. Opens Wednesday, November 11, the as-of day.",
    )
    y += 12
    y = group_head(y, "Owned - net worth only", g, AL, AR)
    y = amount_row(
        y, "Used gas car", "8,500.00", "as of Nov 11", "a-owned-car",
        "Full-width owned-item row. This value is not spendable. Opens Wednesday, November 11, the as-of day.",
    )
    y = amount_row(
        y, "Phone", "240.00", "as of Nov 11", "a-owned-phone",
        "Full-width owned-item row. This value is not spendable. Opens Wednesday, November 11, the as-of day.",
    )
    a_bottom = y + 24

    # ----- State B: add from a calendar day -----
    g = "entry"
    back = "< Wednesday, November 11"
    # Back text is 196 pt; a 180 pt hit would clip it. Save is only 35 pt,
    # so a 100 pt right-hand hit stays 44+ without overlapping the back hit.
    s.hit("b-back-day", XB, PY + 16, 240, 44,
          "Text back control: '< Wednesday, November 11' returns to the calendar day.")
    s.hit("b-save", XB + PHONE_W - 100, PY + 16, 100, 44,
          "Save the new cash or owned item, top right.")
    _, asc, desc = measure(back, 17, 400)
    tb = PY + 16 + 22 + (asc - desc) * 0.28
    s.T(BL, tb, back, 17, 400, C["ink"], group=g)
    s.T(BR, tb, "Save", 17, 600, C["ink"], anchor="end", group=g)
    s.L(BL, PY + 60, BR, PY + 60, C["rule"], 1, group=g)

    s.T(BL, PY + 92, "Add cash or owned item", 22, 600, C["ink"], group=g)
    s.T(BL, PY + 120, "As of Wednesday, November 11, 2026", 17, 400, C["ink2"], group=g)

    def field_label(y, text):
        # 20 pt from the previous rule or field to the label baseline,
        # then 18 pt from the baseline to the control, so the 15 pt
        # label does not sit on the rule or the field edge.
        s.T(BL, y + 20, text, 15, 400, C["ink3"], group=g)
        return y + 38

    y = PY + 136
    y = field_label(y, "Name")
    s.R(BL, y, BR - BL, 44, C["page"], stroke=C["rule"], sw=1, group=g)
    s.hit("b-field-name", BL, y, BR - BL, 44, "Name field, 44 pt tall.")
    _, asc, desc = measure("New item", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL + 10, tby, "New item", 17, 400, C["ink2"], group=g)
    y += 44
    y = field_label(y, "Amount (USD)")
    s.R(BL, y, 160, 44, C["page"], stroke=C["rule"], sw=1, group=g)
    s.hit("b-field-amount", BL, y, 160, 44, "Amount field, 44 pt tall, right-aligned value.")
    _, asc, desc = measure("0.00", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL + 150, tby, "0.00", 17, 600, C["ink"], anchor="end", group=g)
    y += 44
    y = field_label(y, "Kind (required)")
    s.hit("b-kind-cash", XB, y, PHONE_W, 44, "Explicit kind: Cash, default selected. Full-width 44 pt hit.")
    s.radio(BL + 8, y + 22, True, g)
    _, asc, desc = measure("Cash", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL + 28, tby, "Cash", 17, 600, C["ink"], group=g)
    s.T(BR, tby, "Spendable", 15, 400, C["ink2"], anchor="end", group=g)
    y += 44
    s.hit("b-kind-owned", XB, y, PHONE_W, 44, "Explicit kind: Owned. Full-width 44 pt hit.")
    s.radio(BL + 8, y + 22, False, g)
    _, asc, desc = measure("Owned", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL + 28, tby, "Owned", 17, 400, C["ink2"], group=g)
    s.T(BR, tby, "Net worth only", 15, 400, C["ink2"], anchor="end", group=g)
    y += 56
    s.T(BL, y, "Kind is required. It is not inferred from the name.", 15, 400, C["ink3"], group=g)
    b_bottom = y + 20

    extra = dict(
        pages={
            "list": [XA, PY, PHONE_W, PAGE_H],
            "entry": [XB, PY, PHONE_W, PAGE_H],
        },
        a_bottom_local=a_bottom - PY,
        b_bottom_local=b_bottom - PY,
        sample={
            "checking": "3,420.00",
            "cash_on_hand": "80.00",
            "used_gas_car": "8,500.00",
            "phone": "240.00",
            "as_of": "Wednesday, November 11, 2026",
            "kind": "Cash",
            "illustrative": True,
        },
    )
    write_study(
        out, stem, s, W, H,
        "Budget phone cash and owned items (static layout study, illustrative data)",
        "Two portrait journal pages: a read-only Cash and Owned list with quiet as-of dates, and an add form reached from a calendar day whose date is the read-only as-of date. Kind defaults to Cash and is not inferred from the name. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("list", "State A List"),
         ("entry", "State B Entry"), ("annotations", "Study annotations")],
        extra, "Budget phone cash and owned items",
    )
    print("cash", W, H, "hits", len(s.hits),
          "a_bottom local", a_bottom - PY, "b_bottom local", b_bottom - PY)


# ---------------------------------------------------------------------------
# 4. Day item change path (two states)
# ---------------------------------------------------------------------------
def build_day():
    out = Path("/workspace/budget-phone-day-item-path-20261111")
    stem = "budget-phone-day-item-path"
    layers = ["page", "header", "actions", "record", "comparison", "annotations"]
    s = Study(layers)
    HA = HB = HC = 844
    W = SIDE + 3 * PHONE_W + 2 * GAP + SIDE
    PAGE_H = 844
    H = PAGE_Y + PAGE_H + 80
    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone day-item change path", 22, 600, C["ink"], 44),
        ("Three portrait journal pages: item actions, Record what happened, and a dismissible before-and-after sheet over Record.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("Record what happened is one option on this path, not the automatic destination.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    XC = SIDE + 2 * (PHONE_W + GAP)
    page_frame(s, XA, PAGE_Y, PHONE_W, HA)
    page_frame(s, XB, PAGE_Y, PHONE_W, HB)
    page_frame(s, XC, PAGE_Y, PHONE_W, HC)
    s.T(XA, PAGE_Y - 12, "State A  -  Item actions", 15, 600, C["ink2"], group="header")
    s.T(XB, PAGE_Y - 12, "State B  -  Record what happened", 15, 600, C["ink2"], group="header")
    s.T(XC, PAGE_Y - 12, "State C  -  Before and after", 15, 600, C["ink2"], group="header")

    # State A
    g = "actions"
    s.hit("a-back-today", XA, PAGE_Y + 16, 180, 44, "Text back control: '< Today' returns to the day.")
    _, asc, desc = measure("< Today", 17, 400)
    tb = PAGE_Y + 16 + 22 + (asc - desc) * 0.28
    s.T(XA + 20, tb, "< Today", 17, 400, C["ink"], group=g)
    s.L(XA + 20, PAGE_Y + 60, XA + PHONE_W - 20, PAGE_Y + 60, C["rule"], 1, group=g)
    AL, AR = XA + 20, XA + PHONE_W - 20
    s.T(AL, PAGE_Y + 92, "Take an Uber", 22, 600, C["ink"], group=g)
    s.T(AL, PAGE_Y + 116, "Wednesday, November 11, 2026", 15, 400, C["ink3"], group=g)
    s.T(AL, PAGE_Y + 136, "8:00 AM  -  Every 14 days", 15, 400, C["ink3"], group=g)
    s.T(AR, PAGE_Y + 136, "18.40", 17, 600, C["ink"], anchor="end", group=g)
    s.L(AL, PAGE_Y + 152, AR, PAGE_Y + 152, C["rule"], 1, group=g)
    actions = [
        ("a-change", "Change"),
        ("a-alternatives", "Alternatives and requirements"),
        ("a-preferred", "Mark preferred"),
        ("a-unavailable", "Mark unavailable"),
        ("a-record", "Record what happened"),
    ]
    y = PAGE_Y + 152
    ROW_H = 56
    for i, (name, lab) in enumerate(actions):
        ry = y + i * ROW_H
        s.hit(name, XA, ry, PHONE_W, ROW_H, "Full-width day-item action. 56 pt row.")
        if i:
            s.L(AL, ry, AR, ry, C["ruleSoft"], 1, group=g)
        _, asc, desc = measure(lab, 17, 400)
        tby = ry + ROW_H / 2 + (asc - desc) * 0.28
        s.T(AL, tby, lab, 17, 400, C["ink"], group=g)
        # Chevrons only on destinations (Change, Alternatives, Record), not on mark actions.
        if name in ("a-change", "a-alternatives", "a-record"):
            s.chevron_right(AR - 2, ry + ROW_H / 2, g, color=C["ink3"], size=5)
    a_bottom = y + len(actions) * ROW_H
    s.L(AL, a_bottom, AR, a_bottom, C["rule"], 1, group=g)
    s.T(AL, a_bottom + 24, "These change the scheduled item or record", 15, 400, C["ink3"], group=g)
    s.T(AL, a_bottom + 44, "what happened. Record is one option here.", 15, 400, C["ink3"], group=g)

    # State B
    g = "record"
    s.hit("b-back-item", XB, PAGE_Y + 16, 180, 44, "Text back control: '< Take an Uber'.")
    s.hit("b-save", XB + PHONE_W - 180, PAGE_Y + 16, 180, 44, "Save the recorded outcome, top right.")
    _, asc, desc = measure("< Take an Uber", 17, 400)
    tb = PAGE_Y + 16 + 22 + (asc - desc) * 0.28
    s.T(XB + 20, tb, "< Take an Uber", 17, 400, C["ink"], group=g)
    s.T(XB + PHONE_W - 20, tb, "Save", 17, 600, C["ink"], anchor="end", group=g)
    s.L(XB + 20, PAGE_Y + 60, XB + PHONE_W - 20, PAGE_Y + 60, C["rule"], 1, group=g)
    BL, BR = XB + 20, XB + PHONE_W - 20
    s.T(BL, PAGE_Y + 92, "Record what happened", 22, 600, C["ink"], group=g)
    s.T(BL, PAGE_Y + 116, "Take an Uber  -  scheduled 18.40", 15, 400, C["ink3"], group=g)

    def group_head(y, title):
        s.T(BL, y, title, 17, 600, C["ink"], group=g)
        s.L(BL, y + 10, BR, y + 10, C["rule"], 1, group=g)
        return y + 20

    y = group_head(PAGE_Y + 148, "What happened")
    def outcome_row(y, name, lab, sel):
        s.hit(name, XB, y, PHONE_W, 44, "Full-width outcome choice.")
        s.radio(BL + 8, y + 22, sel, g)
        _, asc, desc = measure(lab, 17, 600 if sel else 400)
        tby = y + 22 + (asc - desc) * 0.28
        s.T(BL + 28, tby, lab, 17, 600 if sel else 400, C["ink"] if sel else C["ink2"], group=g)
        return y + 44
    y = outcome_row(y, "b-as-planned", "As planned", False)
    y = outcome_row(y, "b-different-cost", "Different cost", True)
    # Actual amount sits under Different cost, not under Did not happen.
    s.T(BL + 28, y + 8, "Actual amount (USD)", 15, 400, C["ink3"], group=g)
    y += 16
    s.R(BL + 28, y, 160, 44, C["page"], stroke=C["rule"], sw=1, group=g)
    s.hit("b-actual-amount", BL + 28, y, 160, 44, "Actual amount field, 44 pt, right-aligned. Shown because Different cost is selected.")
    _, asc, desc = measure("22.00", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL + 28 + 150, tby, "22.00", 17, 600, C["ink"], anchor="end", group=g)
    y += 52
    y = outcome_row(y, "b-did-not-happen", "Did not happen", False)
    y += 28
    y = group_head(y, "Scope")
    for name, lab, sel in (
        ("b-scope-this", "This occurrence only", True),
        ("b-scope-future", "This and future", False),
    ):
        s.hit(name, XB, y, PHONE_W, 44, "Full-width scope choice.")
        s.radio(BL + 8, y + 22, sel, g)
        _, asc, desc = measure(lab, 17, 600 if sel else 400)
        tby = y + 22 + (asc - desc) * 0.28
        s.T(BL + 28, tby, lab, 17, 600 if sel else 400, C["ink"] if sel else C["ink2"], group=g)
        y += 44
    s.T(BL, y + 16, "Past occurrences stay as they are.", 15, 400, C["ink3"], group=g)
    b_bottom = y + 36

    # ----- State C: dismissible before/after sheet over Record -----
    g = "comparison"
    # Record chrome stays visible above the sheet so this reads as an overlay
    # on the Record page, not a separate destination.
    s.hit("c-back-item", XC, PAGE_Y + 16, 180, 44, "Text back control on the Record page under the sheet.")
    s.hit("c-save", XC + PHONE_W - 180, PAGE_Y + 16, 180, 44, "Save remains available on the Record page under the sheet.")
    _, asc, desc = measure("< Take an Uber", 17, 400)
    tb = PAGE_Y + 16 + 22 + (asc - desc) * 0.28
    s.T(XC + 20, tb, "< Take an Uber", 17, 400, C["ink"], group=g)
    s.T(XC + PHONE_W - 20, tb, "Save", 17, 600, C["ink"], anchor="end", group=g)
    # Plain white sheet with a thin top rule. No shadow, glass, or card radius.
    sheet_y = PAGE_Y + 60
    s.R(XC, sheet_y, PHONE_W, PAGE_Y + HC - sheet_y, C["page"], group=g)
    s.L(XC + 20, sheet_y, XC + PHONE_W - 20, sheet_y, C["rule"], 1, group=g)
    CL, CR = XC + 20, XC + PHONE_W - 20
    y = sheet_y + 36
    s.T(CL, y, "Before and after", 22, 600, C["ink"], group=g)
    y += 22
    s.T(CL, y, "Shown while you record this update.", 15, 400, C["ink3"], group=g)
    y += 20
    s.T(CL, y, "This occurrence only.", 15, 400, C["ink3"], group=g)
    y += 28
    s.T(CL, y, "Plan", 17, 600, C["ink"], group=g)
    s.L(CL, y + 10, CR, y + 10, C["rule"], 1, group=g)
    y += 32
    s.T(CL, y, "Get to the clinic", 17, 600, C["ink"], group=g)
    y += 22
    s.T(CL, y, "Before", 15, 400, C["ink3"], group=g)
    s.T(CL + 70, y, "Take an Uber", 17, 400, C["ink"], group=g)
    s.T(CR, y, "18.40", 17, 400, C["ink"], anchor="end", group=g)
    y += 22
    s.T(CL, y, "After", 15, 400, C["ink3"], group=g)
    s.T(CL + 70, y, "Take an Uber", 17, 400, C["ink"], group=g)
    s.T(CR, y, "22.00", 17, 600, C["ink"], anchor="end", group=g)
    y += 32
    s.T(CL, y, "Unchanged steps", 15, 400, C["ink3"], group=g)
    y += 22
    s.T(CL, y, "Family car", 15, 400, C["ink2"], group=g)
    s.T(CR, y, "Used gas car", 15, 400, C["ink2"], anchor="end", group=g)
    y += 20
    s.T(CL, y, "Weeknight dinner", 15, 400, C["ink2"], group=g)
    s.T(CR, y, "Cook at home", 15, 400, C["ink2"], anchor="end", group=g)
    y += 32
    s.T(CL, y, "This day, November 11", 17, 600, C["ink"], group=g)
    s.L(CL, y + 10, CR, y + 10, C["rule"], 1, group=g)
    y += 32
    s.T(CL, y, "Take an Uber", 17, 400, C["ink"], group=g)
    s.T(CR, y, "18.40  ->  22.00", 17, 400, C["ink"], anchor="end", group=g)
    y += 22
    s.T(CL, y, "No other item on this day changes.", 15, 400, C["ink3"], group=g)
    y += 20
    s.T(CL, y, "Later days on this item stay 18.40.", 15, 400, C["ink3"], group=g)
    y += 28
    s.hit("c-hide-comparison", XC, y, PHONE_W, 44,
          "Hide the before-and-after sheet. Does not cancel the record.")
    _, asc, desc = measure("Hide comparison", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(CL, tby, "Hide comparison", 17, 400, C["ink"], group=g)
    y += 52
    s.T(CL, y, "Hiding this does not cancel the record.", 15, 400, C["ink3"], group=g)
    c_bottom = y + 20

    extra = dict(
        pages={
            "actions": [XA, PAGE_Y, PHONE_W, HA],
            "record": [XB, PAGE_Y, PHONE_W, HB],
            "comparison": [XC, PAGE_Y, PHONE_W, HC],
        },
        a_bottom=a_bottom, b_bottom=b_bottom, c_bottom=c_bottom,
        sheet_y=sheet_y,
        sample={
            "item": "Take an Uber",
            "date": "Wednesday, November 11, 2026",
            "time": "8:00 AM",
            "scheduled": "18.40",
            "recorded": "22.00",
            "outcome": "Different cost",
            "scope": "This occurrence only",
            "affected_step": "Get to the clinic",
            "illustrative": True,
        },
    )
    write_study(
        out, stem, s, W, H,
        "Budget phone day-item change path (static layout study, illustrative data)",
        "Three portrait journal pages: actions after tapping Take an Uber, Record what happened, and a dismissible before-and-after plan comparison shown as a sheet over Record. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("actions", "State A Actions"),
         ("record", "State B Record"), ("comparison", "State C Comparison"),
         ("annotations", "Study annotations")],
        extra, "Budget phone day-item change path",
    )
    print("day", W, H, "hits", len(s.hits), "b_bottom local", b_bottom - PAGE_Y, "c_bottom local", c_bottom - PAGE_Y)


if __name__ == "__main__":
    # Home, Plan, and the day-item path are finished and must not be
    # regenerated from this revised copy.
    build_cash()
    print("CASH REBUILT")
