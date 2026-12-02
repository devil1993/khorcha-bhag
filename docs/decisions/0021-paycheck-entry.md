# 0021 — Paycheck entry

- **Status:** Accepted
- **Date:** 2026-12-02
- **Type:** Design
- **Relates to:** 0017, 0019 (kinds), 0018/0020 (Left over, dashboard)

## Context

A salaried user's payslip mixes several flows: gross pay, tax deducted at
source, retirement/pension contributions, other deductions, and sometimes an
employer contribution. Entered by hand each month as 4–6 separate
transactions, it is slow and easy to get wrong, and a mistake throws off
Take-home, Invested and Left over.

## Decisions

1. **A Paycheck form** ("Add paycheck" on the Expenses page) collects: date,
   an earning category, gross pay, any number of deduction lines (each in a
   **tax**, **investment** or **spend** category), and an optional employer
   contribution (amount + investment category).
2. **It writes ordinary transactions** — no new storage concept. All maths is
   pure in `core/paycheck.ts`:
   - gross → `income` in the earning category
   - each deduction → `expense` in its category
   - employer contribution → `income` in the earning category **and**
     `expense` in the investment category (earned and invested; Left over
     unchanged)
   `paycheckTakeHomeMinor = gross − deductions`; with these entries
   `leftOverMinor` over the paycheck equals that take-home (tested).
3. **Linked by `Expense.groupId`** (optional, unindexed; no Dexie bump, Backup
   stays version 1) so the lines of one paycheck can later be edited or deleted
   together.
4. **Repeat last paycheck**: the last saved paycheck is stored as
   `Settings.paycheckTemplate` (through the DataProvider seam, so it travels
   with a backup) and pre-fills the form next time.
5. **Reconciliation**: an optional "amount credited to your bank" field shows
   whether take-home matches, and by how much it differs.
6. **No benefit/voucher line type.** Meal vouchers and similar benefits stay in
   gross pay and their purchases are logged as normal spending when used (as
   the in-app Guide already explains). This keeps the form small; the
   credited-amount check will show the voucher as a known difference.

## Consequences

- One form per month instead of 4–6 entries; Take-home, Invested and Left over
  reconcile with the payslip by construction.
- Validation (`validatePaycheck`) rejects deductions above gross, missing or
  wrong-kind categories, and zero amounts.
- Follow-ups: editing/deleting a whole paycheck via `groupId`; showing a
  paycheck as one collapsible row in the ledger.
