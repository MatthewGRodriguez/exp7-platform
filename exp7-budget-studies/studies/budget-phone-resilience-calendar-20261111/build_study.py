#!/usr/bin/env python3
"""Budget phone resilience month calendar: journal layout study generator.

One portrait journal page on a desk. Live-text SVG, not a JRender scene.
Illustrative data only. ASCII only. November 2026: the 1st is a Sunday.
"""
from __future__ import annotations

import calendar
import datetime
import json
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import ImageFont

OUT = Path("/workspace/budget-phone-resilience-calendar-20261111")
PHONE_W, PHONE_H = 390, 844
FONT = "Source Sans Pro"
FDIR = Path("/usr/share/fonts/truetype/sand-box/custom/Source Sans Pro")
FFILE = {
    400: str(FDIR / "SourceSansPro-Regular.ttf"),
    600: str(FDIR / "SourceSansPro-Semibold.ttf"),
}

C = dict(
    desk="#F3F3F5",
    page="#FFFFFF",
    pageEdge="#D6D6DC",
    ink="#24232B",
    ink2="#4D4C57",
    ink3="#5C5B66",
    rule="#DCDCE3",
    ruleSoft="#ECECF1",
    divider="#E3E3EA",
    wash="#ECEAF3",
    accent="#7D74A8",
    mintFill="#DDF0E6",
    mintInk="#1E5640",
    yellowFill="#F3EFD8",
    redFill="#F3E6E8",
)

YEAR, MONTH = 2026, 11
TODAY = datetime.date(2026, 11, 11)
SELECTED = datetime.date(2026, 11, 20)
assert datetime.date(YEAR, MONTH, 1).weekday() == 6  # Sunday
assert TODAY.strftime("%A") == "Wednesday"
assert SELECTED.strftime("%A") == "Friday"

# Illustrative assignment. Not a real forecast.
YELLOW_DAYS = {13, 20, 25}
RED_DAYS = {28}

def level_for(day):
    if day in RED_DAYS:
        return "red"
    if day in YELLOW_DAYS:
        return "yellow"
    return "green"

LEVEL_FILL = {"green": C["mintFill"], "yellow": C["yellowFill"], "red": C["redFill"]}

texts = []
els = {k: [] for k in ("page", "header", "calendar", "annotations")}
dc_objects = []
hits = []


def font(weight, size):
    return ImageFont.truetype(FFILE[weight], size)


def measure(s, size, weight=400):
    f = font(weight, size)
    w = f.getlength(s)
    asc, desc = f.getmetrics()
    return w, asc, desc


def T(x, y, s, size=17, weight=400, fill=C["ink"], anchor="start", group=None):
    w, asc, desc = measure(s, size, weight)
    x0 = {"start": x, "middle": x - w / 2, "end": x - w}[anchor]
    texts.append(dict(
        text=s, x0=round(x0, 2), x1=round(x0 + w, 2),
        y0=round(y - asc * 0.78, 2), y1=round(y + desc * 0.6, 2),
        size=size, weight=weight, fill=fill, group=group, anchor=anchor,
        baseline=y, x=x,
    ))
    a = ' text-anchor="%s"' % anchor if anchor != "start" else ""
    wt = ' font-weight="%s"' % weight if weight != 400 else ""
    els[group].append(
        '<text x="%g" y="%g" font-size="%s"%s fill="%s"%s>%s</text>' % (
            x, y, size, wt, fill, a, escape(s)
        )
    )
    dc_objects.append({
        "kind": "text", "layer": group,
        "rect": [x0 - 2, y - asc * 0.85, x0 + w + 2, y + desc * 0.75],
        "text": s, "size": size, "weight": weight, "fill": fill,
        "align": {"start": "left", "middle": "center", "end": "right"}[anchor],
        "boxed": False,
    })


def L(x1, y1, x2, y2, c, w=1, group=None):
    els[group].append(
        '<line x1="%g" y1="%g" x2="%g" y2="%g" stroke="%s" stroke-width="%s"/>' % (
            x1, y1, x2, y2, c, w
        )
    )
    dc_objects.append({
        "kind": "line", "layer": group,
        "a": [x1, y1], "b": [x2, y2], "color": c, "weight": w,
    })


