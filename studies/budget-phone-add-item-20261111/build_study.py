#!/usr/bin/env python3
"""Build the add-item-through-the-calendar phone journal study."""
from __future__ import annotations

import calendar
import datetime
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from journal_common import (
    C, PHONE_W, PHONE_H, Study, desk_header, measure, page_frame,
)

TODAY = datetime.date(2026, 11, 11)
SELECTED = datetime.date(2026, 11, 19)
assert TODAY.strftime("%A") == "Wednesday"
assert SELECTED.strftime("%A") == "Thursday"
assert datetime.date(2026, 11, 1).weekday() == 6  # Sunday
YELLOW = {13, 20, 25}
RED = {28}

SIDE = 66
PAGE_Y = 148
GAP = 24
FOLD = 844

OUT = Path("/workspace/budget-phone-add-item-20261111")
STEM = "budget-phone-add-item"


def level_of(day):
    if day in RED:
        return "red"
    if day in YELLOW:
        return "yellow"
    return "green"


def tint_of(level):
    return {"green": C["mintFill"], "yellow": C["yellowFill"], "red": C["redFill"]}[level]


def mini_month(s, PX, PY, group, today=11, selected=19):
    """Sunday-first November 2026 mini-month, same cell size as Home."""
    weeks = calendar.Calendar(firstweekday=6).monthdayscalendar(2026, 11)
    assert len(weeks) == 5
    y0 = PY + 16
    weekday_y = y0 + 44 + 10
    cell_w = PHONE_W / 7
    cell_h = 48
    labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    for i, lab in enumerate(labels):
        cx = PX + cell_w * i + cell_w / 2
        s.T(cx, weekday_y + 16, lab, 15, 400, C["ink3"], anchor="middle", group=group)
    grid_y = weekday_y + 22
    for r, week in enumerate(weeks):
        for c, day in enumerate(week):
            if day == 0:
                continue
            x = PX + c * cell_w
            y = grid_y + r * cell_h
            lvl = level_of(day)
            tint = tint_of(lvl)
            s.R(x + 1, y + 1, cell_w - 2, cell_h - 2, tint, group=group)
            is_today = day == today
            is_sel = day == selected
            if is_sel:
                s.R(x + 2.5, y + 2.5, cell_w - 5, cell_h - 5, tint,
                    stroke=C["accent"], sw=1.5, group=group)
            weight = 600 if (is_today or is_sel) else 400
            numeral = str(day)
            nw, asc, desc = measure(numeral, 17, weight)
            nb = y + 18 + (asc - desc) * 0.22
            s.T(x + cell_w / 2, nb, numeral, 17, weight, C["ink"],
                anchor="middle", group=group)
            s.risk_mark(x + cell_w / 2, y + cell_h - 11, lvl, group)
            note = "Mini-month day cell, November %d." % day
            if is_today and is_sel:
                note = "Mini-month day cell, November %d. Today and selected." % day
            elif is_today:
                note = "Mini-month day cell, November %d. Today, not selected." % day
            elif is_sel:
                note = "Mini-month day cell, November %d. Selected day." % day
            s.hit("a-day-%d" % day, x, y, cell_w, cell_h, note)
    last = weeks[-1]
    for c, day in enumerate(last):
        if day != 0:
            continue
        zeros_before = sum(1 for d in last[:c] if d == 0)
        dec_day = zeros_before + 1
        x = PX + c * cell_w
        y = grid_y + 4 * cell_h
        s.R(x + 1, y + 1, cell_w - 2, cell_h - 2, C["page"],
            stroke=C["ruleSoft"], sw=1, group=group)
        _, asc, desc = measure(str(dec_day), 15, 400)
        nb = y + 18 + (asc - desc) * 0.22
        s.T(x + cell_w / 2, nb, str(dec_day), 15, 400, C["ink3"],
            anchor="middle", group=group)
    return grid_y + 5 * cell_h


def toolbar(s, px, py, group, back, back_hit, save=None, save_hit=None):
    """44 pt text toolbar. Back hit is sized to cover a long label without overlapping Save."""
    back_w, asc, desc = measure(back, 17, 400)
    tb = py + 16 + 22 + (asc - desc) * 0.28
    # Size the back hit to cover the label; leave room for Save when present.
    back_hit_w = max(180, 20 + back_w + 12)
    if save:
        back_hit_w = min(back_hit_w, 240)
        s.hit(back_hit, px, py + 16, back_hit_w, 44,
              "Text back control: '%s'." % back)
        s.hit(save_hit, px + PHONE_W - 100, py + 16, 100, 44,
              "Save the new item, top right.")
        s.T(px + PHONE_W - 20, tb, save, 17, 600, C["ink"], anchor="end", group=group)
    else:
        s.hit(back_hit, px, py + 16, min(back_hit_w, PHONE_W), 44,
              "Text back control: '%s'." % back)
    s.T(px + 20, tb, back, 17, 400, C["ink"], group=group)
    s.L(px + 20, py + 60, px + PHONE_W - 20, py + 60, C["rule"], 1, group=group)


