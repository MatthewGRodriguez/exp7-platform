#!/usr/bin/env python3
"""Budget phone schedule + full-page editor: journal layout study generator.

Writes a live-text SVG (annotation/layout study, not a JRender scene),
metrics for QA, and DesignCraft object coordinates from the same layout.
Two portrait phone pages sit side by side as state 1 and state 2.
Illustrative data only. ASCII only.
"""
from __future__ import annotations

import json
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import ImageFont

OUT = Path("/workspace/budget-phone-schedule-editor-20261111")
# Presentation sheet: two 390-wide journal pages on a desk, not a wide app layout.
W, H = 960, 1240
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
)

texts = []
els = {k: [] for k in ("page", "header", "schedule", "editor", "annotations")}
dc_objects = []
hits = []  # documented tappable areas, in presentation coordinates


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
    el = '<text x="%g" y="%g" font-size="%s"%s fill="%s"%s>%s</text>' % (
        x, y, size, wt, fill, a, escape(s)
    )
    els[group].append(el)
    dc_objects.append({
        "kind": "text",
        "layer": group,
        "rect": [x0 - 2, y - asc * 0.85, x0 + w + 2, y + desc * 0.75],
        "text": s,
        "size": size,
        "weight": weight,
        "fill": fill,
        "align": {"start": "left", "middle": "center", "end": "right"}[anchor],
        "boxed": False,
    })
    return el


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


def field(x, y, w, h, value, group, align="left", size=17, weight=400, fill=C["ink"]):
    R(x, y, w, h, C["page"], rx=3, stroke=C["rule"], sw=1, group=group)
    if align == "right":
        tx = x + w - 14
        anchor = "end"
    else:
        tx = x + 14
        anchor = "start"
    _w, asc, desc = measure(value, size, weight)
    mid = y + h / 2
    baseline = mid + (asc - desc) * 0.28
    T(tx, baseline, value, size, weight, fill, anchor=anchor, group=group)


def hit(name, x, y, w, h, note=""):
    hits.append({
        "name": name, "x": x, "y": y, "w": w, "h": h,
        "meets_44": h >= 44 and w >= 44,
        "note": note,
    })


# ---------------- presentation sheet ----------------
SIDE = 66
GAP = 48
PAGE1_X = SIDE
PAGE2_X = SIDE + PHONE_W + GAP
PAGE_Y = 148

R(0, 0, W, H, C["desk"], group="page")

# Two separate portrait journal pages (thin edge, slight corner). Not device bezels.
R(PAGE1_X, PAGE_Y, PHONE_W, PHONE_H, C["page"], rx=4, stroke=C["pageEdge"], sw=1, group="page")

T(SIDE, 44, "Phone schedule and full-page editor", 22, 600, C["ink"], group="header")
T(SIDE, 68, "Two states of one item, not a wide layout.", 15, 400, C["ink2"], group="header")
T(SIDE, 88, "Illustrative data - sample household, not real finances.", 13, 400, C["ink2"], group="header")
T(SIDE, 106, "Wider screens use the existing side-by-side study.", 13, 400, C["ink3"], group="header")

T(PAGE1_X, 136, "State 1. Today's schedule", 15, 600, C["ink2"], group="header")
T(PAGE2_X, 136, "State 2. Full-page editor", 15, 600, C["ink2"], group="header")

# ---------------- state 1: today's schedule ----------------
S0X, S0Y = PAGE1_X, PAGE_Y
SL, SR = S0X + 20, S0X + PHONE_W - 20  # 350-wide content
ROW_H = 56
TIME_X = S0X + 76
ITEM_X = S0X + 88
AMT_X = SR  # right-aligned amount column

T(SL, S0Y + 44, "Today's schedule", 22, 600, C["ink"], group="schedule")
T(SL, S0Y + 66, "Wednesday, November 11, 2026", 15, 400, C["ink2"], group="schedule")
T(SL, S0Y + 86, "Illustrative data - sample household, not real finances", 13, 400, C["ink3"], group="schedule")
L(SL, S0Y + 100, SR, S0Y + 100, C["rule"], 1, group="schedule")

