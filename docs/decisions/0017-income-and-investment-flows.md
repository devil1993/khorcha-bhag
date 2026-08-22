# 0017 — Income ("Aye") and investments as non-spend flows

- **Status:** Accepted
- **Date:** 2026-08-22
- **Type:** Analysis / Design
- **Relates to:** 0001 (requirements & scope), 0004 (money as minor units),
  0002/0006 (storage seam & online provision), 0010 (design language),
  0011/0015 (budgets), 0016 (pie visibility)

## Context

Khorcha began as a pure **spend** tracker: every `Expense` is money out, every
category is a spend bucket. Two real needs don't fit that shape:

1. **Earnings.** Salary and other income must be tracked, but must **not** be
   counted as spend — otherwise spend totals, budgets and the category pie are
   meaningless.
2. **Investments.** The user churns instruments frequently: liquidate one,
   reinvest a slightly different amount. Recording a "buy" as spend would inflate
   spend with money that wasn't consumed, and every churn cycle would
   double-count. Investing is a **transfer of assets**, not consumption.

The tempting shortcut — allowing **negative amounts** in a category — was
rejected: it breaks every spend invariant (pie fractions, budget %, "total
spent", averages all assume non-negative money) and a negative pie slice is
undefined. The real distinction is **direction of money**, not a signed spend.

## Decisions

1. **Direction lives on the transaction.** `Expense` gains
   `direction?: 'expense' | 'income'` (absent → `'expense'`). Amounts stay
   **positive integer minor units** (ADR 0004); the direction carries the sign.
   Putting direction on the transaction (not the category) lets a single
   category hold both flows — the key requirement for investments, where one
   "Investments" bucket holds contributions (out) and liquidations (in).

2. **Categories carry a `kind`.** `Category` gains
   `kind?: 'spend' | 'earning' | 'investment'` (absent → `'spend'`). The kind
   classifies the flow and drives how the category's money is reported:

   | Kind | Net figure | Counted in |
   | --- | --- | --- |
   | `spend` | Σ expense − Σ income (refunds) | spend total, pie, budgets |
   | `earning` ("Aye") | Σ income − Σ expense | earnings |
   | `investment` | Σ contributions − Σ liquidations = net deployed | its own figure; **excluded** from spend & earnings |

3. **All flow maths is pure and centralised** in `core/analytics.ts`
   (`spendTotalMinor`, `earningsTotalMinor`, `investmentNetMinor`, and a
   spend-aware `spendByCategory` / `spendByMonth`), mirroring how split logic
   lives in one place (ADR 0005). Exhaustively unit-tested.

4. **Defaults preserve every existing row — no migration.** Absent `kind` is
   `spend`, absent `direction` is `expense`, so all pre-existing categories and
   expenses keep their exact meaning and current spend numbers. New fields are
   optional and unindexed, so Dexie needs no version bump and `Backup` stays
   **version 1** (it flows through the existing seam and export/import
   untouched — ADR 0002/0006).

5. **Naming: "Earnings" in the flow UI, "Aye" (আয়) as the Khorcha-brand
   term.** Where the earnings flow sits beside "Spend" (kind selector, flow
   filter, stat cards) it is labelled plainly as **Earnings** — "Aye" read as
   out of place there. The Bengali easter-egg spelling, **Aye** (আয়, the
   counterpart to *Khorcha* → spend), is reserved for brand-adjacent copy only
   (ADR 0010). Code identifiers stay English (`kind: 'earning'`).

6. **UI surfacing.**
   - **Categories:** a *kind* selector in the editor; budgets are shown only for
     spend categories; each card frames its lifetime figure per kind (spent /
     earned / net invested) and non-spend cards carry a kind badge. Starter
     categories seed a *Salary* (earning) and an *Investments* (investment)
     bucket so the flows are discoverable.
   - **Ledger:** a direction control with kind-aware labels (Expense/Refund,
     Expense/Income, Contribute/Liquidate); income rows render green with a `+`;
     a flow filter (All / Spending / Earnings / Investments) sits alongside the
     category filter.
   - **Dashboard:** spend figures are spend-only; new **Earned**, **Net**
     (earned − spent) and **Invested** stat cards are added. The pie and trend
     were already spend-scoped once `spendByCategory` / `spendByMonth` became
     kind-aware.

7. **A liquidation is an income entry, never a negative expense.** The
   "got back a bit more/less" case falls out naturally: `investmentNetMinor`
   (contributions − liquidations) goes negative when you pull out more than you
   put in, and that net is reported as *net invested*, not as spend.

## Consequences

- Salary never pollutes spend; investments are tracked without inflating spend
  or double-counting churn; refunds net down a spend bucket for free.
- Net savings (`earned − spent`) and net capital deployed are first-class
  figures.
- Every spend invariant holds because amounts stay non-negative and the sign is
  semantic.
- No storage migration; the change is additive and reversible.
- Scope stays bounded: no account/asset ledger, no cost-basis or realised
  gain/loss tracking, no recurring-income automation. Those remain backlog,
  consistent with ADR 0001.
