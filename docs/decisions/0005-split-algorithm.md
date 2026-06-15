# 0005 — Largest-remainder method for splitting & greedy debt simplification

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Design

## Context

Two algorithmic questions sit at the heart of Khorcha-Bhag:

1. Given an amount and a split rule (equal / percentage / share), how much does
   each member owe — *exactly*, with no lost or invented paisa?
2. Given everyone's net balance, who should pay whom, with few transfers?

## Decision 1 — allocation via the largest-remainder method

All three split types reduce to "allocate an integer total across weights":

- **equal** → every included member weight = 1
- **percentage** → weight = the entered percentage (validated to sum to 100)
- **share** → weight = the entered integer share

`allocateByWeight(total, weights)` (in `src/core/split.ts`) gives each recipient
`floor(total · wᵢ / Σw)`, then hands the leftover minor units one at a time to the
largest fractional remainders, breaking ties by index for determinism.

**Why:** it is the standard apportionment method, is provably exact (parts sum to
the total), and is deterministic/stable so the same expense always splits the
same way. Alternatives (naïve rounding, "first/last person absorbs the
remainder") either fail to sum correctly or are unfair/unstable.

## Decision 2 — greedy debt simplification

`simplifyDebts(balances)` repeatedly settles the largest debtor against the
largest creditor (in `src/core/balances.ts`).

**Why:** minimising the *number* of transfers exactly is NP-hard. The greedy
heuristic is what Splitwise-style apps use: it is O(n log n), always produces a
correct settlement (every balance nets to zero), and is optimal in the common
cases. We explicitly accept that it is not guaranteed globally minimal.

## Consequences

- Splits and balances are exact and deterministic — locked down by unit tests
  (`split.test.ts`, `balances.test.ts`) that assert "always sums to the total"
  and "always nets to zero" across many inputs.
- `computeSplit` is the single source of truth used by both the UI preview and
  the balance engine, so the preview can never disagree with the maths.
