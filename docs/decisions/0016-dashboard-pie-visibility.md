# 0016 — Persisted dashboard pie-chart category visibility

- **Status:** Accepted — decision 4 amended by 0018
- **Date:** 2026-08-21
- **Type:** Design
- **Relates to:** 0002 (repository abstraction), 0006 (online provision),
  0010 (design language), 0012 (i18n)

## Context

The Khorcha dashboard's "by category" donut plots every category's spend for the
selected range. When one category dominates — a large, lumpy bucket such as
*Investments* — it swallows most of the pie and flattens the visual difference
between everything else, which is where the day-to-day insight lives.

Users need to **exclude specific categories from the pie** (and its
percentages) without deleting data or changing the underlying expenses.

## Decisions

1. **Toggle from the legend.** Each legend row is a `role`-appropriate button:
   tapping it hides/shows that category. Hidden rows stay in the list (greyed,
   struck through, with an eye-off icon) so they can be brought back. All
   categories with spend are listed, not just a top-N, so any of them can be
   toggled.

2. **The pie and its percentages recompute over *visible* slices only.** Removing
   a dominant slice lets the remaining categories expand to fill the donut and
   re-share 100%. If every category is hidden, the chart area shows a short
   "all hidden" note and the legend remains, so the state is recoverable.

3. **Selection is persisted through the `DataProvider` seam, not local state.**
   `Settings.hiddenChartCategoryIds?: ID[]` holds the hidden set. Rationale:
   the annoyance it solves is standing ("Investments *always* dominates"), so a
   one-time choice should survive reloads. Storing it in `Settings` (rather than
   `localStorage`) means it rides the existing seam and `Backup` shape — it
   travels with export/import and is ready for online mode — exactly like
   `language` and `poSwitchEnabled` (ADR 0002/0006). `Backup` stays **version 1**
   (optional field).

4. **Scoped to the dashboard pie only.** Hiding a category does not affect the
   monthly-trend chart, the stat cards, the expense list, or any totals — it is
   purely a lens on one chart. Hidden categories are unaffected everywhere else.

5. **Labelled and translated.** Toggle affordances carry per-category
   `aria-label`s and a hint line, all sourced from the i18n `khorcha` namespace
   in every supported language (ADR 0012).

## Consequences

- Users can focus the pie on discretionary, comparable spending and keep noisy
  buckets out of the picture, persistently.
- No schema migration and no new store surface: the choice is one optional
  `Settings` field flowing through the existing seam.
- The change is additive and reversible — clearing the hidden set restores the
  original all-categories donut.
