# 0020 — Dashboard headline numbers and overall budget progress

- **Status:** Accepted
- **Date:** 2026-12-02
- **Type:** Design
- **Relates to:** 0011/0015 (budgets), 0017, 0018, 0019

## Context

The dashboard opened with six equally weighted tiles (Total spent, Earned, Net /
Left over, Invested, Average / day, Top category). On a phone they filled the
first screen and gave no sense of what mattered. Budgets, the main "am I on
track?" signal, appeared only on the Categories page.

## Decisions

1. **Three headline cards**, in this order:
   - **Spent** — spans the full width on phones. Sub-lines: average per day,
     the "excludes … hidden" note (ADR 0018), and an **overall budget bar**.
   - **Take-home** — earnings after tax (ADR 0019), with "After ₹X tax".
   - **Left over** — take-home − spent − invested, with "₹X invested" and the
     formula as sub-lines.
2. **Top category** is dropped as a card: the By category list already starts
   with it. **Invested** and **Average / day** become sub-lines.
3. **Overall budget progress** comes from a pure helper,
   `budgetSummary(expenses, categories, months, poSwitch)` in
   `core/analytics.ts`: the summed `windowBudgetMinor` of every *budgeted,
   visible* spend category against the net spend in exactly those categories.
   Unbudgeted categories are left out of both sides so the percentage is fair.
   The window is 1 month for "This month" and 3 for "Last 3 months"; "All time"
   shows no bar. Over budget turns the bar and label terracotta.

## Consequences

- The first screen answers three questions: how much did I spend (and am I
  within budget), how much came in, and what is left.
- No data change. A budget reference line on the monthly trend, and per-category
  budget alerts, remain possible follow-ups.
