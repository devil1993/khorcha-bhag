# 0023 — Optional opening balance and savings

- **Status:** Accepted
- **Date:** 2026-12-02
- **Type:** Design
- **Relates to:** 0018 (Left over), 0019 (transfers), 0020 (headline numbers)

## Context

The dashboard only sees money logged in the app. A user who starts tracking
with savings already in the bank can spend and invest more than they take home
in a period, so **Left over** goes negative. The card said the difference came
from existing savings, but not how much there were or how much is left
(issue #17).

## Options

1. **Accounts with balances** (bank, cash, wallet), transfers moving money
   between them. Most complete, but a large model change and more logging.
2. **One optional opening balance** in Settings: an amount and the date it was
   true on. Savings = opening + Left over since that date.
3. Do nothing; keep the explanatory sentence.

## Decision

Option 2.

- `Settings.openingBalance?: { amountMinor, date }` — positive minor units,
  date at local midnight. Stored through the DataProvider seam, so it travels
  with a backup. Absent means not set, and the dashboard is unchanged.
- Pure helper `savingsMinor(expenses, categories, opening, asOf)` in
  `core/analytics.ts` = `opening.amountMinor + leftOverMinor(entries from
  opening.date to asOf)`. Null when unset or `asOf` is before the date. Entries
  before the opening date are ignored: they are already in the opening amount.
  Transfers count nowhere, as in Left over (ADR 0019).
- Dashboard: in the Left over card, *Savings: ₹Y (started with ₹X on date)*,
  as of the end of the chosen period (end of a past month, or now). When Left
  over is negative the card reads *Drew ₹Z from your savings.* instead of the
  generic sentence.
- Settings: an *Opening balance* card with amount, date, Save and Clear.

## Consequences

- A negative Left over reads as savings drawn on, with what remains.
- Savings is only as accurate as the logging: untracked cash spending or
  interest makes it drift. Users can re-set the opening balance to a fresh
  bank figure and date at any time.
- Per-account balances (option 1) remain a possible follow-up; the single
  opening balance would become the first account's opening value.
