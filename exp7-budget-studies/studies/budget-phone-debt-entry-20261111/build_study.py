#!/usr/bin/env python3
"""Budget phone debt entry: journal layout study generator.

Writes a live-text SVG (annotation/layout study, not a JRender scene),
metrics for QA, and DesignCraft object coordinates from the same layout.
One portrait journal page on a desk. Illustrative data only. ASCII only.
"""
from __future__ import annotations

import json
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP, getcontext
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import ImageFont

getcontext().prec = 28

OUT = Path("/workspace/budget-phone-debt-entry-20261111")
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

# ---- illustrative sample, arithmetically consistent ----
# Periodic rate r = APR * days / 365.
# Payment P = PV * r * (1+r)^n / ((1+r)^n - 1), standard amortization.
# Displayed payment is rounded to the cent (half up). This is a study
# assumption, not a claim of creditor-accurate math.
SAMPLE_CREDITOR = "City Credit Union"
SAMPLE_PURPOSE = "Used car"
SAMPLE_PV = Decimal("8400.00")
SAMPLE_APR = Decimal("0.0699")  # 6.99%
SAMPLE_N = 36
SAMPLE_DAYS = 30
SAMPLE_ASOF = date(2026, 11, 11)
assert SAMPLE_ASOF.strftime("%A") == "Wednesday"

R_PERIOD = (SAMPLE_APR * SAMPLE_DAYS) / Decimal(365)
_one = Decimal(1)
_factor = (one := _one + R_PERIOD) ** SAMPLE_N
P_EXACT = SAMPLE_PV * R_PERIOD * _factor / (_factor - _one)
P_CENTS = P_EXACT.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
FIRST_PAY = SAMPLE_ASOF + timedelta(days=SAMPLE_DAYS)
FOLLOWING = [FIRST_PAY + timedelta(days=SAMPLE_DAYS * k) for k in (1, 2, 3)]


def fmt_date(d: date) -> str:
    return d.strftime("%A, %B %-d, %Y") if False else d.strftime("%A, %B ") + str(d.day) + ", " + str(d.year)


def fmt_money(x: Decimal) -> str:
    return f"{x:,.2f}"


ASOF_STR = fmt_date(SAMPLE_ASOF)
FIRST_STR = fmt_date(FIRST_PAY)
FOLLOW_STRS = [fmt_date(d) for d in FOLLOWING]
PV_STR = fmt_money(SAMPLE_PV)
PAY_STR = fmt_money(P_CENTS)
APR_STR = "6.99"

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


def hit(name, x, y, w, h, note=""):
    hits.append({
        "name": name, "x": x, "y": y, "w": w, "h": h,
        "meets_44": h >= 44 and w >= 44,
        "note": note,
    })


def group_head(y, title, group="editor"):
    T(EL, y, title, 17, 600, C["ink"], group=group)
    L(EL, y + 10, ER, y + 10, C["rule"], 1, group=group)
    return y + 28


# ---------------- presentation sheet ----------------
SIDE = 66
PAGE_X = SIDE
PAGE_Y = 148
W = SIDE + PHONE_W + SIDE  # 522

R(0, 0, W, 1600, C["desk"], group="page")  # temporary tall desk; cropped to H later

T(SIDE, 44, "Phone debt entry", 22, 600, C["ink"], group="header")
T(SIDE, 68, "One portrait journal page. The form continues past the fold.", 15, 400, C["ink2"], group="header")
T(SIDE, 88, "Illustrative data - sample household, not real finances.", 13, 400, C["ink2"], group="header")
T(SIDE, 106, "Calculated payment is a study result, not a creditor quote.", 13, 400, C["ink3"], group="header")
T(PAGE_X, 136, "Full-page debt entry", 15, 600, C["ink2"], group="header")

# ---------------- journal page (height set after content) ----------------
E0X, E0Y = PAGE_X, PAGE_Y
EL, ER = E0X + 20, E0X + PHONE_W - 20
EW = ER - EL  # 350


def labeled_row(y, label, value, hit_name=None, row_h=64, value_weight=400, group="editor"):
    """CFPB-inspired labeled row: label left, value right, thin bottom rule, no box."""
    if hit_name:
        hit(hit_name, E0X, y, PHONE_W, row_h,
            "Full-width tappable field row, %s pt tall." % row_h)
    _w, asc, desc = measure(label, 15, 400)
    _vw, vasc, vdesc = measure(value, 17, value_weight)
    mid = y + row_h / 2
    lb = mid + (asc - desc) * 0.28
    vb = mid + (vasc - vdesc) * 0.28
    T(EL, lb, label, 15, 400, C["ink3"], group=group)
    T(ER, vb, value, 17, value_weight, C["ink"], anchor="end", group=group)
    # gap check for this pair
    gap = (ER - _vw) - (EL + _w)
    if gap < 12:
        raise SystemExit("label/value gap too small for %r / %r: %s" % (label, value, gap))
    L(EL, y + row_h, ER, y + row_h, C["rule"], 1, group=group)
    return y + row_h


