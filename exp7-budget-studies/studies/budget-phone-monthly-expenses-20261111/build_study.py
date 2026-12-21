#!/usr/bin/env python3
"""Build the read-only phone Monthly expenses journal study."""
from __future__ import annotations

import datetime
from pathlib import Path

from journal_common import (
    C, PHONE_W, PHONE_H, Study, desk_header, measure, page_frame,
)

TODAY = datetime.date(2026, 11, 11)
assert TODAY.strftime("%A") == "Wednesday"

SIDE = 66
PAGE_Y = 148
FOLD = 844
OUT = Path("/workspace/budget-phone-monthly-expenses-20261111")
STEM = "budget-phone-monthly-expenses"


def cents(s):
    """Parse a decimal dollar string to integer cents."""
    sign = 1
    t = s.strip()
    if t.startswith("+"):
        t = t[1:]
    elif t.startswith("-"):
        sign = -1
        t = t[1:]
    t = t.replace(",", "")
    dol, _, ct = t.partition(".")
    ct = (ct + "00")[:2]
    return sign * (int(dol) * 100 + int(ct))


def fmt(c, signed=False):
    n = abs(c)
    d, r = divmod(n, 100)
    body = "%d.%02d" % (d, r)
    # thousands
    head, tail = body.split(".")
    parts = []
    while len(head) > 3:
        parts.append(head[-3:])
        head = head[:-3]
    parts.append(head)
    body = ",".join(reversed(parts)) + "." + tail
    if signed:
        return ("+" if c >= 0 else "-") + body
    if c < 0:
        return "-" + body
    return body


