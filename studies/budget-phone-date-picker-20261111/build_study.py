#!/usr/bin/env python3
"""Build the shared phone date-picker study."""
from __future__ import annotations

import calendar
import datetime
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from journal_common import (
    C, PHONE_W, Study, desk_header, measure, page_frame,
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

OUT = Path("/workspace/budget-phone-date-picker-20261111")
STEM = "budget-phone-date-picker"


def level_of(day):
    if day in RED:
        return "red"
    if day in YELLOW:
        return "yellow"
    return "green"


def tint_of(level):
    return {"green": C["mintFill"], "yellow": C["yellowFill"], "red": C["redFill"]}[level]


def date_heading(s, px, py, group, label, hit_name, note, chevron_up=False):
    s.hit(hit_name, px, py + 16, PHONE_W, 44, note)
    left = px + 20
    tw, asc, desc = measure(label, 17, 600)
    tb = py + 16 + 22 + (asc - desc) * 0.28
    s.T(left, tb, label, 17, 600, C["ink"], group=group)
    # 18 pt gap after the date, matching the Home study.
    if chevron_up:
        # Upward V: flip the downward chevron by drawing two lines.
        x = left + tw + 18
        y = py + 16 + 22
        size = 5
        color = C["ink3"]
        s.L(x - size, y + size * 0.35, x, y - size * 0.45, color, 1.4, group=group)
        s.L(x, y - size * 0.45, x + size, y + size * 0.35, color, 1.4, group=group)
    else:
        s.chevron(left + tw + 18, py + 16 + 22, group, color=C["ink3"], size=5)
    s.L(left, py + 60, px + PHONE_W - 20, py + 60, C["rule"], 1, group=group)
    return py + 60


def mini_month(s, px, grid_y, group, today=11, selected=11, hit_prefix="day",
               include_trailing=True):
    """Sunday-first November 2026 mini-month, same cell size as Home."""
    weeks = calendar.Calendar(firstweekday=6).monthdayscalendar(2026, 11)
    assert len(weeks) == 5
    cell_w = PHONE_W / 7
    cell_h = 48
    labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    weekday_y = grid_y
    for i, lab in enumerate(labels):
        cx = px + cell_w * i + cell_w / 2
        s.T(cx, weekday_y + 16, lab, 15, 400, C["ink3"], anchor="middle", group=group)
    days_y = weekday_y + 22
    for r, week in enumerate(weeks):
        for c, day in enumerate(week):
            if day == 0:
                continue
            x = px + c * cell_w
            y = days_y + r * cell_h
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
            _, asc, desc = measure(numeral, 17, weight)
            nb = y + 18 + (asc - desc) * 0.22
            s.T(x + cell_w / 2, nb, numeral, 17, weight, C["ink"],
                anchor="middle", group=group)
            s.risk_mark(x + cell_w / 2, y + cell_h - 11, lvl, group)
            note = "Day cell, November %d." % day
            if is_today and is_sel:
                note = "Day cell, November %d. Today and selected." % day
            elif is_today:
                note = "Day cell, November %d. Today, not selected." % day
            elif is_sel:
                note = "Day cell, November %d. Selected day." % day
            s.hit("%s-%d" % (hit_prefix, day), x, y, cell_w, cell_h, note)
    if include_trailing:
        last = weeks[-1]
        for c, day in enumerate(last):
            if day != 0:
                continue
            zeros_before = sum(1 for d in last[:c] if d == 0)
            dec_day = zeros_before + 1
            x = px + c * cell_w
            y = days_y + 4 * cell_h
            s.R(x + 1, y + 1, cell_w - 2, cell_h - 2, C["page"],
                stroke=C["ruleSoft"], sw=1, group=group)
            _, asc, desc = measure(str(dec_day), 15, 400)
            nb = y + 18 + (asc - desc) * 0.22
            s.T(x + cell_w / 2, nb, str(dec_day), 15, 400, C["ink3"],
                anchor="middle", group=group)
    return days_y + 5 * cell_h


def build():
    layers = ["page", "header", "closed", "open", "annotations"]
    s = Study(layers)
    HA = 844
    HB = 844
    PAGE_H = max(HA, HB)
    W = SIDE + PHONE_W * 2 + GAP + SIDE
    H = PAGE_Y + PAGE_H + 80

    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone shared date picker", 22, 600, C["ink"], 44),
        ("Two portrait journal pages. The Home date heading opens the shared picker as an inline expansion.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("The grid matches Home's mini month. Day cells are 44 pt or larger. Today and the selected day are both marked.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    PY = PAGE_Y
    page_frame(s, XA, PY, PHONE_W, HA)
    page_frame(s, XB, PY, PHONE_W, HB)
    s.T(XA, PY - 12, "State A  -  Heading closed", 15, 600, C["ink2"], group="header")
    s.T(XB, PY - 12, "State B  -  Picker open", 15, 600, C["ink2"], group="header")
    AL, AR = XA + 20, XA + PHONE_W - 20
    BL, BR = XB + 20, XB + PHONE_W - 20

    # ----- State A: Home date heading closed, mini month -----
    g = "closed"
    date_heading(
        s, XA, PY, g, "Wednesday, November 11, 2026", "a-date-heading",
        "Date heading opens the shared date picker. Full-width 44 pt hit.",
        chevron_up=False,
    )
    grid_bottom = mini_month(s, XA, PY + 70, g, today=11, selected=11, hit_prefix="a-day")
    # Peek of Today so this still reads as Home.
    y = grid_bottom + 16
    s.T(AL, y + 16, "Today", 17, 600, C["ink"], group=g)
    s.L(AL, y + 26, AR, y + 26, C["rule"], 1, group=g)
    y = y + 26
    # One schedule row peek
    s.L(AL, y + 56, AR, y + 56, C["ruleSoft"], 1, group=g)
    _, asc, desc = measure("Riverside Clinic", 17, 400)
    tby = y + 28 + (asc - desc) * 0.28
    s.T(AL, tby, "Riverside Clinic", 17, 400, C["ink"], group=g)
    s.T(AR, tby, "+2,239.00", 17, 400, C["ink"], anchor="end", group=g)
    y = y + 56
    s.T(AL, y + 24, "The date heading opens the shared picker.", 15, 400, C["ink3"], group=g)
    s.T(AL, y + 44, "The same picker is used from monthly expenses.", 15, 400, C["ink3"], group=g)
    a_bottom = y + 64

    # ----- State B: picker open as an inline expansion under the heading -----
    g = "open"
    date_heading(
        s, XB, PY, g, "Thursday, November 19, 2026", "b-date-heading",
        "Date heading, open. Tap again to dismiss. Full-width 44 pt hit.",
        chevron_up=True,
    )
    # Plain expansion under the heading: no card, shadow, or glass.
    # Month browse row, 44 pt hits for prev/next and Today.
    nav_y = PY + 60
    s.hit("b-prev-month", XB, nav_y, 44, 44,
          "Previous month. 44 pt hit.")
    s.hit("b-next-month", XB + PHONE_W - 44 - 88, nav_y, 44, 44,
          "Next month. 44 pt hit.")
    s.hit("b-today", XB + PHONE_W - 88, nav_y, 88, 44,
          "Today button. Jumps to Wednesday, November 11. 44 pt hit.")
    # Prev chevron (left-pointing)
    cx = XB + 22
    cy = nav_y + 22
    s.L(cx + 5 * 0.35, cy - 5, cx - 5 * 0.45, cy, C["ink"], 1.4, group=g)
    s.L(cx - 5 * 0.45, cy, cx + 5 * 0.35, cy + 5, C["ink"], 1.4, group=g)
    # Next chevron (right-pointing)
    nx = XB + PHONE_W - 88 - 22
    s.L(nx - 5 * 0.35, cy - 5, nx + 5 * 0.45, cy, C["ink"], 1.4, group=g)
    s.L(nx + 5 * 0.45, cy, nx - 5 * 0.35, cy + 5, C["ink"], 1.4, group=g)
    _, asc, desc = measure("November 2026", 17, 600)
    tb = nav_y + 22 + (asc - desc) * 0.28
    s.T(XB + PHONE_W / 2 - 20, tb, "November 2026", 17, 600, C["ink"],
        anchor="middle", group=g)
    _, asc, desc = measure("Today", 17, 400)
    s.T(XB + PHONE_W - 20, tb, "Today", 17, 400, C["ink"], anchor="end", group=g)
    s.L(BL, nav_y + 44, BR, nav_y + 44, C["rule"], 1, group=g)

    grid_bottom = mini_month(
        s, XB, nav_y + 52, g, today=11, selected=19, hit_prefix="b-day",
    )
    y = grid_bottom + 8
    s.hit("b-dismiss", XB, y, PHONE_W, 44,
          "Dismiss the date picker. Full-width 44 pt hit.")
    _, asc, desc = measure("Dismiss", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL, tby, "Dismiss", 17, 400, C["ink"], group=g)
    y += 52
    s.T(BL, y, "Today is Wednesday, November 11.", 15, 400, C["ink3"], group=g)
    y += 20
    s.T(BL, y, "The selected day is Thursday, November 19.", 15, 400, C["ink3"], group=g)
    y += 20
    s.T(BL, y, "The grid matches the mini month on Home.", 15, 400, C["ink3"], group=g)
    b_bottom = y + 24

    a_local = a_bottom - PY
    b_local = b_bottom - PY
    print("layout a_local", a_local, "b_local", b_local)
    for local, left, right in ((a_local, AL, AR), (b_local, BL, BR)):
        if local > FOLD + 8:
            fold_y = PY + FOLD
            s.T(left, fold_y - 20, "844 pt fold - content continues", 13, 400,
                C["ink3"], group="annotations")
            s.fold_line(left, fold_y, right, "annotations")

    extra = dict(
        pages={"closed": [XA, PY, PHONE_W, HA], "open": [XB, PY, PHONE_W, HB]},
        a_bottom_local=a_local,
        b_bottom_local=b_local,
        sample={
            "today": "Wednesday, November 11, 2026",
            "selected": "Thursday, November 19, 2026",
            "month": "November 2026",
            "cell": "55.71 x 48",
            "illustrative": True,
        },
    )
    s.write(
        OUT, STEM, W, H,
        "Budget phone shared date picker (static layout study, illustrative data)",
        "Two portrait journal pages: the Home date heading closed, and the shared date picker open as an inline expansion with month browse, a Today button, today and selected day marked, and Dismiss. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("closed", "State A Closed"),
         ("open", "State B Open"), ("annotations", "Study annotations")],
        extra, "Budget phone shared date picker",
    )
    print("date-picker", W, H, "hits", len(s.hits))


if __name__ == "__main__":
    build()