def quiet_date_row(y, value, row_h=36):
    """Following payment dates: not tappable, quieter type, soft rule."""
    _w, asc, desc = measure(value, 15, 400)
    mid = y + row_h / 2
    tb = mid + (asc - desc) * 0.28
    T(EL, tb, value, 15, 400, C["ink2"], group="editor")
    L(EL, y + row_h, ER, y + row_h, C["ruleSoft"], 1, group="editor")
    return y + row_h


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

# Title + captions
T(EL, E0Y + 96, "Add a debt", 22, 600, C["ink"], group="editor")
T(EL, E0Y + 120, "Amount still owed on the as-of date.", 15, 400, C["ink3"], group="editor")
T(EL, E0Y + 140, "Illustrative data - sample household, not real finances", 13, 400, C["ink3"], group="editor")
T(EL, E0Y + 158, "Amounts in USD.", 13, 400, C["ink3"], group="editor")

ROW_H = 64
y = E0Y + 184
L(EL, y, ER, y, C["rule"], 1, group="editor")
y = labeled_row(y, "Creditor", SAMPLE_CREDITOR, "field-creditor", ROW_H)
y = labeled_row(y, "Purpose", SAMPLE_PURPOSE, "field-purpose", ROW_H)
y = labeled_row(y, "Balance owed", PV_STR, "field-balance", ROW_H, value_weight=600)
y = labeled_row(y, "As-of date", ASOF_STR, "field-asof", ROW_H)
y = labeled_row(y, "APR (%)", APR_STR, "field-apr", ROW_H)
y = labeled_row(y, "Payments remaining", str(SAMPLE_N), "field-remaining", ROW_H)
y = labeled_row(y, "Days between payments", str(SAMPLE_DAYS), "field-interval", ROW_H)
FIELDS_BOTTOM_LOCAL = y - E0Y  # should be 184 + 7*64 = 632

# Calculated result group: payment on this screen, dates below the fold.
# No input boxes. Clearly labeled Calculated.
y = y + 28
y = group_head(y, "Calculated")
# Payment amount as a result line, not an input.
# Use a 56 pt row so the result has presence without becoming a hero metric.
PAY_ROW_H = 56
_w, asc, desc = measure("Payment amount", 15, 400)
_vw, vasc, vdesc = measure(PAY_STR, 17, 600)
mid = y + PAY_ROW_H / 2
T(EL, mid + (asc - desc) * 0.28, "Payment amount", 15, 400, C["ink3"], group="editor")
T(ER, mid + (vasc - vdesc) * 0.28, PAY_STR, 17, 600, C["ink"], anchor="end", group="editor")
L(EL, y + PAY_ROW_H, ER, y + PAY_ROW_H, C["rule"], 1, group="editor")
PAY_ROW_BOTTOM_LOCAL = (y + PAY_ROW_H) - E0Y
y = y + PAY_ROW_H
T(EL, y + 20, "This amount is calculated. It is not an editable field.", 15, 400, C["ink3"], group="editor")
T(EL, y + 40, "Calculation method to be confirmed", 13, 400, C["ink3"], group="editor")
ABOVE_FOLD_BOTTOM_LOCAL = (y + 40) - E0Y

# Fold at 844 pt. Dates continue below.
FOLD_LOCAL = 844
FOLD_Y = E0Y + FOLD_LOCAL
assert ABOVE_FOLD_BOTTOM_LOCAL <= FOLD_LOCAL - 20, ABOVE_FOLD_BOTTOM_LOCAL
T(EL, FOLD_Y - 14, "844 pt fold - content continues", 13, 400, C["ink3"], group="annotations")
dash, gap = 8, 6
x = EL
while x < ER:
    x2 = min(x + dash, ER)
    L(x, FOLD_Y, x2, FOLD_Y, C["accent"], 1, group="annotations")
    x = x2 + gap

y = E0Y + FOLD_LOCAL + 20
y = labeled_row(y, "First payment date", FIRST_STR, hit_name=None, row_h=56, value_weight=400)
# First payment date is calculated / read-only: no hit target, no box.
T(EL, y + 22, "Then every %s days." % SAMPLE_DAYS, 15, 400, C["ink2"], group="editor")
y = y + 40
for ds in FOLLOW_STRS:
    y = quiet_date_row(y, ds, 36)
EDITOR_CONTENT_BOTTOM_LOCAL = y - E0Y
PAGE_H = EDITOR_CONTENT_BOTTOM_LOCAL + 32
assert PAGE_H > 844, PAGE_H
assert FIELDS_BOTTOM_LOCAL < 844
H = PAGE_Y + PAGE_H + 48

# Fix the desk rect height now that H is known (first rect is the desk).
# Patch the already-appended desk object and SVG element.
for obj in dc_objects:
    if obj.get("kind") == "rect" and obj.get("fill") == C["desk"]:
        obj["rect"] = [0, 0, W, H]
        break
