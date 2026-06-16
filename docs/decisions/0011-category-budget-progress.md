# 0011 — Per-category monthly budget progress indicator

- **Status:** Accepted
- **Date:** 2026-06-16
- **Type:** Analysis / Design
- **Relates to:** 0001 (requirements & scope), 0004 (money as minor units),
  0010 (design language)

## Context

ADR 0001 deliberately scoped budgets down to "a simple per-category monthly
budget indicator" and deferred anything richer. A category already carries an
optional `budgetMinor` (monthly budget, in minor units), and the editor lets the
user set it.

This record promotes that footnote into a stated **feature requirement** and
records how it is surfaced in the UI.

### Requirement

For any category that has a monthly budget set, the category card must show, at
a glance, **how much of this month's budget has been spent** — as a percentage —
with a progress bar that:

1. fills proportionally to spend-vs-budget for the **current calendar month**;
2. stays within the app's warm "Alpona" palette (ADR 0010), using the
   category's own colour while under budget; and
3. switches to the palette's alert tone (**`terracotta-600`**) once spend
   **exceeds** the budget, so going over reads as a warning without introducing
   an off-theme colour.

Categories with no budget show no bar (the feature is purely additive and
opt-in).

## Decisions

1. **Month window = current calendar month.** Spend is summed for expenses dated
   on/after `startOfMonth(now)`. This matches the "monthly budget" mental model
   and the per-category month total already computed for the cards (single pass,
   no extra store work).

2. **Percentage is computed in minor units, then rounded for display.** Per
   ADR 0004, the ratio `monthSpend / budgetMinor` is taken over integer minor
   units; only the final percentage is rounded. A *raw* percentage (which may
   exceed 100) drives the label, while a *clamped* `min(100, …)` value drives the
   bar width so the fill never overflows its track.

3. **Over-budget colour is the existing theme token, not a new one.** The alert
   fill reuses `terracotta-600` (`#dc4332`), already defined in
   `tailwind.config.js` and used elsewhere for destructive/alert affordances.
   The label also flips to `text-terracotta-600` and appends "· over budget".

4. **No hard cap, no blocking.** Exceeding a budget is informational only — the
   bar pins at 100% and recolours; the user is never prevented from logging
   spend. Budgets are a guide, not a control.

5. **Accessibility.** The bar carries `role="progressbar"` with
   `aria-valuemin/max/now` and a per-category `aria-label`, so the indicator is
   meaningful to assistive tech, not just a coloured `<div>`.

## Consequences

- Users get immediate, on-card feedback on monthly pacing without opening any
  detail view, and over-budget categories are visually obvious yet on-brand.
- The indicator is derived entirely from existing data (`budgetMinor` + dated
  expenses); no schema change, no new store action, and it works fully offline.
- Scope stays bounded: still no multi-period budgets, rollover, alerts, or
  cross-category budgets. Those remain backlog, consistent with ADR 0001.