hours = [
    (7, "7 AM", "Check overnight transactions", None, None, False),
    (8, "8 AM", "Take an Uber", "Every 14 days", "18.40", True),
    (9, "9 AM", None, None, None, False),
    (10, "10 AM", None, None, None, False),
    (11, "11 AM", None, None, None, False),
    (12, "12 PM", "Pack lunch", None, None, False),
    (13, "1 PM", None, None, None, False),
]

ROW0 = S0Y + 100
for i, (hr, label, title, repeat, amount, selected) in enumerate(hours):
    y0 = ROW0 + i * ROW_H
    # Full-width row hit (page width, 56 pt).
    hit("schedule-row-%s" % label.replace(" ", "").lower(),
        S0X, y0, PHONE_W, ROW_H,
        "Full-width hour row. Selected row is Take an Uber." if selected else "Full-width hour row.")
    if selected:
        R(S0X + 8, y0, PHONE_W - 16, ROW_H, C["wash"], rx=3, group="schedule")
        R(S0X + 8, y0 + 8, 3, ROW_H - 16, C["accent"], rx=1.5, group="schedule")
    # Rules after the wash so ledger lines stay visible. Use the stronger
    # rule on the selected row; ruleSoft disappears on the lavender wash.
    if i > 0:
        prev_selected = hours[i - 1][5]
        color = C["rule"] if (selected or prev_selected) else C["ruleSoft"]
        L(SL, y0, SR, y0, color, 1, group="schedule")
    tb = y0 + ROW_H / 2 + 6  # optical mid for 15-17 pt
    # Recenter using metrics of the time label
    _w, asc, desc = measure(label, 15, 600 if selected else 400)
    tb = y0 + ROW_H / 2 + (asc - desc) * 0.28
    T(TIME_X, tb, label, 15, 600 if selected else 400,
      C["ink"] if selected else C["ink3"], anchor="end", group="schedule")
    if title:
        T(ITEM_X, tb, title, 17, 600 if selected else 400, C["ink"], group="schedule")
        if amount:
            T(AMT_X, tb, amount, 17, 600 if selected else 400, C["ink"],
              anchor="end", group="schedule")
        if repeat:
            aw, _, _ = measure(amount, 17, 600 if selected else 400)
            T(AMT_X - aw - 12, tb, repeat, 15, 400, C["ink2"],
              anchor="end", group="schedule")

L(SL, ROW0 + len(hours) * ROW_H, SR, ROW0 + len(hours) * ROW_H,
  C["rule"], 1, group="schedule")

T(SL, ROW0 + len(hours) * ROW_H + 28,
  "A short day context, not the full Home view.",
  13, 400, C["ink3"], group="schedule")
T(SL, ROW0 + len(hours) * ROW_H + 48,
  "Amounts in USD. Sample values are illustrative.",
  13, 400, C["ink3"], group="schedule")

# ---------------- state 2: full-page editor (tall scroll) ----------------
# Build editor in page-local y, then offset. Height is computed, page drawn first
# after the stack is known — so we accumulate editor y, then draw the page rect.

# We'll draw the editor page rect now with a planned height, then assert at the end.
# Planned stack (page-local):
# 16-60 toolbar, title block to 144, groups, fold at 844, scope from 860, end ~1028

EDITOR_H = 1040
R(PAGE2_X, PAGE_Y, PHONE_W, EDITOR_H, C["page"], rx=4, stroke=C["pageEdge"], sw=1, group="page")

E0X, E0Y = PAGE2_X, PAGE_Y
EL, ER = E0X + 20, E0X + PHONE_W - 20
EW = ER - EL  # 350

# Toolbar: 44 pt tall, top close/confirm placement as text, not icons or colored checks.
TOOLBAR_Y = E0Y + 16
TOOLBAR_H = 44
hit("back-today", E0X, TOOLBAR_Y, 180, TOOLBAR_H,
    "Text back control: '< Today' returns to the schedule.")
hit("save-changes", E0X + PHONE_W - 180, TOOLBAR_Y, 180, TOOLBAR_H,
    "Save changes action, top right of the editor page.")