def R(x, y, w, h, fill, rx=0, stroke=None, sw=1, group=None):
    s = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
    r = ' rx="%s"' % rx if rx else ""
    els[group].append(
        '<rect x="%g" y="%g" width="%g" height="%g"%s fill="%s"%s/>' % (
            x, y, w, h, r, fill, s
        )
    )
    dc_objects.append({
        "kind": "rect", "layer": group,
        "rect": [x, y, x + w, y + h],
        "fill": fill, "stroke": stroke, "sw": sw, "rx": rx,
    })


def circle(cx, cy, r, fill, stroke=None, sw=1.25, group=None):
    s = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
    els[group].append(
        '<circle cx="%g" cy="%g" r="%g" fill="%s"%s/>' % (cx, cy, r, fill, s)
    )
    dc_objects.append({
        "kind": "ellipse", "layer": group,
        "rect": [cx - r, cy - r, cx + r, cy + r],
        "fill": fill, "stroke": stroke, "sw": sw if stroke else 0,
    })


def hit(name, x, y, w, h, note=""):
    hits.append({
        "name": name, "x": x, "y": y, "w": w, "h": h,
        "meets_44": h >= 44 and w >= 44, "note": note,
    })


def level_mark(cx, y, level, group="calendar"):
    """Non-color cue, graphic only (not type). Green: open circle; yellow: one bar; red: two bars."""
    if level == "green":
        circle(cx, y, 3.5, C["page"], stroke=C["ink2"], sw=1.25, group=group)
    elif level == "yellow":
        L(cx - 5, y, cx + 5, y, C["ink2"], 1.75, group=group)
    elif level == "red":
        L(cx - 5, y - 2.2, cx + 5, y - 2.2, C["ink2"], 1.75, group=group)
        L(cx - 5, y + 2.2, cx + 5, y + 2.2, C["ink2"], 1.75, group=group)


# ---------------- presentation ----------------
SIDE = 66
PAGE_X = SIDE
PAGE_Y = 148
W = SIDE + PHONE_W + SIDE

R(0, 0, W, 1800, C["desk"], group="page")

T(SIDE, 44, "Phone resilience calendar", 22, 600, C["ink"], group="header")
T(SIDE, 68, "One portrait journal page. November 2026, Sunday first.", 15, 400, C["ink2"], group="header")
T(SIDE, 88, "Illustrative data - sample household, not real finances.", 13, 400, C["ink2"], group="header")
T(SIDE, 106, "Colors are computed automatically. There is no what-if control.", 13, 400, C["ink3"], group="header")
T(PAGE_X, 136, "Full-page month view", 15, 600, C["ink2"], group="header")

E0X, E0Y = PAGE_X, PAGE_Y
EL, ER = E0X + 20, E0X + PHONE_W - 20

# Toolbar: back only (this is a view, not an editor).
TOOLBAR_Y = E0Y + 16
TOOLBAR_H = 44
hit("back-back", E0X, TOOLBAR_Y, 180, TOOLBAR_H,
    "Text back control: '< Back' leaves this view.")
_w, asc, desc = measure("< Back", 17, 400)
tb = TOOLBAR_Y + TOOLBAR_H / 2 + (asc - desc) * 0.28
T(EL, tb, "< Back", 17, 400, C["ink"], group="calendar")
L(EL, TOOLBAR_Y + TOOLBAR_H, ER, TOOLBAR_Y + TOOLBAR_H, C["rule"], 1, group="calendar")

# Month navigation row, 44 pt hits for Prev and Next.
NAV_Y = E0Y + 68
NAV_H = 44
hit("month-prev", E0X, NAV_Y, 72, NAV_H, "Previous month control, 72 x 44 pt.")
hit("month-next", E0X + PHONE_W - 72, NAV_Y, 72, NAV_H, "Next month control, 72 x 44 pt.")
_w, asc, desc = measure("Prev", 17, 400)
tb = NAV_Y + NAV_H / 2 + (asc - desc) * 0.28
T(EL, tb, "Prev", 17, 400, C["ink"], group="calendar")
T(ER, tb, "Next", 17, 400, C["ink"], anchor="end", group="calendar")
_mw, masc, mdesc = measure("November 2026", 22, 600)
T((E0X + E0X + PHONE_W) / 2, NAV_Y + NAV_H / 2 + (masc - mdesc) * 0.28,
  "November 2026", 22, 600, C["ink"], anchor="middle", group="calendar")
