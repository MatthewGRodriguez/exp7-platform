#!/usr/bin/env python3
"""Budget phone pay entry: journal layout study generator.

One portrait journal page on a desk. Live-text SVG, not a JRender scene.
Illustrative data only. ASCII only.
"""
from __future__ import annotations

import json
from decimal import Decimal, ROUND_HALF_UP, getcontext
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import ImageFont

getcontext().prec = 28

OUT = Path("/workspace/budget-phone-pay-entry-20261111")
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

# ---- illustrative sample, exact arithmetic ----
# Take-home = gross - sum(resolved deductions).
# A percent deduction resolves as gross * (rate/100), rounded to the cent, half up.
# A fixed deduction uses its dollar amount as entered.
SAMPLE_PAYEE = "Riverside Clinic"
SAMPLE_DATE = "Wednesday, November 11, 2026"
SAMPLE_INTERVAL = 14
SAMPLE_GROSS = Decimal("2800.00")
# (name, mode, rate_or_amount)  mode is "percent" or "fixed"
SAMPLE_DEDUCTIONS = [
    ("Federal tax", "percent", Decimal("12")),
    ("Health insurance", "fixed", Decimal("85.00")),
    ("401k", "percent", Decimal("5")),
]


def money(x: Decimal) -> str:
    return f"{x:,.2f}"