_w, asc, desc = measure("< Today", 17, 400)
tb = TOOLBAR_Y + TOOLBAR_H / 2 + (asc - desc) * 0.28
T(EL, tb, "< Today", 17, 400, C["ink"], group="editor")
T(ER, tb, "Save changes", 17, 600, C["ink"], anchor="end", group="editor")
L(EL, TOOLBAR_Y + TOOLBAR_H, ER, TOOLBAR_Y + TOOLBAR_H, C["rule"], 1, group="editor")

# Title + caption
T(EL, E0Y + 92, "Edit scheduled item", 22, 600, C["ink"], group="editor")
T(EL, E0Y + 116, "This saves the scheduled entry.", 15, 400, C["ink3"], group="editor")
T(EL, E0Y + 136, "It is not an actual-outcome record.", 15, 400, C["ink3"], group="editor")


def group_head(y, title):
    T(EL, y, title, 17, 600, C["ink"], group="editor")
    L(EL, y + 10, ER, y + 10, C["rule"], 1, group="editor")
    return y + 28


def labeled_field(y, label, value, width, align="left", weight=400, hit_name=None):
    T(EL, y, label, 15, 400, C["ink3"], group="editor")
    fy = y + 10
    field(EL, fy, width, 44, value, "editor", align=align, weight=weight)
    if hit_name:
        hit(hit_name, EL, fy, width, 44, "Editor field, 44 pt tall.")
    return fy + 44


def radio_row(y, label, selected, hit_name):
    # Full-width 44 pt row; radio + label optically centered. No gray card fill.
    hit(hit_name, E0X, y, PHONE_W, 44, "Full-width repeat or scope option.")
    _w, asc, desc = measure(label, 17, 600 if selected else 400)
    tb = y + 22 + (asc - desc) * 0.28
    cy = y + 22
    r = 8
    if selected:
        circle(EL + r, cy, r, C["accent"], group="editor")
    else:
        circle(EL + r, cy, r, C["page"], stroke=C["ink3"], sw=1.25, group="editor")
    T(EL + 2 * r + 12, tb, label, 17, 600 if selected else 400,
      C["ink"] if selected else C["ink2"], group="editor")
    return y + 44


y = E0Y + 184
y = group_head(y, "Item")
y = labeled_field(y, "Name", "Take an Uber", EW, hit_name="field-item-name")
y += 24

y = group_head(y, "Timing")
y = labeled_field(y, "Date", "Wednesday, November 11, 2026", EW, hit_name="field-date")
y += 20
y = labeled_field(y, "Time", "8:00 AM", 180, hit_name="field-time")
y += 24

y = group_head(y, "Repeat")
y = radio_row(y, "Does not repeat", False, "repeat-none")
y = radio_row(y, "Specific dates each month", False, "repeat-monthly-dates")
y = radio_row(y, "Every 14 days", True, "repeat-every-14")
# Interval row, 44 pt
hit("field-interval-days", EL + 58, y, 72, 44, "Every X days interval field, 44 pt tall.")
_w, asc, desc = measure("Every", 17, 400)
tb = y + 22 + (asc - desc) * 0.28
T(EL, tb, "Every", 17, 400, C["ink2"], group="editor")
field(EL + 58, y, 72, 44, "14", "editor", align="right", weight=600)
T(EL + 58 + 72 + 12, tb, "days", 17, 400, C["ink2"], group="editor")
y += 44
y += 24

y = group_head(y, "Amount")
# Label, then 44 pt field; illustrative note to the right of a 160-wide field.
T(EL, y, "Amount (USD)", 15, 400, C["ink3"], group="editor")
y += 8
field(EL, y, 160, 44, "18.40", "editor", align="right", weight=600)
hit("field-amount", EL, y, 160, 44, "Amount field, 44 pt tall, right-aligned value.")
_w, asc, desc = measure("Illustrative sample", 15, 400)
tb = y + 22 + (asc - desc) * 0.28
T(EL + 160 + 16, tb, "Illustrative sample", 15, 400, C["ink3"], group="editor")
AMOUNT_ROW_BOTTOM = y + 44
y = AMOUNT_ROW_BOTTOM + 20