# Month title must not collide with Prev/Next
prev_w, _, _ = measure("Prev", 17, 400)
next_w, _, _ = measure("Next", 17, 400)
title_x0 = (E0X + PHONE_W / 2) - _mw / 2
if title_x0 < EL + prev_w + 8 or title_x0 + _mw > ER - next_w - 8:
    raise SystemExit("month title collides with Prev/Next")

# Weekday header
WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
CELL_W = PHONE_W / 7  # ~55.71
CELL_H = 56
HEAD_H = 24
HEAD_Y = NAV_Y + NAV_H + 8
for col, lab in enumerate(WEEKDAYS):
    cx = E0X + (col + 0.5) * CELL_W
    _w, asc, desc = measure(lab, 15, 400)
    T(cx, HEAD_Y + HEAD_H / 2 + (asc - desc) * 0.22, lab, 15, 400, C["ink3"],
      anchor="middle", group="calendar")

# November 2026, Sunday-first (calendar.SUNDAY = 6)
cal = calendar.Calendar(firstweekday=6)
weeks = cal.monthdatescalendar(YEAR, MONTH)
assert len(weeks) == 5
assert weeks[0][0] == datetime.date(2026, 11, 1)
assert weeks[-1][-1] == datetime.date(2026, 12, 5)

GRID_Y = HEAD_Y + HEAD_H
cell_hits = []
for r, week in enumerate(weeks):
    for c, day in enumerate(week):
        x = E0X + c * CELL_W
        y = GRID_Y + r * CELL_H
        in_month = day.month == MONTH
        is_today = day == TODAY
        is_sel = day == SELECTED
        if in_month:
            lvl = level_for(day.day)
            fill = LEVEL_FILL[lvl]
            R(x, y, CELL_W, CELL_H, fill, group="calendar")
            hit("day-%s" % day.day, x, y, CELL_W, CELL_H,
                "Month day cell, %0.2f x %s pt, level %s." % (CELL_W, CELL_H, lvl))
            cell_hits.append(dict(day=day.day, x=x, y=y, w=CELL_W, h=CELL_H, level=lvl,
                                  today=is_today, selected=is_sel))
        else:
            # Distinct empty style: no tint, no mark, quieter numeral.
            R(x, y, CELL_W, CELL_H, C["page"], group="calendar")
        # Thin cell rules (journal grid, not rounded fare chips)
        L(x, y, x + CELL_W, y, C["rule"], 1, group="calendar")
        L(x, y + CELL_H, x + CELL_W, y + CELL_H, C["rule"], 1, group="calendar")
        L(x, y, x, y + CELL_H, C["rule"], 1, group="calendar")
        L(x + CELL_W, y, x + CELL_W, y + CELL_H, C["rule"], 1, group="calendar")
        # Today and selection: accent stroke inset, not a chip or a wash card
        if in_month and (is_today or is_sel):
            sw = 1.75 if is_sel else 1.25
            R(x + 2, y + 2, CELL_W - 4, CELL_H - 4, fill if in_month else C["page"],
              stroke=C["accent"], sw=sw, group="calendar")
        # Date numeral
        label = str(day.day)
        size = 17 if in_month else 15
        weight = 600 if (in_month and (is_today or is_sel)) else 400
        fill_ink = C["ink"] if in_month else C["ink3"]
        _w, asc, desc = measure(label, size, weight)
        # Leave room for the non-color mark under the numeral
        num_mid_y = y + (CELL_H * 0.42)
        T(x + CELL_W / 2, num_mid_y + (asc - desc) * 0.28, label, size, weight, fill_ink,
          anchor="middle", group="calendar")
        if in_month:
            level_mark(x + CELL_W / 2, y + CELL_H - 11, lvl, group="calendar")

GRID_BOTTOM = GRID_Y + 5 * CELL_H

