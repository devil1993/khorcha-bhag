# 0019 — Tax and Transfer category kinds

- **Status:** Accepted
- **Date:** 2026-12-02
- **Type:** Analysis / Design
- **Extends:** 0017 (income & investment flows)
- **Relates to:** 0016, 0018

## Context

ADR 0017 gave categories three kinds: `spend`, `earning`, `investment`. Real use
found two flows that fit none of them, and both distorted the dashboard:

1. **Tax.** Income tax deducted at source, professional tax, advance tax. As
   `spend` it became the largest "spending" category, inflated Total spent and
   Average / day, and took Top category, even though it isn't consumption. The
   only workaround was to make it an `earning` category, which works but reads
   wrongly.
2. **Transfers.** Loans given or taken, repayments, money moved between the
   user's own accounts, or a friend paying back their share of something.
   Logged as income in a spend category they were netted as *refunds*, so a
   borrowed sum made spending look smaller and could make a category vanish
   from the pie.

## Decisions

1. **Two new kinds**, both optional values of `Category.kind` (no migration,
   `Backup` stays version 1, absent kind still means `spend`):

   | Kind | User-facing label | Direction labels (expense / income) | Net figure | Counted in |
   | --- | --- | --- | --- | --- |
   | `tax` | Tax | Tax paid / Tax refund | Σ paid − Σ refunded (`taxTotalMinor`) | subtracted from earnings → **take-home** |
   | `transfer` | Transfer | Money out / Money in | Σ out − Σ in (`transferNetMinor`) | **nothing** |

2. **Take-home.** `takeHomeMinor = earningsTotalMinor − taxTotalMinor`. The
   dashboard's *Earned* card shows take-home, with a sub-line "After ₹X tax"
   when tax is non-zero.
3. **Left over** (ADR 0018) becomes take-home − spend − net invested.
   Transfers are excluded: borrowing doesn't make you richer and lending
   doesn't make you poorer for this purpose.
4. **Tax and transfers never count as spend**: not in Total spent, the pie,
   Top category, Average / day, the monthly trend, or budgets (budgets remain
   spend-only, so the editor hides them for these kinds).
5. **UI.** The Categories editor offers the two kinds with an updated hint; a
   category card shows "₹X tax paid" or "₹X net out / net in". The ledger's flow
   filter gains *Tax* and *Transfers*. In the dashboard's recent list, money out
   through a transfer is muted like an investment contribution.

## Consequences

- A salaried user can log a payslip faithfully — gross pay (earning), tax
  (tax), retirement contributions (investment) — and the dashboard shows
  take-home and Left over that reconcile with the bank credit.
- Existing data keeps its meaning; users opt in by changing a category's type.
  The interim "tax as earning" workaround keeps working and produces the same
  take-home.
- Follow-up: a paycheck entry that writes these lines in one go (#10).