def main():
    # All figures in integer cents so the printed totals are exact.
    pay = cents("2239.00")
    uber = cents("18.40")
    insurance = cents("142.00")  # illustrative; named in the calendar study, no prior amount

    inc_today = pay
    exp_today = uber
    sched_net = pay - insurance - uber
    month_total = (pay + pay) - (uber + uber + insurance)

    assert inc_today == 223900
    assert exp_today == 1840
    assert sched_net == 207860  # 2239.00 - 142.00 - 18.40
    assert month_total == 429920  # 4478.00 - 36.80 - 142.00
    assert month_total == (inc_today - exp_today) + sched_net

    layers = ["page", "header", "list", "annotations"]
    s = Study(layers)

    # Draw the page first so we can set height after laying out, but we need
    # a canvas height up front. Lay out into a generous page, then set canvas
    # based on content (at least 844).
    PX, PY = SIDE, PAGE_Y
    PL, PR = PX + 20, PX + PHONE_W - 20
    g = "list"
    ROW_H = 48

    # We'll collect elements after we know PAGE_H. Easier to lay out y first
    # on a provisional tall page, then wrap with desk + frame by precomputing y.
    # Precompute content height with a dry run of y only.

    def group_block_height(n_rows):
        # heading 26, rows, subtotal 44, plus 16 after
        return 26 + n_rows * ROW_H + 44 + 16

    # Three dated groups plus the month total should fit in 844.
    PAGE_H = 844
    W = SIDE + PHONE_W + SIDE
    H = PAGE_Y + PAGE_H + 80

    s.R(0, 0, W, H, C["desk"], group="page")
    desk_header(s, SIDE, [
        ("Phone monthly expenses (read-only)", 22, 600, C["ink"], 44),
        ("One portrait journal page. Amounts come from the calendar.", 15, 400, C["ink2"], 68),
        ("Illustrative data - sample household, not real finances.", 13, 400, C["ink3"], 88),
        ("Dated rows open that day. There are no edit or add controls.", 13, 400, C["ink3"], 106),
        ("City Credit Union's first payment is December 11, so it is not in this month.", 13, 400, C["ink3"], 124),
    ])
    page_frame(s, PX, PY, PHONE_W, PAGE_H)

    # Back
    s.hit("back-home", PX, PY + 16, 180, 44, "Text back control: '< Home' returns to Home.")
    _, asc, desc = measure("< Home", 17, 400)
    tb = PY + 16 + 22 + (asc - desc) * 0.28
    s.T(PL, tb, "< Home", 17, 400, C["ink"], group=g)
    s.L(PL, PY + 60, PR, PY + 60, C["rule"], 1, group=g)

    # Month heading + shared date-picker chevron (same affordance as Home)
    hy = PY + 68
    s.hit("month-heading", PX, hy, PHONE_W, 44,
          "Month heading opens the shared hover date picker. Full-width 44 pt hit.")
    title = "November 2026"
    tw, asc, desc = measure(title, 22, 600)
    tby = hy + 22 + (asc - desc) * 0.28
    s.T(PL, tby, title, 22, 600, C["ink"], group=g)
    s.chevron(PL + tw + 18, hy + 22, g, color=C["ink3"], size=5)
    s.T(PL, hy + 52, "Read-only. Amounts come from the calendar.", 15, 400, C["ink3"], group=g)
    s.T(PL, hy + 72, "Dated rows open that day.", 15, 400, C["ink3"], group=g)

    y = hy + 92

    def group_head(y, title):
        s.T(PL, y + 16, title, 17, 600, C["ink"], group=g)
        s.L(PL, y + 26, PR, y + 26, C["rule"], 1, group=g)
        return y + 26

    def item_row(y, hit_name, date_label, name, amount_text, opens_day=None):
        note = (
            "Full-width dated row. Opens %s." % opens_day
            if opens_day else
            "Undated row. Not tappable; there is no day to open."
        )
        if opens_day:
            s.hit(hit_name, PX, y, PHONE_W, ROW_H, note)
        _, asc, desc = measure(name, 17, 400)
        tby = y + ROW_H / 2 + (asc - desc) * 0.28
        if date_label:
            s.T(PL, tby, date_label, 15, 400, C["ink3"], group=g)
            s.T(PL + 58, tby, name, 17, 400, C["ink"], group=g)
        else:
            s.T(PL, tby, name, 17, 400, C["ink"], group=g)
        s.T(PR, tby, amount_text, 17, 400, C["ink"], anchor="end", group=g)
        s.L(PL, y + ROW_H, PR, y + ROW_H, C["ruleSoft"], 1, group=g)
        return y + ROW_H

    def subtotal_row(y, label, amount_text):
        _, asc, desc = measure(label, 15, 400)
        tby = y + 22 + (asc - desc) * 0.28
        s.T(PL, tby, label, 15, 400, C["ink3"], group=g)
        s.T(PR, tby, amount_text, 17, 400, C["ink"], anchor="end", group=g)
        return y + 44

    # Income dated through today
    y = group_head(y, "Income dated through today")
    y = item_row(y, "inc-clinic-11", "Nov 11", "Riverside Clinic",
                 fmt(pay, signed=True), "Wednesday, November 11")
    y = subtotal_row(y, "Subtotal", fmt(inc_today, signed=True))
    y += 10

    # Expenses dated through today
    y = group_head(y, "Expenses dated through today")
    y = item_row(y, "exp-uber-11", "Nov 11", "Take an Uber",
                 fmt(uber), "Wednesday, November 11")
    y = subtotal_row(y, "Subtotal", fmt(exp_today))
    y += 10

    # Scheduled this month (mixes pay and costs)
    y = group_head(y, "Scheduled this month")
    y = item_row(y, "sch-insurance-20", "Nov 20", "Car insurance",
                 fmt(insurance), "Friday, November 20")
    y = item_row(y, "sch-clinic-25", "Nov 25", "Riverside Clinic",
                 fmt(pay, signed=True), "Wednesday, November 25")
    y = item_row(y, "sch-uber-25", "Nov 25", "Take an Uber",
                 fmt(uber), "Wednesday, November 25")
    y = subtotal_row(y, "Pay less costs", fmt(sched_net, signed=True))
    y += 20

    # Month total in normal journal weight (not a hero metric). No undated group:
    # Budget is calendar-first, so every item has a date.
    s.L(PL, y, PR, y, C["rule"], 1, group=g)
    y += 8
    _, asc, desc = measure("November total", 17, 400)
    tby = y + 22 + (asc - desc) * 0.28
    s.T(PL, tby, "November total", 17, 400, C["ink"], group=g)
    s.T(PR, tby, fmt(month_total, signed=True), 17, 400, C["ink"], anchor="end", group=g)
    y += 44
    s.T(PL, y, "Pay less costs for items this month.", 15, 400, C["ink3"], group=g)
    content_bottom = y + 24
    local_bottom = content_bottom - PY
    if local_bottom > FOLD:
        fold_y = PY + FOLD
        s.T(PL, fold_y - 14, "844 pt fold - content continues", 13, 400, C["ink3"],
            group="annotations")
        s.fold_line(PL, fold_y, PR, "annotations")

    extra = dict(
        canvas_stem=STEM,
        pages={"list": [PX, PY, PHONE_W, PAGE_H]},
        content_bottom_local=local_bottom,
        fold_local=FOLD,
        totals={
            "income_through_today": fmt(inc_today, True),
            "expenses_through_today": fmt(exp_today),
            "scheduled_pay_less_costs": fmt(sched_net, True),
            "november_total": fmt(month_total, True),
            "cents": {
                "pay": pay,
                "uber": uber,
                "insurance": insurance,
                "income_through_today": inc_today,
                "expenses_through_today": exp_today,
                "scheduled_pay_less_costs": sched_net,
                "november_total": month_total,
            },
            "check": {
                "scheduled": "2239.00 - 142.00 - 18.40 = 2078.60",
                "november": "2 x 2239.00 - 2 x 18.40 - 142.00 = 4299.20",
                "cross": "2220.60 + 2078.60 = 4299.20",
                "city_credit_union": "258.96 first payment 2026-12-11, not in November",
            },
        },
        sample={
            "today": "Wednesday, November 11, 2026",
            "pay": "2,239.00",
            "uber": "18.40",
            "insurance": "142.00",
            "city_credit_union_first": "2026-12-11",
            "illustrative": True,
        },
    )
    # write() stores canvas without stem; add it via extra then patch
    s.write(
        OUT, STEM, W, H,
        "Budget phone monthly expenses (static layout study, illustrative data, read-only)",
        "One portrait journal page: a read-only November 2026 monthly expenses list with groups for income and expenses dated through today and scheduled this month, plus group subtotals and a month total. Every item has a date. Not interactive.",
        [("page", "Page"), ("header", "Header"), ("list", "List"),
         ("annotations", "Study annotations")],
        extra, "Budget phone monthly expenses",
    )
    # Ensure qa_check can find the stem
    import json
    mpath = OUT / "metrics.json"
    m = json.loads(mpath.read_text())
    m["output_stem"] = STEM
    m["canvas"]["stem"] = STEM
    mpath.write_text(json.dumps(m, indent=2))
    op = OUT / "designcraft-objects.json"
    spec = json.loads(op.read_text())
    spec["output_stem"] = STEM
    op.write_text(json.dumps(spec, indent=2))
    print("monthly", W, H, "hits", len(s.hits),
          "content_bottom local", local_bottom, "PAGE_H", PAGE_H,
          "fold", "yes" if local_bottom > FOLD else "no")
    print("totals", extra["totals"]["check"], "november", fmt(month_total, True))


if __name__ == "__main__":
    main()
