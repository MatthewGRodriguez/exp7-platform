#!/usr/bin/env python3
"""Build the phone Plan switch review (before and after) study."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from journal_common import (
    C, PHONE_W, Study, desk_header, measure, page_frame,
)

SIDE = 66
PAGE_Y = 148
GAP = 24
FOLD = 844
ROW_H = 64

OUT = Path("/workspace/budget-phone-plan-switch-review-20261111")
STEM = "budget-phone-plan-switch-review"


def toolbar(s, px, py, group, back, back_hit):
    back_w, asc, desc = measure(back, 17, 400)
    tb = py + 16 + 22 + (asc - desc) * 0.28
    back_hit_w = max(180, 20 + back_w + 12)
    s.hit(back_hit, px, py + 16, min(back_hit_w, PHONE_W), 44,
          "Text back control: '%s'." % back)
    s.T(px + 20, tb, back, 17, 400, C["ink"], group=group)
    s.L(px + 20, py + 60, px + PHONE_W - 20, py + 60, C["rule"], 1, group=group)


def proposal_header(s, px, py, left, right, group):
    s.T(left, py + 92, "Proposal", 22, 600, C["ink"], group=group)
    s.T(left, py + 118, "Family car switches from Used gas car", 15, 400, C["ink3"], group=group)
    s.T(left, py + 138, "to Tesla from Wednesday, November 11, 2026.", 15, 400, C["ink3"], group=group)
    s.T(left, py + 162, "Every affected requirement is resolved.", 15, 400, C["ink3"], group=group)
    s.T(left, py + 182, "The current plan is unchanged until you Accept.", 15, 400, C["ink3"], group=group)
    return py + 182  # last caption baseline; section_head adds the rule and heading



def section_head(s, left, right, prev_baseline, title, group):
    """Rule 20 pt below the previous text block, above the heading.
    Heading has ~28 pt visual space above. Caption sits clearly below the heading.
    Returns the baseline of the second caption line.
    """
    _, cap_asc, cap_desc = measure(
        "The current plan is unchanged until you Accept.", 15, 400)
    prev_bottom = prev_baseline + cap_desc * 0.6
    rule_y = prev_bottom + 20
    s.L(left, rule_y, right, rule_y, C["rule"], 1, group=group)

    _, h_asc, h_desc = measure(title, 17, 600)
    heading_y0 = prev_bottom + 28
    if heading_y0 < rule_y + 8:
        heading_y0 = rule_y + 8
    heading_baseline = heading_y0 + h_asc * 0.78
    s.T(left, heading_baseline, title, 17, 600, C["ink"], group=group)

    heading_bottom = heading_baseline + h_desc * 0.6
    # 20 pt of clear space from the heading block to the caption block.
    cap1 = heading_bottom + 20 + cap_asc * 0.78
    s.T(left, cap1, "Amounts are for November 2026,", 15, 400, C["ink3"], group=group)
    cap2 = cap1 + 20
    s.T(left, cap2, "the month Tesla starts.", 15, 400, C["ink3"], group=group)
    return cap2


def plan_row(s, px, left, right, y, name, selected, requires, amount, hit, group,
             wash=None, note=""):
    if wash:
        s.R(px, y, PHONE_W, ROW_H, wash, group=group)
    s.hit(hit, px, y, PHONE_W, ROW_H, note or "Full-width plan step row.")
    s.L(left, y, right, y, C["ruleSoft"], 1, group=group)
    _, asc, desc = measure(name, 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(left, tby, name, 17, 600, C["ink"], group=group)
    if amount:
        s.T(right, tby, amount, 17, 400, C["ink"], anchor="end", group=group)
    # Second line: selected item and quiet requires.
    sub = selected if not requires else "%s  -  %s" % (selected, requires)
    _, asc, desc = measure(sub, 15, 400)
    s.T(left, y + 46 + (asc - desc) * 0.20, sub, 15, 400, C["ink2"], group=group)
    return y + ROW_H


def build():
    layers = ["page", "header", "before", "after", "annotations"]
    s = Study(layers)
    HA = 844
    HB = 844
    PAGE_H = max(HA, HB)
    W = SIDE + PHONE_W * 2 + GAP + SIDE
    H = PAGE_Y + PAGE_H + 80

    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone Plan switch review", 22, 600, C["ink"], 44),
        ("Two portrait journal pages. Full plan before and after switching Family car to Tesla.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("Affected earlier and later steps use muted lavender (before) and mint (after). The current plan stays until Accept.", 13, 400, C["ink3"], 106),
    ])
    XA = SIDE
    XB = SIDE + PHONE_W + GAP
    PY = PAGE_Y
    page_frame(s, XA, PY, PHONE_W, HA)
    page_frame(s, XB, PY, PHONE_W, HB)
    s.T(XA, PY - 12, "State A  -  Before", 15, 600, C["ink2"], group="header")
    s.T(XB, PY - 12, "State B  -  After", 15, 600, C["ink2"], group="header")
    AL, AR = XA + 20, XA + PHONE_W - 20
    BL, BR = XB + 20, XB + PHONE_W - 20

    # ----- State A: Before -----
    g = "before"
    toolbar(s, XA, PY, g, "< Plan", "a-back-plan")
    y = proposal_header(s, XA, PY, AL, AR, g)
    y = section_head(s, AL, AR, y, "Before  -  5 steps", g)
    y += 16
    s.L(AL, y, AR, y, C["rule"], 1, group=g)

    before_rows = [
        ("a-step-clinic", "Get to the clinic", "Take an Uber", None, "36.80", None,
         "Unchanged earlier step."),
        ("a-step-car", "Family car", "Used gas car", "Requires Gas, Maintenance", None, C["wash"],
         "Affected step, current choice. Lavender wash."),
        ("a-step-gas", "Gas", "Of Used gas car", None, "90.00", C["wash"],
         "Affected earlier requirement of the current choice. Lavender wash."),
        ("a-step-maint", "Maintenance", "Of Used gas car", None, "45.00", C["wash"],
         "Affected requirement of the current choice. Lavender wash."),
        ("a-step-dinner", "Weeknight dinner", "Cook at home", None, None, None,
         "Unchanged later step."),
    ]
    for name, title, selected, requires, amount, wash, note in before_rows:
        y = plan_row(s, XA, AL, AR, y, title, selected, requires, amount, name, g,
                     wash=wash, note=note)
    s.L(AL, y, AR, y, C["rule"], 1, group=g)
    s.T(AL, y + 24, "Lavender marks steps that will change.", 15, 400, C["ink3"], group=g)
    a_bottom = y + 44

    # ----- State B: After + actions -----
    g = "after"
    toolbar(s, XB, PY, g, "< Plan", "b-back-plan")
    y = proposal_header(s, XB, PY, BL, BR, g)
    y = section_head(s, BL, BR, y, "After  -  5 steps  -  3 changed", g)
    y += 16
    s.L(BL, y, BR, y, C["rule"], 1, group=g)

    after_rows = [
        ("b-step-clinic", "Get to the clinic", "Take an Uber", None, "36.80", None,
         "Unchanged earlier step."),
        ("b-step-car", "Family car", "Tesla", "Requires Charging, Maintenance", None, C["mintFill"],
         "Affected step, proposed choice. Mint wash."),
        ("b-step-charge", "Charging", "Of Tesla, new requirement", None, "40.00", C["mintFill"],
         "Affected later step, new requirement of Tesla. Mint wash."),
        ("b-step-maint", "Maintenance", "Of Tesla, reused copy", None, "45.00", C["mintFill"],
         "Affected requirement, reused as a separate copy. Mint wash."),
        ("b-step-dinner", "Weeknight dinner", "Cook at home", None, None, None,
         "Unchanged later step."),
    ]
    for name, title, selected, requires, amount, wash, note in after_rows:
        y = plan_row(s, XB, BL, BR, y, title, selected, requires, amount, name, g,
                     wash=wash, note=note)
    s.L(BL, y, BR, y, C["rule"], 1, group=g)
    y += 22
    s.T(BL, y, "Gas is no longer a step. It is not needed with Tesla.", 15, 400, C["ink3"], group=g)
    y += 20

    # Accept primary, then Keep current. Mint fill is a control wash, not a card.
    s.R(XB, y, PHONE_W, 44, C["mintFill"], group=g)
    s.hit("b-accept", XB, y, PHONE_W, 44,
          "Accept the proposal. Primary, full-width 44 pt. Switches the plan to Tesla.")
    _, asc, desc = measure("Accept", 17, 600)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL, tby, "Accept", 17, 600, C["ink"], group=g)
    y += 44
    s.hit("b-keep-current", XB, y, PHONE_W, 44,
          "Keep the current plan. Leaves Used gas car in use. Full-width 44 pt.")
    _, asc, desc = measure("Keep current", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(BL, tby, "Keep current", 17, 400, C["ink"], group=g)
    y += 52
    s.T(BL, y, "Accept makes Tesla the accepted choice.", 15, 400, C["ink3"], group=g)
    y += 20
    s.T(BL, y, "Keep current leaves the used gas car in use.", 15, 400, C["ink3"], group=g)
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
        pages={"before": [XA, PY, PHONE_W, HA], "after": [XB, PY, PHONE_W, HB]},
        a_bottom_local=a_local,
        b_bottom_local=b_local,
        sample={
            "category": "Family car",
            "from": "Used gas car",
            "to": "Tesla",
            "starts": "Wednesday, November 11, 2026",
            "month": "November 2026",
            "changed": 3,
            "gas_after": "no longer a step",
            "illustrative": True,
        },
    )
    s.write(
        OUT, STEM, W, H,
        "Budget phone Plan switch review (static layout study, illustrative data)",
        "Two portrait journal pages: the full plan before and after switching Family car from Used gas car to Tesla, with affected steps highlighted, Accept, and Keep current. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("before", "State A Before"),
         ("after", "State B After"), ("annotations", "Study annotations")],
        extra, "Budget phone Plan switch review",
    )
    print("plan-switch-review", W, H, "hits", len(s.hits))


if __name__ == "__main__":
    build()
