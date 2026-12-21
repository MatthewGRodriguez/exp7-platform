#!/usr/bin/env python3
"""Build the add-an-alternative phone journal study."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from journal_common import (
    C, PHONE_W, PHONE_H, Study, desk_header, measure, page_frame,
)

SIDE = 66
PAGE_Y = 148
GAP = 24
FOLD = 844

OUT = Path("/workspace/budget-phone-add-alternative-20261111")
STEM = "budget-phone-add-alternative"

ROW_H = 56


def toolbar(s, px, py, group, back, back_hit, action=None, action_hit=None):
    """44 pt text toolbar. Hits are sized to their labels and do not overlap."""
    back_w, asc, desc = measure(back, 17, 400)
    tb = py + 16 + 22 + (asc - desc) * 0.28
    back_hit_w = max(180, 20 + back_w + 12)
    if action:
        act_w, _, _ = measure(action, 17, 600)
        act_hit_w = max(100, 20 + act_w + 12)
        # Leave at least 16 pt between the two hits.
        back_hit_w = min(back_hit_w, PHONE_W - act_hit_w - 16)
        s.hit(back_hit, px, py + 16, back_hit_w, 44,
              "Text back control: '%s'." % back)
        s.hit(action_hit, px + PHONE_W - act_hit_w, py + 16, act_hit_w, 44,
              "Primary action: '%s'." % action)
        s.T(px + PHONE_W - 20, tb, action, 17, 600, C["ink"],
            anchor="end", group=group)
    else:
        s.hit(back_hit, px, py + 16, min(back_hit_w, PHONE_W), 44,
              "Text back control: '%s'." % back)
    s.T(px + 20, tb, back, 17, 400, C["ink"], group=group)
    s.L(px + 20, py + 60, px + PHONE_W - 20, py + 60, C["rule"], 1, group=group)


def field_label(s, left, y, text, group):
    s.T(left, y + 20, text, 15, 400, C["ink3"], group=group)
    return y + 38


def build():
    layers = ["page", "header", "list", "category", "form", "annotations"]
    s = Study(layers)
    HA = 844
    HB = 844
    HC = 844  # form plus star row under Name
    PAGE_H = max(HA, HB, HC)
    W = SIDE + PHONE_W * 3 + GAP * 2 + SIDE
    H = PAGE_Y + PAGE_H + 80

    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone add an alternative", 22, 600, C["ink"], 44),
        ("Three portrait journal pages. Alternatives list, first-alternative category, new alternative.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("Next is the requirement review already drawn in Plan and alternatives. The current plan stays until Accept.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    XC = SIDE + (PHONE_W + GAP) * 2
    PY = PAGE_Y
    page_frame(s, XA, PY, PHONE_W, HA)
    page_frame(s, XB, PY, PHONE_W, HB)
    page_frame(s, XC, PY, PHONE_W, HC)

    s.T(XA, PY - 12, "State A  -  Alternatives", 15, 600, C["ink2"], group="header")
    s.T(XB, PY - 12, "State B  -  Name the category", 15, 600, C["ink2"], group="header")
    s.T(XC, PY - 12, "State C  -  New alternative", 15, 600, C["ink2"], group="header")

    AL, AR = XA + 20, XA + PHONE_W - 20
    BL, BR = XB + 20, XB + PHONE_W - 20
    CL, CR = XC + 20, XC + PHONE_W - 20

    # ----- State A: Family car alternatives list -----
    g = "list"
    toolbar(s, XA, PY, g, "< Plan", "a-back-plan")
    s.T(AL, PY + 92, "Family car", 22, 600, C["ink"], group=g)
    s.T(AL, PY + 116, "Used gas car is in use.", 15, 400, C["ink3"], group=g)
    s.T(AL, PY + 136, "Preferred is a mark, not a selection.", 15, 400, C["ink3"], group=g)
    s.L(AL, PY + 152, AR, PY + 152, C["rule"], 1, group=g)

    # Tesla is not on this list yet; this study is about adding it.
    alts = [
        ("a-alt-gas", "Used gas car", "in use", True, False),
        ("a-alt-bike", "City bike share", "Unavailable", False, True),
    ]
    y = PY + 152
    for i, (name, title, tag, checked, unavail) in enumerate(alts):
        ry = y + i * ROW_H
        if not unavail:
            s.hit(name, XA, ry, PHONE_W, ROW_H,
                  "Full-width alternative row. Used gas car is the current selection.")
        if i:
            s.L(AL, ry, AR, ry, C["ruleSoft"], 1, group=g)
        cx = AL + 8
        cy = ry + ROW_H / 2
        s.checkbox(cx, cy, False if unavail else checked, g)
        fill = C["ink3"] if unavail else C["ink"]
        wt = 600 if checked else 400
        _, asc, desc = measure(title, 17, wt)
        tby = ry + ROW_H / 2 + (asc - desc) * 0.28
        s.T(AL + 28, tby, title, 17, wt, fill, group=g)
        s.T(AR, tby, tag, 15, 400, C["ink3"] if unavail else C["ink2"],
            anchor="end", group=g)
    list_bottom = y + len(alts) * ROW_H
    s.L(AL, list_bottom, AR, list_bottom, C["rule"], 1, group=g)

    add_y = list_bottom
    s.hit("a-add-alternative", XA, add_y, PHONE_W, 44,
          "Full-width row. Adds an alternative; destination, right chevron.")
    _, asc, desc = measure("+ Add an alternative", 17, 400)
    tby = add_y + 22 + (asc - desc) * 0.28
    s.T(AL, tby, "+ Add an alternative", 17, 400, C["ink"], group=g)
    s.chevron_right(AR - 6, add_y + 22, g, color=C["ink3"], size=5)
    add_bottom = add_y + 44
    s.L(AL, add_bottom, AR, add_bottom, C["rule"], 1, group=g)
    s.T(AL, add_bottom + 24, "Unavailable choices stay visible and are not selected.", 15, 400, C["ink3"], group=g)
    a_bottom = add_bottom + 40

    # ----- State B: first-alternative case, name the shared category -----
    g = "category"
    toolbar(s, XB, PY, g, "< Used gas car", "b-back-item", "Next", "b-next")
    s.T(BL, PY + 92, "Name the category", 22, 600, C["ink"], group=g)
    s.T(BL, PY + 120, "Used gas car and its alternatives are", 15, 400, C["ink3"], group=g)
    s.T(BL, PY + 140, "choices for the same need. Name that need.", 15, 400, C["ink3"], group=g)

    def boxed_field(px, left, right, y, value, hit_name, group, align="start",
                    weight=600, fill=None, note="Editor field, 44 pt tall."):
        w = right - left
        s.R(left, y, w, 44, C["page"], stroke=C["rule"], sw=1, group=group)
        s.hit(hit_name, left, y, w, 44, note)
        fill = fill or C["ink"]
        _, asc, desc = measure(value, 17, weight)
        tby = y + 22 + (asc - desc) * 0.28
        if align == "end":
            s.T(left + w - 10, tby, value, 17, weight, fill, anchor="end", group=group)
        else:
            s.T(left + 10, tby, value, 17, weight, fill, group=group)
        return y + 44

    y = PY + 168
    y = field_label(s, BL, y, "What do these choices have in common?", g)
    y = boxed_field(XB, BL, BR, y, "Family car", "b-field-category", g,
                    note="Category name, typed by the user. 44 pt tall.")
    s.T(BL, y + 24, "You name the category. It is not invented.", 15, 400, C["ink3"], group=g)
    s.T(BL, y + 44, "This step is only for the first alternative.", 15, 400, C["ink3"], group=g)
    b_bottom = y + 60

    # ----- State C: new alternative form -----
    g = "form"
    toolbar(s, XC, PY, g, "< Family car", "c-back-list",
            "Continue to requirements", "c-continue")
    s.T(CL, PY + 92, "New alternative in Family car", 22, 600, C["ink"], group=g)
    # Title may be wide; check after layout. Fallback handled if needed.
    s.T(CL, PY + 120, "Cost, timing, and requirements can differ.", 15, 400, C["ink3"], group=g)
    s.T(CL, PY + 140, "The current plan stays until you Accept.", 15, 400, C["ink3"], group=g)

    def group_head(y, title):
        s.T(CL, y, title, 17, 600, C["ink"], group=g)
        s.L(CL, y + 10, CR, y + 10, C["rule"], 1, group=g)
        return y + 10

    def radio_row(y, label, selected, hit_name):
        s.hit(hit_name, XC, y, PHONE_W, 44, "Full-width repeat option.")
        s.radio(CL + 8, y + 22, selected, g)
        _, asc, desc = measure(label, 17, 600 if selected else 400)
        tby = y + 22 + (asc - desc) * 0.28
        s.T(CL + 28, tby, label, 17, 600 if selected else 400,
            C["ink"] if selected else C["ink2"], group=g)
        return y + 44

    y = PY + 168
    y = group_head(y, "Item")
    y = field_label(s, CL, y, "Name", g)
    y = boxed_field(XC, CL, CR, y, "Tesla", "c-field-name", g)

    # Star under the item name: unpressed outline, marks this alternative preferred.
    y += 8
    s.hit("c-mark-preferred", XC, y, PHONE_W, 44,
          "Full-width row. Outline star; press to mark this alternative preferred.")
    s.star(CL + 9, y + 22, 8, filled=False, group=g, color=C["accent"], sw=1.4)
    _, asc, desc = measure("Mark preferred", 15, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(CL + 24, tby, "Mark preferred", 15, 400, C["ink3"], group=g)
    y += 44

    y += 28
    y = group_head(y, "Cost")
    y = field_label(s, CL, y, "Cost each time (USD)", g)
    y = boxed_field(XC, CL, CL + 160, y, "0.00", "c-field-cost", g,
                    align="end", weight=600, fill=C["ink"])

    y += 28
    y = group_head(y, "Timing")
    y = field_label(s, CL, y, "Starts", g)
    y = boxed_field(XC, CL, CR, y, "Wednesday, November 11, 2026",
                    "c-field-starts", g, weight=400, fill=C["ink"])

    y += 28
    y = group_head(y, "Repeat")
    y = radio_row(y, "Same schedule as Used gas car", True, "c-repeat-same")
    y = radio_row(y, "Does not repeat", False, "c-repeat-none")
    y = radio_row(y, "Specific dates each month", False, "c-repeat-monthly")
    y = radio_row(y, "Every X days", False, "c-repeat-every")
    s.hit("c-field-interval-days", CL + 58, y, 72, 44,
          "Every X days interval field, 44 pt tall.")
    _, asc, desc = measure("Every", 17, 400)
    tb = y + 22 + (asc - desc) * 0.28
    s.T(CL, tb, "Every", 17, 400, C["ink2"], group=g)
    s.R(CL + 58, y, 72, 44, C["page"], stroke=C["rule"], sw=1, group=g)
    _, asc, desc = measure("14", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(CL + 58 + 62, tby, "14", 17, 600, C["ink2"], anchor="end", group=g)
    s.T(CL + 58 + 72 + 12, tb, "days", 17, 400, C["ink2"], group=g)
    y += 44
    s.T(CL, y + 20, "Continue to the requirement review.", 15, 400, C["ink3"], group=g)
    c_bottom = y + 34

    a_local = a_bottom - PY
    b_local = b_bottom - PY
    c_local = c_bottom - PY
    print("layout a_local", a_local, "b_local", b_local, "c_local", c_local)

    # If C (or any page) ran past 844, raise PAGE_H and redraw is not automatic;
    # we planned 844. If content overflows, reprint and rebuild with a taller page.
    for local, left, right in (
        (a_local, AL, AR),
        (b_local, BL, BR),
        (c_local, CL, CR),
    ):
        if local > FOLD + 8:
            fold_y = PY + FOLD
            s.T(left, fold_y - 20, "844 pt fold - content continues", 13, 400,
                C["ink3"], group="annotations")
            s.fold_line(left, fold_y, right, "annotations")

    extra = dict(
        pages={
            "list": [XA, PY, PHONE_W, HA],
            "category": [XB, PY, PHONE_W, HB],
            "form": [XC, PY, PHONE_W, HC],
        },
        a_bottom_local=a_local,
        b_bottom_local=b_local,
        c_bottom_local=c_local,
        fold_y=PY + FOLD,
        sample={
            "category": "Family car",
            "in_use": "Used gas car",
            "unavailable": "City bike share",
            "new_alternative": "Tesla",
            "cost_each_time": "0.00",
            "starts": "Wednesday, November 11, 2026",
            "repeat_default": "Same schedule as Used gas car",
            "preferred_star": "unpressed outline",
            "illustrative": True,
        },
        flow={
            "from_1_8_57": [
                "alt2:open", "alt2:addalt", "step cat then alt",
                "Name the category", "Cost each time", "Starts",
                "Same schedule as current / Once / Dates each month / Every X days",
            ],
            "next": "Requirement review (Plan and alternatives State C). Current plan stays until Accept.",
        },
    )
    s.write(
        OUT, STEM, W, H,
        "Budget phone add an alternative (static layout study, illustrative data)",
        "Three portrait journal pages: Family car alternatives with Used gas car in use, City bike share Unavailable, and an Add an alternative row; the first-alternative step where the user names the shared category; and a new alternative form for Tesla. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("list", "State A Alternatives"),
         ("category", "State B Category"), ("form", "State C Form"),
         ("annotations", "Study annotations")],
        extra, "Budget phone add an alternative",
    )
    print("add-alternative", W, H, "hits", len(s.hits),
          "title_w", measure("New alternative in Family car", 22, 600)[0])


if __name__ == "__main__":
    build()
