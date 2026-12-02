# 0022 — Dashboard month picker and month-on-month comparison

- **Status:** Accepted
- **Date:** 2026-12-02
- **Type:** Design
- **Relates to:** 0020 (headline numbers), 0011/0015 (budgets)

## Context

The dashboard offered *This month / Last 3 months / All time*. Early in a month
"This month" covers a day or two, so one refund or bill can dominate it; there
was no way to look at last month or any earlier month, and nothing said whether
spending was up or down.

## Decisions

1. **Month stepper** replaces the fixed "This month" chip: `‹ This month ›`.
   The arrows move one calendar month; the label reads *This month*,
   *Last month*, or a localised "Nov 2026". It cannot step past the current
   month. *Last 3 months* and *All time* remain.
2. **Pure month windows** in `core/analytics.ts`: `monthKeyOf`,
   `shiftMonthKey`, `monthWindow` (a month still in progress ends at *now*, so
   Average / day uses elapsed days) and `previousComparableWindow`.
3. **Like-for-like comparison.** In a month view the Spent card adds
   "▲ 12% more than Nov 2026" / "▼ … less than …". For the current month the
   previous month is cut at the same point ("… by this day in Nov 2026"), so
   5 days are compared with 5 days. Hidden categories are excluded from both
   sides (ADR 0018). No line when the previous period has no spend
   (`percentChange` returns null).
4. **Budget bar follows the chosen month** — `budgetSummary` is evaluated for
   that month, so Po - Switch per-month budgets apply to past months too.

## Consequences

- Users can review any past month and see at a glance whether spending rose.
- Default stays the current month. Comparing 3-month windows is a possible
  follow-up.