# Legend
y = GRID_BOTTOM + 18
T(EL, y, "Legend", 17, 600, C["ink"], group="calendar")
L(EL, y + 10, ER, y + 10, C["rule"], 1, group="calendar")
y += 22

LEGEND = [
    ("green", "Green",
     "Unpredicted costs are unlikely",
     "to affect the plan."),
    ("yellow", "Yellow",
     "Likely to affect the plan; it can",
     "readjust via alternatives."),
    ("red", "Red",
     "No slack. The plan would break;",
     "no or few alternatives."),
]
LEGEND_H = 68
for lvl, title, line1, line2 in LEGEND:
    # Swatch 20 x 20 plus the non-color mark, then text
    R(EL, y + 10, 20, 20, LEVEL_FILL[lvl], stroke=C["rule"], sw=1, group="calendar")
    level_mark(EL + 10, y + 20, lvl, group="calendar")
    T(EL + 32, y + 16, title, 17, 600, C["ink"], group="calendar")
    T(EL + 32, y + 38, line1, 15, 400, C["ink2"], group="calendar")
    T(EL + 32, y + 56, line2, 15, 400, C["ink2"], group="calendar")
    y += LEGEND_H

# Selected-day readout
y += 16
T(EL, y, "Selected day", 17, 600, C["ink"], group="calendar")
L(EL, y + 10, ER, y + 10, C["rule"], 1, group="calendar")
y += 28
T(EL, y, "Friday, November 20, 2026", 17, 600, C["ink"], group="calendar")
y += 22
T(EL, y, "Car insurance due.", 17, 400, C["ink"], group="calendar")
y += 20
T(EL, y, "One alternative available.", 15, 400, C["ink2"], group="calendar")
y += 22
T(EL, y, "Illustrative sample assignment. Colors are computed automatically.", 13, 400, C["ink3"], group="calendar")
y += 16
T(EL, y, "There is no manual what-if control on this page.", 13, 400, C["ink3"], group="calendar")
CONTENT_BOTTOM_LOCAL = y - E0Y
PAGE_H = max(844, CONTENT_BOTTOM_LOCAL + 24)
# Prefer a single 844 pt screen if content fits without shrinking type.
if CONTENT_BOTTOM_LOCAL + 24 <= 844:
    PAGE_H = 844
H = PAGE_Y + PAGE_H + 48
FOLD_LOCAL = 844
FOLD_Y = E0Y + FOLD_LOCAL
# Only mark a fold if the page actually scrolls.
HAS_FOLD = PAGE_H > 844
if HAS_FOLD:
    T(EL, FOLD_Y - 14, "844 pt fold - content continues", 13, 400, C["ink3"], group="annotations")
    dash, gap = 8, 6
    x = EL
    while x < ER:
        x2 = min(x + dash, ER)
        L(x, FOLD_Y, x2, FOLD_Y, C["accent"], 1, group="annotations")
        x = x2 + gap

for obj in dc_objects:
    if obj.get("kind") == "rect" and obj.get("fill") == C["desk"]:
        obj["rect"] = [0, 0, W, H]
        break
els["page"][0] = '<rect x="0" y="0" width="%g" height="%g" fill="%s"/>' % (W, H, C["desk"])
els["page"].append(
    '<rect x="%g" y="%g" width="%g" height="%g" rx="4" fill="%s" stroke="%s" stroke-width="1"/>' % (
        E0X, E0Y, PHONE_W, PAGE_H, C["page"], C["pageEdge"]
    )
)
dc_objects.insert(1, {
    "kind": "rect", "layer": "page",
    "rect": [E0X, E0Y, E0X + PHONE_W, E0Y + PAGE_H],
    "fill": C["page"], "stroke": C["pageEdge"], "sw": 1, "rx": 4,
})

layers = [
    ("page", "Page"),
    ("header", "Header"),
    ("calendar", "Month calendar"),
    ("annotations", "Study annotations"),
]
parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"',
    ' width="%s" height="%s" viewBox="0 0 %s %s" font-family="%s, sans-serif">' % (W, H, W, H, FONT),
    "<title>Budget phone resilience calendar (static layout study, illustrative data)</title>",
    "<desc>One portrait journal page: November 2026 month view with green, yellow, and red resilience tints, readable dates, a legend, and a selected-day readout. Not interactive. Illustrative assignment only.</desc>",
]
for lid, label in layers:
    parts.append(
        '<g id="%s" inkscape:groupmode="layer" inkscape:label="%s">%s</g>' % (
            lid, label, "".join(els[lid])
        )
    )
