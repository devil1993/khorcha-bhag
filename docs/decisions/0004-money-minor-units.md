# 0004 — Money as integer minor units

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Design

## Context

The app sums, averages, and — critically — *splits* money. Splitting an amount
N ways and guaranteeing the parts add back to the whole is impossible to do
reliably with binary floating point (`0.1 + 0.2 !== 0.3`).

## Options considered

1. **`number` of major units (e.g. rupees as `19.99`).** Natural to read, but
   accumulates float error in sums and makes exact split remainders fiddly.
   Rejected.

2. **A decimal/big-number library (decimal.js, dinero.js).** Correct, but adds
   dependency weight and ceremony for what is fundamentally integer arithmetic.
   Rejected for v1.

3. **Integer minor units (paisa/cents) everywhere in the domain.** All amounts
   are whole integers; conversion to/from major units happens only at the UI
   boundary. **Chosen.**

## Decision

Store and compute every amount as an integer in **minor units** (field suffix
`Minor`, e.g. `amountMinor`). `src/core/money.ts` owns the only float-touching
code: `toMinor` (parse), `toMajor` (display), and `Intl.NumberFormat` formatting.

This makes the split allocator (ADR 0005) exact: it distributes integer minor
units and proves, in tests, that allocations always sum back to the total.

## Consequences

- No floating-point drift in balances or splits.
- One conversion boundary, easy to audit.
- Currencies with non-2 minor digits (e.g. JPY=0, KWD=3) are not handled in v1;
  we assume 2 minor digits. Noted as backlog; the boundary in `money.ts` is the
  single place to generalise later.