# Quiet journal space, then the 844 pt fold, then Scope below the fold.
FOLD_LOCAL = 844
FOLD_Y = E0Y + FOLD_LOCAL
# Label sits in the quiet space above the fold.
T(EL, FOLD_Y - 14, "844 pt fold - content continues", 13, 400, C["ink3"], group="annotations")
# Dashed fold line as short segments so SVG and DesignCraft match (no dash style).
dash, gap = 8, 6
x = EL
while x < ER:
    x2 = min(x + dash, ER)
    L(x, FOLD_Y, x2, FOLD_Y, C["accent"], 1, group="annotations")
    x = x2 + gap

y = E0Y + FOLD_LOCAL + 20  # 864
y = group_head(y, "Scope of this edit")
y = radio_row(y, "This time only", False, "scope-this-time")
y = radio_row(y, "This and future", True, "scope-this-and-future")
T(EL, y + 18, "Past occurrences stay as they are.", 15, 400, C["ink3"], group="editor")
y += 40
EDITOR_CONTENT_BOTTOM_LOCAL = y - E0Y
# bottom pad already included in EDITOR_H
assert EDITOR_H == 1040, EDITOR_H
assert EDITOR_CONTENT_BOTTOM_LOCAL <= EDITOR_H - 16, EDITOR_CONTENT_BOTTOM_LOCAL

# ---------------- svg ----------------
layers = [
    ("page", "Page"),
    ("header", "Header"),
    ("schedule", "Day schedule"),
    ("editor", "Full-page editor"),
    ("annotations", "Study annotations"),
]
parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"',
    ' width="%s" height="%s" viewBox="0 0 %s %s" font-family="%s, sans-serif">' % (W, H, W, H, FONT),
    "<title>Budget phone schedule and full-page editor (static layout study, illustrative data)</title>",
    "<desc>Two portrait journal pages: today's schedule with a selected entry, and a full-page single-column editor for that item. Not interactive. All amounts illustrative. Not a wide app layout.</desc>",
]
for lid, label in layers:
    parts.append(
        '<g id="%s" inkscape:groupmode="layer" inkscape:label="%s">%s</g>' % (
            lid, label, "".join(els[lid])
        )
    )
parts.append("</svg>")
svg = "\n".join(parts) + "\n"
(OUT / "budget-phone-schedule-editor.svg").write_text(svg)

metrics = dict(
    canvas={"w": W, "h": H},
    phone={"w": PHONE_W, "h": PHONE_H, "editor_page_h": EDITOR_H, "fold_local": FOLD_LOCAL},
    pages={
        "schedule": [PAGE1_X, PAGE_Y, PHONE_W, PHONE_H],
        "editor": [PAGE2_X, PAGE_Y, PHONE_W, EDITOR_H],
    },
    cols={"schedule": [SL, SR], "editor": [EL, ER], "header": [SIDE, W - SIDE]},
    amount_x=AMT_X,
    row_h=ROW_H,
    toolbar={"y": TOOLBAR_Y, "h": TOOLBAR_H},
    fold_y=FOLD_Y,
    editor_content_bottom_local=EDITOR_CONTENT_BOTTOM_LOCAL,
    hits=hits,
    sample={
        "date": "Wednesday, November 11, 2026",
        "time": "8:00 AM",
        "item": "Take an Uber",
        "amount": "18.40",
        "repeat": "Every 14 days",
        "interval_days": 14,
        "scope": "This and future",
        "illustrative": True,
    },
    texts=texts,
)
(OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))

(OUT / "designcraft-objects.json").write_text(json.dumps({
    "canvas": {"w": W, "h": H, "title": "Budget phone schedule and full-page editor"},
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

print("SVG written, texts=%s, dc_objects=%s, hits=%s" % (len(texts), len(dc_objects), len(hits)))
print("editor content bottom local", EDITOR_CONTENT_BOTTOM_LOCAL, "fold", FOLD_LOCAL, "page h", EDITOR_H)
print("amount field / fold gap", FOLD_Y - (E0Y + AMOUNT_ROW_BOTTOM - E0Y), "AMOUNT_ROW_BOTTOM local", AMOUNT_ROW_BOTTOM - E0Y)
for g, items in els.items():
    print("  layer %s: %s elements" % (g, len(items)))
short = [h for h in hits if not h["meets_44"]]
print("hits failing 44:", short)