parts.append("</svg>")
(OUT / "budget-phone-resilience-calendar.svg").write_text("\n".join(parts) + "\n")

metrics = dict(
    canvas={"w": W, "h": H},
    phone={"w": PHONE_W, "h": PHONE_H, "page_h": PAGE_H, "fold_local": FOLD_LOCAL if HAS_FOLD else None},
    pages={"calendar": [E0X, E0Y, PHONE_W, PAGE_H]},
    cols={"calendar": [EL, ER], "header": [SIDE, W - SIDE]},
    cell={"w": CELL_W, "h": CELL_H, "grid_y": GRID_Y, "grid_bottom": GRID_BOTTOM},
    toolbar={"y": TOOLBAR_Y, "h": TOOLBAR_H},
    has_fold=HAS_FOLD,
    content_bottom_local=CONTENT_BOTTOM_LOCAL,
    hits=hits,
    cells=cell_hits,
    sample={
        "month": "November 2026",
        "first_is_sunday": True,
        "today": TODAY.isoformat(),
        "selected": SELECTED.isoformat(),
        "selected_weekday": "Friday",
        "yellow_days": sorted(YELLOW_DAYS),
        "red_days": sorted(RED_DAYS),
        "green_days": [d for d in range(1, 31) if d not in YELLOW_DAYS and d not in RED_DAYS],
        "selected_readout": [
            "Friday, November 20, 2026",
            "Car insurance due.",
            "One alternative available.",
        ],
        "tints": {
            "green": C["mintFill"],
            "yellow": C["yellowFill"],
            "red": C["redFill"],
        },
        "colorblind_marks": {
            "green": "open circle",
            "yellow": "one short bar",
            "red": "two short bars",
        },
        "illustrative": True,
        "computed_automatically": True,
        "no_manual_what_if": True,
    },
    texts=texts,
)
(OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))
(OUT / "designcraft-objects.json").write_text(json.dumps({
    "output_stem": "budget-phone-resilience-calendar",
    "canvas": {"w": W, "h": H, "title": "Budget phone resilience calendar"},
    "swatches": [
        {"name": "Desk", "color": C["desk"]},
        {"name": "Page", "color": C["page"]},
        {"name": "PageEdge", "color": C["pageEdge"]},
        {"name": "Ink", "color": C["ink"]},
        {"name": "Ink2", "color": C["ink2"]},
        {"name": "Ink3", "color": C["ink3"]},
        {"name": "Rule", "color": C["rule"]},
        {"name": "RuleSoft", "color": C["ruleSoft"]},
        {"name": "Divider", "color": C["divider"]},
        {"name": "Wash", "color": C["wash"]},
        {"name": "Accent", "color": C["accent"]},
        {"name": "MintFill", "color": C["mintFill"]},
        {"name": "MintInk", "color": C["mintInk"]},
        {"name": "YellowFill", "color": C["yellowFill"]},
        {"name": "RedFill", "color": C["redFill"]},
    ],
    "layers": [label for _, label in layers],
    "layer_ids": [lid for lid, _ in layers],
    "objects": dc_objects,
    "native_font": {
        "family": "Source Sans 3",
        "regular": "Regular",
        "semibold": "Semibold",
        "note": "DesignCraft on the Mac has Source Sans 3, not Source Sans Pro. The live-text SVG uses Source Sans Pro to match the approved Home study.",
    },
}, indent=2))

print("CAL SVG texts=%s dc=%s hits=%s" % (len(texts), len(dc_objects), len(hits)))
print("canvas", W, H, "page_h", PAGE_H, "content", CONTENT_BOTTOM_LOCAL, "fold", HAS_FOLD)
print("cell", CELL_W, CELL_H, "weeks", len(weeks))
print("hits failing", [h for h in hits if not h["meets_44"]])
print("day hits", len(cell_hits))
