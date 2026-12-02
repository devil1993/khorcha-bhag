# 0018 — Dashboard figures honour hidden categories; "Net" becomes "Left over"

- **Status:** Accepted
- **Date:** 2026-12-02
- **Type:** Design
- **Amends:** 0016 (decision 4)
- **Relates to:** 0011, 0017

## Context

Real use showed the Khorcha dashboard reading wrong even when data was entered
correctly:

1. **Hiding was pie-only (ADR 0016, decision 4).** Users hide a large, lumpy
   category (typically tax) to see everyday spending. The pie changed, but
   *Total spent*, *Average / day* and *Top category* still included it, so the
   hidden category kept dominating the cards and the two halves of the page
   disagreed.
2. **"Net" was `earned − spent`.** Money moved into investments was ignored, so
   Net could show a large surplus while the user had actually put more into
   spending plus investments than they earned.
3. **The recent list showed every amount the same way**, so refunds, salary
   and investment contributions looked like spending.

## Decisions

1. **Hidden categories are left out of every *spend* figure on the dashboard:**
   the pie, Total spent, Average / day, Top category and the monthly trend.
   The Total spent card says how much was left out
   ("Excludes ₹X in hidden categories") so nothing disappears silently. The
   legend copy changes from "hide from chart" to "exclude from spending
   figures". Hiding still affects nothing outside the dashboard.
2. **"Net" is replaced by "Left over" = earned − spent − net invested**
   (`leftOverMinor` in `core/analytics.ts`). It deliberately **ignores** hidden
   categories: it answers "where did the money go", which must add up. Negative
   means savings were drawn on.
3. **Recent list marks direction:** money in (`direction: income`) gets a `+`
   and the brand colour; investment contributions are muted. Amounts stay
   positive in the domain (ADR 0017).

## Consequences

- The cards and the pie always agree, and a hidden category is visibly
  accounted for instead of silently inflating "spent".
- Left over can differ from `Earned − Total spent card − Invested` when
  categories are hidden; the sub-line on Total spent shows the difference.
- No data or schema change; `hiddenChartCategoryIds` keeps its name for backup
  compatibility although it now scopes more than the chart.
- Follow-ups: a dedicated tax kind (#2) and transfer/loan kind (#4) will reduce
  the need to hide categories at all.