def resolved_amount(mode, value, gross):
    if mode == "percent":
        return (gross * value / Decimal(100)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


RESOLVED = []
for name, mode, val in SAMPLE_DEDUCTIONS:
    amt = resolved_amount(mode, val, SAMPLE_GROSS)
    if mode == "percent":
        entered = f"{val.normalize()}%" if val == val.to_integral() else f"{val}%"
        # 12 and 5 are integers
        entered = f"{int(val)}%"
    else:
        entered = money(val)
    RESOLVED.append(dict(name=name, mode=mode, entered=entered, amount=amt, display=money(amt)))

TOTAL_DED = sum((r["amount"] for r in RESOLVED), Decimal("0.00"))
TAKEHOME = SAMPLE_GROSS - TOTAL_DED
GROSS_STR = money(SAMPLE_GROSS)
TAKEHOME_STR = money(TAKEHOME)

texts = []
els = {k: [] for k in ("page", "header", "editor", "annotations")}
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


# ---------------- presentation ----------------
SIDE = 66
PAGE_X = SIDE
PAGE_Y = 148
W = SIDE + PHONE_W + SIDE

R(0, 0, W, 1800, C["desk"], group="page")

T(SIDE, 44, "Phone pay entry", 22, 600, C["ink"], group="header")
T(SIDE, 68, "One portrait journal page. The form continues past the fold.", 15, 400, C["ink2"], group="header")
T(SIDE, 88, "Illustrative data - sample household, not real finances.", 13, 400, C["ink2"], group="header")
T(SIDE, 106, "Take-home is calculated from the fields above.", 13, 400, C["ink3"], group="header")
T(PAGE_X, 136, "Full-page pay editor", 15, 600, C["ink2"], group="header")

E0X, E0Y = PAGE_X, PAGE_Y
EL, ER = E0X + 20, E0X + PHONE_W - 20
EW = ER - EL


def group_head(y, title, group="editor"):
    T(EL, y, title, 17, 600, C["ink"], group=group)
    L(EL, y + 10, ER, y + 10, C["rule"], 1, group=group)
    return y + 28


def labeled_row(y, label, value, hit_name=None, row_h=64, value_weight=400, group="editor"):
    if hit_name:
        hit(hit_name, E0X, y, PHONE_W, row_h,
            "Full-width tappable field row, %s pt tall." % row_h)
    _w, asc, desc = measure(label, 15, 400)
    _vw, vasc, vdesc = measure(value, 17, value_weight)
    mid = y + row_h / 2
    T(EL, mid + (asc - desc) * 0.28, label, 15, 400, C["ink3"], group=group)
    T(ER, mid + (vasc - vdesc) * 0.28, value, 17, value_weight, C["ink"], anchor="end", group=group)
    gap = (ER - _vw) - (EL + _w)
    if gap < 12:
        raise SystemExit("label/value gap too small for %r / %r: %s" % (label, value, gap))
    L(EL, y + row_h, ER, y + row_h, C["rule"], 1, group=group)
    return y + row_h


def radio_row(y, label, selected, hit_name):
    hit(hit_name, E0X, y, PHONE_W, 44, "Full-width repeat option.")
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


def toggle_pair(x, y, selected_mode, hit_prefix):
    """Compact Percent / Fixed toggle. Each segment 52 x 44, journal wash, no teal cards."""
    tw, th = 52, 44
    labels = [("percent", "Percent"), ("fixed", "Fixed")]
    for i, (mode, lab) in enumerate(labels):
        tx = x + i * tw
        on = mode == selected_mode
        if on:
            R(tx, y, tw, th, C["wash"], rx=3, stroke=C["rule"], sw=1, group="editor")
        else:
            R(tx, y, tw, th, C["page"], rx=3, stroke=C["rule"], sw=1, group="editor")
        _w, asc, desc = measure(lab, 15, 600 if on else 400)
        tb = y + th / 2 + (asc - desc) * 0.28
        T(tx + tw / 2, tb, lab, 15, 600 if on else 400,
          C["ink"] if on else C["ink3"], anchor="middle", group="editor")
        hit("%s-%s" % (hit_prefix, mode), tx, y, tw, th,
            "Compact percent/fixed toggle segment, 52 x 44 pt.")
    return tw * 2


# Toolbar
TOOLBAR_Y = E0Y + 16
TOOLBAR_H = 44
hit("back-back", E0X, TOOLBAR_Y, 180, TOOLBAR_H,
    "Text back control: '< Back' leaves this form.")
hit("save-changes", E0X + PHONE_W - 180, TOOLBAR_Y, 180, TOOLBAR_H,
    "Save changes action, top right of the page.")
_w, asc, desc = measure("< Back", 17, 400)
tb = TOOLBAR_Y + TOOLBAR_H / 2 + (asc - desc) * 0.28
T(EL, tb, "< Back", 17, 400, C["ink"], group="editor")
T(ER, tb, "Save changes", 17, 600, C["ink"], anchor="end", group="editor")
L(EL, TOOLBAR_Y + TOOLBAR_H, ER, TOOLBAR_Y + TOOLBAR_H, C["rule"], 1, group="editor")

T(EL, E0Y + 88, "Add pay", 22, 600, C["ink"], group="editor")
T(EL, E0Y + 110, "A scheduled payday. Take-home is calculated.", 15, 400, C["ink3"], group="editor")
T(EL, E0Y + 128, "Illustrative data - sample household, not real finances", 13, 400, C["ink3"], group="editor")
T(EL, E0Y + 144, "Amounts in USD.", 13, 400, C["ink3"], group="editor")

ROW_H = 64
y = E0Y + 152
L(EL, y, ER, y, C["rule"], 1, group="editor")
y = labeled_row(y, "Payee", SAMPLE_PAYEE, "field-payee", ROW_H)
y = labeled_row(y, "Pay date", SAMPLE_DATE, "field-pay-date", ROW_H)

y = y + 8
y = group_head(y, "Repeat")
y = radio_row(y, "Does not repeat", False, "repeat-none")
y = radio_row(y, "Specific dates each month", False, "repeat-monthly-dates")
y = radio_row(y, "Every 14 days", True, "repeat-every-14")
# Interval row, 44 pt
hit("field-interval-days", EL + 58, y, 72, 44, "Every X days interval field, 44 pt tall.")
_w, asc, desc = measure("Every", 17, 400)
tb = y + 22 + (asc - desc) * 0.28
T(EL, tb, "Every", 17, 400, C["ink2"], group="editor")
# interval value in a ruled 72 x 44 field, right-aligned, no teal card
R(EL + 58, y, 72, 44, C["page"], rx=3, stroke=C["rule"], sw=1, group="editor")
_vw, vasc, vdesc = measure(str(SAMPLE_INTERVAL), 17, 600)
T(EL + 58 + 72 - 14, y + 22 + (vasc - vdesc) * 0.28, str(SAMPLE_INTERVAL), 17, 600, C["ink"],
  anchor="end", group="editor")
T(EL + 58 + 72 + 12, tb, "days", 17, 400, C["ink2"], group="editor")
y += 44

y = y + 6
y = labeled_row(y, "Gross pay", GROSS_STR, "field-gross", ROW_H, value_weight=600)
GROSS_BOTTOM_LOCAL = y - E0Y

y = y + 6
y = group_head(y, "Deductions")

DED_ROW_H = 64
TOGGLE_W = 52
TOGGLE_PAIR_W = 104
# Reserve one width for the longest entered value so every toggle shares an x.
max_entered_w = max(measure(d["entered"], 17, 600)[0] for d in RESOLVED)
toggle_x = ER - max_entered_w - 12 - TOGGLE_PAIR_W
for i, d in enumerate(RESOLVED, start=1):
    # Full-width row is the name/value editor hit; toggles have their own 52 x 44 hits.
    hit("field-deduction-%s" % i, E0X, y, PHONE_W, DED_ROW_H,
        "Full-width deduction row, 64 pt tall.")
    # Toggle is a shared column left of the right-aligned entered-value column.
    _vw, vasc, vdesc = measure(d["entered"], 17, 600)
    mid = y + DED_ROW_H / 2
    _nw, nasc, ndesc = measure(d["name"], 17, 400)
    T(EL, mid + (nasc - ndesc) * 0.28, d["name"], 17, 400, C["ink"], group="editor")
    T(ER, mid + (vasc - vdesc) * 0.28, d["entered"], 17, 600, C["ink"], anchor="end", group="editor")
    # name must not collide with the shared toggle column
    if EL + _nw > toggle_x - 8:
        raise SystemExit("deduction name overflows toggle: %s" % d["name"])
    ty = y + (DED_ROW_H - 44) / 2
    toggle_pair(toggle_x, ty, d["mode"], "toggle-deduction-%s" % i)
    L(EL, y + DED_ROW_H, ER, y + DED_ROW_H, C["rule"], 1, group="editor")
    y += DED_ROW_H

# + Add deduction
hit("add-deduction", E0X, y, PHONE_W, 44, "Full-width add-deduction row, 44 pt tall.")
_w, asc, desc = measure("+ Add deduction", 17, 400)
tb = y + 22 + (asc - desc) * 0.28
T(EL, tb, "+ Add deduction", 17, 400, C["ink"], group="editor")
L(EL, y + 44, ER, y + 44, C["rule"], 1, group="editor")
y += 44
ADD_BOTTOM_LOCAL = y - E0Y

# Fold after the add row, calculated results continue below.
FOLD_LOCAL = 844
FOLD_Y = E0Y + FOLD_LOCAL
assert ADD_BOTTOM_LOCAL <= FOLD_LOCAL - 12, ADD_BOTTOM_LOCAL
# Fold mark sits in the quiet gap below the 844 line, not inside the Add row.
T(EL, FOLD_Y + 16, "844 pt fold - content continues", 13, 400, C["ink3"], group="annotations")
dash, gap = 8, 6
x = EL
while x < ER:
    x2 = min(x + dash, ER)
    L(x, FOLD_Y, x2, FOLD_Y, C["accent"], 1, group="annotations")
    x = x2 + gap

y = E0Y + FOLD_LOCAL + 50
y = group_head(y, "Calculated")
T(EL, y + 4, "Resolved dollar amounts. This group is not editable.", 15, 400, C["ink3"], group="editor")
y += 22

CALC_ROW_H = 56
for d in RESOLVED:
    _w, asc, desc = measure(d["name"], 15, 400)
    _vw, vasc, vdesc = measure(d["display"], 17, 400)
    mid = y + CALC_ROW_H / 2
    T(EL, mid + (asc - desc) * 0.28, d["name"], 15, 400, C["ink3"], group="editor")
    T(ER, mid + (vasc - vdesc) * 0.28, d["display"], 17, 400, C["ink"], anchor="end", group="editor")
    L(EL, y + CALC_ROW_H, ER, y + CALC_ROW_H, C["rule"], 1, group="editor")
    y += CALC_ROW_H

# Take-home result line, not a field.
_w, asc, desc = measure("Take-home pay", 17, 600)
_vw, vasc, vdesc = measure(TAKEHOME_STR, 17, 600)
mid = y + CALC_ROW_H / 2
T(EL, mid + (asc - desc) * 0.28, "Take-home pay", 17, 600, C["ink"], group="editor")
T(ER, mid + (vasc - vdesc) * 0.28, TAKEHOME_STR, 17, 600, C["ink"], anchor="end", group="editor")
L(EL, y + CALC_ROW_H, ER, y + CALC_ROW_H, C["rule"], 1, group="editor")
y += CALC_ROW_H
T(EL, y + 20, "Take-home is gross pay minus these deductions.", 15, 400, C["ink3"], group="editor")
T(EL, y + 40, "Illustrative sample. Arithmetic is exact for these fields.", 13, 400, C["ink3"], group="editor")
EDITOR_CONTENT_BOTTOM_LOCAL = (y + 40) - E0Y
PAGE_H = EDITOR_CONTENT_BOTTOM_LOCAL + 32
assert PAGE_H > 844, PAGE_H
H = PAGE_Y + PAGE_H + 48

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
    ("editor", "Pay entry"),
    ("annotations", "Study annotations"),
]
parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"',
    ' width="%s" height="%s" viewBox="0 0 %s %s" font-family="%s, sans-serif">' % (W, H, W, H, FONT),
    "<title>Budget phone pay entry (static layout study, illustrative data)</title>",
    "<desc>One portrait journal page: a payday editor with named deductions as a percent or a fixed amount, and a read-only calculated take-home. Not interactive. All amounts illustrative.</desc>",
]
for lid, label in layers:
    parts.append(
        '<g id="%s" inkscape:groupmode="layer" inkscape:label="%s">%s</g>' % (
            lid, label, "".join(els[lid])
        )
    )