# first page-layer element is the desk rect
els["page"][0] = (
    '<rect x="0" y="0" width="%g" height="%g" fill="%s"/>' % (W, H, C["desk"])
)

# Journal page (thin edge, slight corner). Not a device bezel. Drawn first
# in the page layer, under the desk title... actually the page fill must sit
# under editor content visually, so it should be in the page layer after desk.
# Insert after the desk rect.
page_rect = (
    '<rect x="%g" y="%g" width="%g" height="%g" rx="4" fill="%s" stroke="%s" stroke-width="1"/>' % (
        E0X, E0Y, PHONE_W, PAGE_H, C["page"], C["pageEdge"]
    )
)
els["page"].append(page_rect)
dc_objects.insert(1, {
    "kind": "rect", "layer": "page",
    "rect": [E0X, E0Y, E0X + PHONE_W, E0Y + PAGE_H],
    "fill": C["page"], "stroke": C["pageEdge"], "sw": 1, "rx": 4,
})

# ---------------- svg ----------------
layers = [
    ("page", "Page"),
    ("header", "Header"),
    ("editor", "Debt entry"),
    ("annotations", "Study annotations"),
]
parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"',
    ' width="%s" height="%s" viewBox="0 0 %s %s" font-family="%s, sans-serif">' % (W, H, W, H, FONT),
    "<title>Budget phone debt entry (static layout study, illustrative data)</title>",
    "<desc>One portrait journal page: a debt entry form with labeled rows and a read-only calculated payment. Not interactive. All amounts illustrative. Not a wide app layout.</desc>",
]
for lid, label in layers:
    parts.append(
        '<g id="%s" inkscape:groupmode="layer" inkscape:label="%s">%s</g>' % (
            lid, label, "".join(els[lid])
        )
    )
parts.append("</svg>")
svg = "\n".join(parts) + "\n"
(OUT / "budget-phone-debt-entry.svg").write_text(svg)

metrics = dict(
    canvas={"w": W, "h": H},
    phone={"w": PHONE_W, "h": PHONE_H, "page_h": PAGE_H, "fold_local": FOLD_LOCAL},
    pages={"editor": [E0X, E0Y, PHONE_W, PAGE_H]},
    cols={"editor": [EL, ER], "header": [SIDE, W - SIDE]},
    amount_x=ER,
    row_h=ROW_H,
    pay_row_h=PAY_ROW_H,
    toolbar={"y": TOOLBAR_Y, "h": TOOLBAR_H},
    fold_y=FOLD_Y,
    fields_bottom_local=FIELDS_BOTTOM_LOCAL,
    pay_row_bottom_local=PAY_ROW_BOTTOM_LOCAL,
    above_fold_bottom_local=ABOVE_FOLD_BOTTOM_LOCAL,
    editor_content_bottom_local=EDITOR_CONTENT_BOTTOM_LOCAL,
    hits=hits,
    sample={
        "creditor": SAMPLE_CREDITOR,
        "purpose": SAMPLE_PURPOSE,
        "balance": PV_STR,
        "balance_raw": str(SAMPLE_PV),
        "asof": ASOF_STR,
        "asof_iso": SAMPLE_ASOF.isoformat(),
        "apr_percent": APR_STR,
        "apr": str(SAMPLE_APR),
        "payments_remaining": SAMPLE_N,
        "days_between": SAMPLE_DAYS,
        "periodic_rate": str(R_PERIOD),
        "payment_exact": str(P_EXACT),
        "payment": PAY_STR,
        "first_payment": FIRST_STR,
        "first_payment_iso": FIRST_PAY.isoformat(),
        "following": FOLLOW_STRS,
        "following_iso": [d.isoformat() for d in FOLLOWING],
        "formula": "r = APR * days / 365; P = PV * r * (1+r)^n / ((1+r)^n - 1); displayed P rounded to the cent, half up.",
        "illustrative": True,
        "method_unconfirmed": True,
    },
    texts=texts,
)
(OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))

(OUT / "designcraft-objects.json").write_text(json.dumps({
    "canvas": {"w": W, "h": H, "title": "Budget phone debt entry"},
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

print("SVG written, texts=%s, dc_objects=%s, hits=%s" % (len(texts), len(dc_objects), len(hits)))
print("canvas", W, H, "page_h", PAGE_H)
print("fields bottom local", FIELDS_BOTTOM_LOCAL)
print("pay row bottom local", PAY_ROW_BOTTOM_LOCAL)
print("above fold bottom local", ABOVE_FOLD_BOTTOM_LOCAL, "fold", FOLD_LOCAL)
print("content bottom local", EDITOR_CONTENT_BOTTOM_LOCAL)
print("payment", PAY_STR, "exact", P_EXACT, "r", R_PERIOD)
print("asof", ASOF_STR, "first", FIRST_STR, "following", FOLLOW_STRS)
short = [h for h in hits if not h["meets_44"]]
print("hits failing 44:", short)
for g, items in els.items():
    print("  layer %s: %s elements" % (g, len(items)))
