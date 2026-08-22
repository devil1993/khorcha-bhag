# 0015 — Multi-month budget windows & "Po - Switch" per-month budgets

- **Status:** Accepted
- **Date:** 2026-08-21
- **Type:** Analysis / Design
- **Relates to:** 0001 (requirements & scope), 0004 (money as minor units),
  0011 (per-category monthly budget progress), 0002/0006 (storage seam &
  online provision)
- **Extends:** 0011

## Context

ADR 0011 shipped a per-category **monthly** budget indicator: each card compares
the current calendar month's spend against a single flat `budgetMinor`. In
practice a single month is noisy — a category runs over one month and under the
next. What a user actually wants to know is whether spending **averages back to
budget over a longer horizon**.

Two needs followed from that:

1. **Multi-month windows.** Compare spend over the last 3 / 6 / 12 months against
   the budget for *that many months*, so short-term swings wash out.
2. **Per-month budgets.** A flat monthly budget × N is only right if the budget
   is genuinely constant. Some users set a different budget per month (festivals,
   rent changes, seasonal costs). They want the window total to add up the
   *actual* per-month budgets, not repeat one number.

Need (2) is heavier — it changes the data model and could confuse users who are
happy with a single monthly budget. So it ships **behind a feature flag** the
user opts into, nicknamed **"Po - Switch"** (a Bengali "flip"/toggle wink,
consistent with the app's Bengali easter-egg naming, ADR 0010).

## Decisions

1. **Budget window = last N calendar months, inclusive of the current one.**
   A page-level selector on the Categories page offers **1 / 3 / 6 / 12 months**
   (matching the Dashboard's range-selector pattern). The window start is
   `startOfMonth(subMonths(now, N-1))`; window spend is summed the same way the
   current-month total already was (one pass over expenses).

2. **The window budget is a single pure function.** `windowBudgetMinor()` in
   `core/analytics.ts` is the one home for the maths, mirroring how `computeSplit`
   centralises split logic (ADR 0005). It is pure and exhaustively unit-tested,
   consistent with "keep `core/` pure".
   - **Po - Switch off:** `budgetMinor × N` (null when no flat budget → no bar,
     exactly as ADR 0011).
   - **Po - Switch on:** the sum over the window's months of
     `monthlyBudgets[YYYY-MM] ?? budgetMinor` — i.e. per-month overrides with the
     flat monthly budget as the fallback. Null only when neither applies.
   All arithmetic stays in integer minor units (ADR 0004); only the final
   percentage is rounded, reusing 0011's raw-vs-clamped bar treatment.

3. **Per-month budgets live on the `Category`, not a new entity.** A category
   gains `monthlyBudgets?: Record<"YYYY-MM", number>` (minor units). Rationale:
   - It is conceptually "this category's budgets", so it belongs with the
     category and needs no join.
   - It rides the existing `DataProvider` seam and `Backup` shape for free — no
     new repository, no Dexie table, no change to the Firebase placeholder, and
     it travels with export/import automatically (ADR 0002/0006). `Backup`
     stays **version 1** because the addition is a purely optional field.
   - The month key is `"YYYY-MM"`, the same key `spendByMonth` already uses, so
     spend and budget series line up without conversion.

4. **The flag lives in `Settings`, persisted through the provider.**
   `Settings.poSwitchEnabled?: boolean`, toggled from a dedicated **Po - Switch**
   card in Settings (a `role="switch"` control). Like `language` and
   `hiddenChartCategoryIds` (ADR 0016), it is stored via the seam — not
   `localStorage` — so it survives reloads and is ready for online mode.

5. **Overrides are edited in the category editor, only when the flag is on.**
   The editor shows a compact grid of inputs for the months in the currently
   selected window; each defaults (placeholder) to the flat monthly budget and
   is saved as an override only when filled. Months outside the window that were
   set previously are preserved on save. When the flag is off the grid is hidden
   and `monthlyBudgets` is simply ignored by the computation (still stored,
   harmlessly).

6. **Additive and reversible.** With the flag off, behaviour is identical to
   ADR 0011 (a 1-month window with a flat budget). Turning the flag off never
   deletes per-month data; it just stops using it.

## Consequences

- Users can see whether a category's spending settles near budget across a real
  horizon, and — when they need it — budget each month individually without the
  flat model getting in the way.
- The budgeting maths has one pure, tested home; the UI (card + editor) is a thin
  reader of it.
- No storage migration: the new fields are optional and flow through the
  existing seam and backup format untouched.
- Scope still stays bounded: no rollover of unspent budget, no alerts/
  notifications, no cross-category or income budgeting. Those remain backlog,
  consistent with ADR 0001.