def field_label(s, left, y, text, group):
    # 20 pt from the previous rule or field to the label baseline,
    # then 18 pt from the baseline to the control.
    s.T(left, y + 20, text, 15, 400, C["ink3"], group=group)
    return y + 38


def build():
    layers = ["page", "header", "home", "choose", "form", "annotations"]
    s = Study(layers)
    HA = 844
    HB = 844
    HC = 844  # may raise after layout if the form does not fit
    PAGE_H = max(HA, HB, HC)
    W = SIDE + PHONE_W * 3 + GAP * 2 + SIDE
    H = PAGE_Y + PAGE_H + 80

    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone add an item", 22, 600, C["ink"], 44),
        ("Three portrait journal pages. A day selected on Home's mini month, then add.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("The mini month is the only month calendar. There is no full-page month view.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    XC = SIDE + (PHONE_W + GAP) * 2
    PY = PAGE_Y
    page_frame(s, XA, PY, PHONE_W, HA)
    page_frame(s, XB, PY, PHONE_W, HB)
    page_frame(s, XC, PY, PHONE_W, HC)
    s.T(XA, PY - 14, "State A  -  Home, Thursday 19 selected", 15, 600, C["ink2"], group="header")
    s.T(XB, PY - 14, "State B  -  Choose what to add", 15, 600, C["ink2"], group="header")
    s.T(XC, PY - 14, "State C  -  Activity or cost", 15, 600, C["ink2"], group="header")

    AL, AR = XA + 20, XA + PHONE_W - 20
    BL, BR = XB + 20, XB + PHONE_W - 20
    CL, CR = XC + 20, XC + PHONE_W - 20
    ROW_H = 56

    # ----- State A: Home with Thursday, November 19 selected -----
    g = "home"
    # Date heading remains today; it opens the shared picker, as on Home.
    y0 = PY + 16
    s.hit("a-date-heading", XA, y0, PHONE_W, 44,
          "Date heading opens the shared hover date picker. Full-width 44 pt hit.")
    date = "Wednesday, November 11, 2026"
    tw, asc, desc = measure(date, 17, 600)
    tb = y0 + 22 + (asc - desc) * 0.28
    s.T(AL, tb, date, 17, 600, C["ink"], group=g)
    s.chevron(AL + tw + 18, y0 + 22, g, color=C["ink3"], size=5)
    s.L(AL, y0 + 44, AR, y0 + 44, C["rule"], 1, group=g)

    month_bottom = mini_month(s, XA, PY, g, today=11, selected=19)

    # Day schedule for the selected day (not Today)
    y = month_bottom + 18
    s.T(AL, y + 14, "Thursday, November 19", 17, 600, C["ink"], group=g)
    s.L(AL, y + 24, AR, y + 24, C["rule"], 1, group=g)
    y = y + 24
    s.T(AL, y + 22, "Nothing is scheduled this day.", 15, 400, C["ink3"], group=g)
    y = y + 40
    s.hit("a-add-to-day", XA, y, PHONE_W, ROW_H,
          "Add an item to Thursday, November 19. Full-width row.")
    _, asc, desc = measure("Add to Thursday, November 19", 17, 400)
    tby = y + ROW_H / 2 + (asc - desc) * 0.28
    s.T(AL, tby, "Add to Thursday, November 19", 17, 400, C["ink"], group=g)
    s.chevron_right(AR - 6, y + ROW_H / 2, g, color=C["ink3"], size=5)
    y = y + ROW_H
    s.L(AL, y, AR, y, C["rule"], 1, group=g)
    day_bottom = y

    # Plan, same as Home
    y = day_bottom + 18
    s.T(AL, y + 14, "Plan", 17, 600, C["ink"], group=g)
    s.L(AL, y + 24, AR, y + 24, C["rule"], 1, group=g)
    plan_rows = [
        ("a-plan-clinic", "Get to the clinic", "Take an Uber"),
        ("a-plan-car", "Family car", "Used gas car"),
        ("a-plan-dinner", "Weeknight dinner", "Cook at home"),
    ]
    y = y + 24
    for i, (name, step, item) in enumerate(plan_rows):
        ry = y + i * ROW_H
        s.hit(name, XA, ry, PHONE_W, ROW_H,
              "Full-width Plan row. The selected item opens alternatives.")
        if i:
            s.L(AL, ry, AR, ry, C["ruleSoft"], 1, group=g)
        _, asc, desc = measure(step, 17, 400)
        tby = ry + ROW_H / 2 + (asc - desc) * 0.28
        s.T(AL, tby, step, 17, 400, C["ink"], group=g)
        s.chevron(AR - 2, ry + ROW_H / 2, g, color=C["ink3"], size=5)
        s.T(AR - 16, tby, item, 17, 400, C["ink"], anchor="end", group=g)
    plan_bottom = y + len(plan_rows) * ROW_H
    s.L(AL, plan_bottom, AR, plan_bottom, C["rule"], 1, group=g)

    # Destination links sit right after Plan, so the long empty run to the fold is gone.
    LINK_H = 44
    fold_y = PY + FOLD
    ex_y = plan_bottom + 4
    if ex_y + 2 * LINK_H > fold_y:
        ex_y = max(plan_bottom, fold_y - 2 * LINK_H)
    s.hit("a-monthly-expenses", XA, ex_y, PHONE_W, LINK_H,
          "Link to this month's expenses, after Plan. Full-width 44 pt hit.")
    _, asc, desc = measure("Monthly expenses", 17, 400)
    tby = ex_y + 22 + (asc - desc) * 0.28
    s.T(AL, tby, "Monthly expenses", 17, 400, C["ink"], group=g)
    s.chevron_right(AR - 6, ex_y + 22, g, color=C["ink3"], size=5)
    cash_y = ex_y + LINK_H
    s.hit("a-cash-owned-items", XA, cash_y, PHONE_W, LINK_H,
          "Link to cash and owned items, after Plan. Full-width 44 pt hit.")
    s.L(AL, cash_y, AR, cash_y, C["ruleSoft"], 1, group=g)
    _, asc, desc = measure("Cash and owned items", 17, 400)
    tby = cash_y + 22 + (asc - desc) * 0.28
    s.T(AL, tby, "Cash and owned items", 17, 400, C["ink"], group=g)
    s.chevron_right(AR - 6, cash_y + 22, g, color=C["ink3"], size=5)
    cap_y = cash_y + LINK_H
    s.T(AL, cap_y + 20, "Opens this month's expenses.", 15, 400, C["ink3"], group=g)
    s.T(AL, cap_y + 40, "Opens cash and owned items.", 15, 400, C["ink3"], group=g)
    s.T(AL, cap_y + 60, "Amounts in USD. Sample values are illustrative.", 13, 400, C["ink3"], group=g)
    a_bottom = cap_y + 76
    # Fold mark only if content actually continues past 844.
    if a_bottom - PY > FOLD + 8:
        if cap_y <= fold_y - 16:
            s.T(AL, fold_y - 14, "844 pt fold - content continues", 13, 400, C["ink3"],
                group="annotations")
        s.fold_line(AL, fold_y, AR, "annotations")

    # ----- State B: choose what to add -----
    g = "choose"
    toolbar(s, XB, PY, g, "< Thursday, November 19", "b-back-day")
    s.T(BL, PY + 92, "Add an item", 22, 600, C["ink"], group=g)
    s.T(BL, PY + 120, "Thursday, November 19, 2026", 17, 400, C["ink2"], group=g)
    s.T(BL, PY + 144, "The date comes from the selected day.", 15, 400, C["ink3"], group=g)

    kinds = [
        ("b-kind-activity", "Activity or cost"),
        ("b-kind-pay", "Pay"),
        ("b-kind-debt", "Debt"),
        ("b-kind-cash", "Cash or owned item"),
    ]
    y = PY + 168
    s.L(BL, y, BR, y, C["rule"], 1, group=g)
    for i, (name, label) in enumerate(kinds):
        ry = y + i * ROW_H
        s.hit(name, XB, ry, PHONE_W, ROW_H,
              "Full-width row. Opens the %s form for this day." % label.lower())
        if i:
            s.L(BL, ry, BR, ry, C["ruleSoft"], 1, group=g)
        _, asc, desc = measure(label, 17, 400)
        tby = ry + ROW_H / 2 + (asc - desc) * 0.28
        s.T(BL, tby, label, 17, 400, C["ink"], group=g)
        s.chevron_right(BR - 6, ry + ROW_H / 2, g, color=C["ink3"], size=5)
    b_bottom = y + len(kinds) * ROW_H + 24
    s.L(BL, y + len(kinds) * ROW_H, BR, y + len(kinds) * ROW_H, C["rule"], 1, group=g)

    # ----- State C: Activity or cost form, date prefilled -----
    g = "form"
    toolbar(s, XC, PY, g, "< Add an item", "c-back-choose", "Save", "c-save")
    s.T(CL, PY + 92, "Add activity or cost", 22, 600, C["ink"], group=g)
    s.T(CL, PY + 120, "The date comes from Thursday, November 19.", 15, 400, C["ink3"], group=g)

    def group_head(y, title):
        s.T(CL, y, title, 17, 600, C["ink"], group=g)
        s.L(CL, y + 10, CR, y + 10, C["rule"], 1, group=g)
        return y + 10

    def boxed_field(x, y, w, value, hit_name, align="start", weight=400, fill=None):
        s.R(x, y, w, 44, C["page"], stroke=C["rule"], sw=1, group=g)
        s.hit(hit_name, x, y, w, 44, "Editor field, 44 pt tall.")
        fill = fill or (C["ink2"] if weight == 400 else C["ink"])
        _, asc, desc = measure(value, 17, weight)
        tby = y + 22 + (asc - desc) * 0.28
        if align == "end":
            s.T(x + w - 10, tby, value, 17, weight, fill, anchor="end", group=g)
        else:
            s.T(x + 10, tby, value, 17, weight, fill, group=g)
        return y + 44

    def radio_row(y, label, selected, hit_name):
        s.hit(hit_name, XC, y, PHONE_W, 44, "Full-width repeat option.")
        s.radio(CL + 8, y + 22, selected, g)
        _, asc, desc = measure(label, 17, 600 if selected else 400)
        tby = y + 22 + (asc - desc) * 0.28
        s.T(CL + 28, tby, label, 17, 600 if selected else 400,
            C["ink"] if selected else C["ink2"], group=g)
        return y + 44

    y = PY + 160
    y = group_head(y, "Item")
    y = field_label(s, CL, y, "Name", g)
    y = boxed_field(CL, y, CR - CL, "New item", "c-field-name")
    y += 28

    y = group_head(y, "Timing")
    y = field_label(s, CL, y, "Date", g)
    y = boxed_field(CL, y, CR - CL, "Thursday, November 19, 2026",
                    "c-field-date", weight=400, fill=C["ink"])
    y = field_label(s, CL, y, "Time", g)
    y = boxed_field(CL, y, 180, "Add a time", "c-field-time")
    y += 28

    y = group_head(y, "Repeat")
    y = radio_row(y, "Does not repeat", True, "c-repeat-none")
    y = radio_row(y, "Specific dates each month", False, "c-repeat-monthly")
    y = radio_row(y, "Every X days", False, "c-repeat-every")
    # Interval field for the Every X days option, same structure as the schedule editor.
    s.hit("c-field-interval-days", CL + 58, y, 72, 44, "Every X days interval field, 44 pt tall.")
    _, asc, desc = measure("Every", 17, 400)
    tb = y + 22 + (asc - desc) * 0.28
    s.T(CL, tb, "Every", 17, 400, C["ink2"], group=g)
    s.R(CL + 58, y, 72, 44, C["page"], stroke=C["rule"], sw=1, group=g)
    _, asc, desc = measure("14", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(CL + 58 + 62, tby, "14", 17, 600, C["ink2"], anchor="end", group=g)
    s.T(CL + 58 + 72 + 12, tb, "days", 17, 400, C["ink2"], group=g)
    y += 44
    y += 28

    y = group_head(y, "Amount")
    y = field_label(s, CL, y, "Amount (USD)", g)
    y = boxed_field(CL, y, 160, "0.00", "c-field-amount", align="end",
                    weight=600, fill=C["ink"])
    c_bottom = y + 24

    # If the form ran past 844, we already framed HC as 844. Check and warn.
    c_local = c_bottom - PY
    a_local = a_bottom - PY
    b_local = b_bottom - PY
    print("layout a_local", a_local, "b_local", b_local, "c_local", c_local,
          "HA", HA, "HB", HB, "HC", HC)

    extra = dict(
        pages={
            "home": [XA, PY, PHONE_W, HA],
            "choose": [XB, PY, PHONE_W, HB],
            "form": [XC, PY, PHONE_W, HC],
        },
        a_bottom_local=a_local,
        b_bottom_local=b_local,
        c_bottom_local=c_local,
        fold_y=fold_y,
        plan_bottom_local=plan_bottom - PY,
        sample={
            "today": "Wednesday, November 11, 2026",
            "selected": "Thursday, November 19, 2026",
            "repeat_default": "Does not repeat",
            "illustrative": True,
        },
    )
    s.write(
        OUT, STEM, W, H,
        "Budget phone add an item (static layout study, illustrative data)",
        "Three portrait journal pages: Home with Thursday, November 19 selected on the mini month and an add row for that day; a chooser of Activity or cost, Pay, Debt, or Cash or owned item; and an activity-or-cost form prefilled with that date. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("home", "State A Home"),
         ("choose", "State B Choose"), ("form", "State C Form"),
         ("annotations", "Study annotations")],
        extra, "Budget phone add an item",
    )
    print("add-item", W, H, "hits", len(s.hits))


if __name__ == "__main__":
    build()