parts.append("</svg>")
(OUT / "budget-phone-pay-entry.svg").write_text("\n".join(parts) + "\n")

metrics = dict(
    canvas={"w": W, "h": H},
    phone={"w": PHONE_W, "h": PHONE_H, "page_h": PAGE_H, "fold_local": FOLD_LOCAL},
    pages={"editor": [E0X, E0Y, PHONE_W, PAGE_H]},
    cols={"editor": [EL, ER], "header": [SIDE, W - SIDE]},
    amount_x=ER,
    row_h=ROW_H,
    toolbar={"y": TOOLBAR_Y, "h": TOOLBAR_H},
    fold_y=FOLD_Y,
    gross_bottom_local=GROSS_BOTTOM_LOCAL,
    add_bottom_local=ADD_BOTTOM_LOCAL,
    editor_content_bottom_local=EDITOR_CONTENT_BOTTOM_LOCAL,
    hits=hits,
    sample={
        "payee": SAMPLE_PAYEE,
        "pay_date": SAMPLE_DATE,
        "repeat": "Every 14 days",
        "interval_days": SAMPLE_INTERVAL,
        "gross": GROSS_STR,
        "gross_raw": str(SAMPLE_GROSS),
        "deductions": [
            dict(name=d["name"], mode=d["mode"], entered=d["entered"],
                 amount=d["display"], amount_raw=str(d["amount"]))
            for d in RESOLVED
        ],
        "total_deductions": money(TOTAL_DED),
        "takehome": TAKEHOME_STR,
        "takehome_raw": str(TAKEHOME),
        "formula": "Take-home = gross - sum(resolved). Percent deductions resolve as gross * rate/100, rounded to the cent, half up. Fixed deductions use the entered dollar amount.",
        "illustrative": True,
    },
    texts=texts,
)
(OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))
(OUT / "designcraft-objects.json").write_text(json.dumps({
    "output_stem": "budget-phone-pay-entry",
    "canvas": {"w": W, "h": H, "title": "Budget phone pay entry"},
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

print("PAY SVG texts=%s dc=%s hits=%s" % (len(texts), len(dc_objects), len(hits)))
print("canvas", W, H, "page_h", PAGE_H)
print("add bottom", ADD_BOTTOM_LOCAL, "fold", FOLD_LOCAL, "content", EDITOR_CONTENT_BOTTOM_LOCAL)
print("gross", GROSS_STR, "takehome", TAKEHOME_STR, "ded", money(TOTAL_DED))
for d in RESOLVED:
    print(" ", d)
print("hits failing", [h for h in hits if not h["meets_44"]])
