/**
 * Pure aggregation helpers that turn raw expenses into chart-ready series.
 * No React, no DOM — unit tested in analytics.test.ts.
 */
import type {
  Category,
  CategoryKind,
  Expense,
  ID,
  OpeningBalance,
} from './types';

/** A category's flow. Absent `kind` means the original spend behaviour. */
export function categoryKind(cat: Category | undefined): CategoryKind {
  return cat?.kind ?? 'spend';
}

/** True when a transaction is money-in. Absent `direction` means expense. */
export function isIncome(e: Expense): boolean {
  return (e.direction ?? 'expense') === 'income';
}

/**
 * Signed spend contribution (minor units) of a transaction: an expense in a
 * spend category adds to spend, an income (refund) subtracts, everything else
 * (earnings, investments) contributes nothing.
 */
function spendDelta(e: Expense, catMap: Map<ID, Category>): number {
  if (categoryKind(catMap.get(e.categoryId)) !== 'spend') return 0;
  return isIncome(e) ? -e.amountMinor : e.amountMinor;
}

export interface CategorySlice {
  categoryId: ID;
  name: string;
  color: string;
  totalMinor: number;
  /** Share of total spend, 0..1. */
  fraction: number;
}

export interface MonthlyPoint {
  /** "YYYY-MM" */
  month: string;
  totalMinor: number;
}

export function totalSpent(expenses: Expense[]): number {
  return expenses.reduce((sum, e) => sum + e.amountMinor, 0);
}

/**
 * Net spend (minor units) across `expenses`: expenses in spend-kind categories
 * minus any income (refunds) in those categories. Earnings and investments do
 * not count. With no `kind`/`direction` set this equals the old `totalSpent`.
 */
export function spendTotalMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return expenses.reduce((sum, e) => sum + spendDelta(e, catMap), 0);
}

/** Net earnings ("Aye", minor units): income minus expenses in earning-kind categories. */
export function earningsTotalMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return expenses.reduce((sum, e) => {
    if (categoryKind(catMap.get(e.categoryId)) !== 'earning') return sum;
    return sum + (isIncome(e) ? e.amountMinor : -e.amountMinor);
  }, 0);
}

/**
 * Net capital deployed to investments (minor units): contributions (expenses)
 * minus liquidations (income) in investment-kind categories. Positive = net
 * invested, negative = net pulled out.
 */
export function investmentNetMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return expenses.reduce((sum, e) => {
    if (categoryKind(catMap.get(e.categoryId)) !== 'investment') return sum;
    return sum + (isIncome(e) ? -e.amountMinor : e.amountMinor);
  }, 0);
}

/** Money put into and taken out of investment-kind categories (minor units). */
export interface InvestmentFlows {
  contributedMinor: number;
  withdrawnMinor: number;
}

/**
 * Gross investment flows: contributions (expenses) and withdrawals /
 * liquidations (income) in investment-kind categories, kept apart so a user who
 * redeems and reinvests can see both sides. Net = contributed − withdrawn
 * ({@link investmentNetMinor}).
 */
export function investmentFlowsMinor(
  expenses: Expense[],
  categories: Category[],
): InvestmentFlows {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  let contributedMinor = 0;
  let withdrawnMinor = 0;
  for (const e of expenses) {
    if (categoryKind(catMap.get(e.categoryId)) !== 'investment') continue;
    if (isIncome(e)) withdrawnMinor += e.amountMinor;
    else contributedMinor += e.amountMinor;
  }
  return { contributedMinor, withdrawnMinor };
}

/**
 * Net tax paid (minor units): tax payments (expenses) minus tax refunds
 * (income) in tax-kind categories (ADR 0019).
 */
export function taxTotalMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return expenses.reduce((sum, e) => {
    if (categoryKind(catMap.get(e.categoryId)) !== 'tax') return sum;
    return sum + (isIncome(e) ? -e.amountMinor : e.amountMinor);
  }, 0);
}

/** Take-home earnings (minor units): `earningsTotalMinor − taxTotalMinor`. */
export function takeHomeMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  return (
    earningsTotalMinor(expenses, categories) -
    taxTotalMinor(expenses, categories)
  );
}

/**
 * Net money sent out through transfer-kind categories (minor units): out
 * minus in. Positive = more lent/sent than received back; negative = more
 * borrowed/received. Never part of spend, earnings or Left over (ADR 0019).
 */
export function transferNetMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return expenses.reduce((sum, e) => {
    if (categoryKind(catMap.get(e.categoryId)) !== 'transfer') return sum;
    return sum + (isIncome(e) ? -e.amountMinor : e.amountMinor);
  }, 0);
}

/**
 * What remains of earnings after tax, spending and investing (minor units):
 * `takeHomeMinor − spendTotalMinor − investmentNetMinor`. Transfers are
 * ignored. Negative means more went out (spent + invested) than came in, i.e.
 * savings were drawn on.
 * Always uses every category: it answers "where did the money go", so it is
 * never narrowed by dashboard visibility choices (ADR 0018).
 */
export function leftOverMinor(
  expenses: Expense[],
  categories: Category[],
): number {
  return (
    takeHomeMinor(expenses, categories) -
    spendTotalMinor(expenses, categories) -
    investmentNetMinor(expenses, categories)
  );
}

/**
 * Savings (minor units) at `asOf`: the opening balance plus everything left
 * over from its date to `asOf` ({@link leftOverMinor}). Null when no opening
 * balance is set or `asOf` falls before its date. Entries before the opening
 * date are ignored; they are already part of the opening amount. See ADR 0023.
 */
export function savingsMinor(
  expenses: Expense[],
  categories: Category[],
  opening: OpeningBalance | undefined,
  asOf: number,
): number | null {
  if (!opening || asOf < opening.date) return null;
  return (
    opening.amountMinor +
    leftOverMinor(filterByDateRange(expenses, opening.date, asOf), categories)
  );
}

/** `expenses` without any whose category is in `excluded`. */
export function excludeCategories(
  expenses: Expense[],
  excluded: ReadonlySet<ID>,
): Expense[] {
  if (excluded.size === 0) return expenses;
  return expenses.filter((e) => !excluded.has(e.categoryId));
}

/**
 * Spend grouped by category, sorted descending, with fractions of the total.
 * Only spend-kind categories are included, and income (refunds) nets against
 * its category; categories that net to zero or below are dropped.
 */
export function spendByCategory(
  expenses: Expense[],
  categories: Category[],
): CategorySlice[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const byId = new Map<ID, number>();
  for (const e of expenses) {
    const delta = spendDelta(e, catMap);
    if (delta === 0) continue;
    byId.set(e.categoryId, (byId.get(e.categoryId) ?? 0) + delta);
  }
  const positive = [...byId.entries()].filter(([, net]) => net > 0);
  const total = positive.reduce((sum, [, net]) => sum + net, 0);
  return positive
    .map(([categoryId, totalMinor]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Uncategorised',
        color: cat?.color ?? '#94a3b8',
        totalMinor,
        fraction: total > 0 ? totalMinor / total : 0,
      };
    })
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

/**
 * Monthly spend series, oldest → newest. When `categories` is supplied the
 * series is net spend (spend-kind categories, income netted); without it, a
 * plain sum of every amount (legacy behaviour).
 */
export function spendByMonth(
  expenses: Expense[],
  categories?: Category[],
): MonthlyPoint[] {
  const catMap = categories
    ? new Map(categories.map((c) => [c.id, c]))
    : null;
  const byMonth = new Map<string, number>();
  for (const e of expenses) {
    const amount = catMap ? spendDelta(e, catMap) : e.amountMinor;
    if (amount === 0) continue;
    const d = new Date(e.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    byMonth.set(key, (byMonth.get(key) ?? 0) + amount);
  }
  return [...byMonth.entries()]
    .map(([month, totalMinor]) => ({ month, totalMinor }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

/** Expenses whose `date` falls within [start, end] inclusive. */
export function filterByDateRange(
  expenses: Expense[],
  start: number,
  end: number,
): Expense[] {
  return expenses.filter((e) => e.date >= start && e.date <= end);
}

/** Average daily spend over an inclusive day count (>= 1). */
export function averagePerDay(expenses: Expense[], days: number): number {
  if (days < 1) return 0;
  return Math.round(totalSpent(expenses) / days);
}

/**
 * The "YYYY-MM" keys for a window of the last `months` calendar months ending
 * at `now` (inclusive of the current month), oldest → newest. `months` is
 * clamped to at least 1.
 */
export function windowMonthKeys(
  months: number,
  now: number = Date.now(),
): string[] {
  const span = Math.max(1, months);
  const ref = new Date(now);
  const keys: string[] = [];
  for (let i = span - 1; i >= 0; i--) {
    // Day 1 avoids month-length overflow (e.g. Mar 31 → "Feb").
    const m = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
    keys.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

/** The budget inputs a category contributes — a subset of {@link Category}. */
export interface BudgetInput {
  budgetMinor?: number;
  monthlyBudgets?: Record<string, number>;
}

/**
 * Total budget (minor units) for a category across a `months`-long window.
 *
 * - **Po - Switch off:** flat `budgetMinor × months` (null if no flat budget).
 * - **Po - Switch on:** the sum of each month's value in the window, taking
 *   `monthlyBudgets[key]` when present and otherwise falling back to
 *   `budgetMinor`. Returns null only when neither a flat budget nor any
 *   per-month value applies (so the card shows no bar, exactly as before).
 *
 * See ADR 0015.
 */
export function windowBudgetMinor(
  cat: BudgetInput,
  months: number,
  poSwitch: boolean,
  now: number = Date.now(),
): number | null {
  const span = Math.max(1, months);
  if (!poSwitch) {
    return cat.budgetMinor != null ? cat.budgetMinor * span : null;
  }
  const per = cat.monthlyBudgets ?? {};
  let sum = 0;
  let any = false;
  for (const key of windowMonthKeys(span, now)) {
    const value = per[key] ?? cat.budgetMinor;
    if (value != null) {
      sum += value;
      any = true;
    }
  }
  return any ? sum : null;
}

/** Spend against budget for a window — see {@link budgetSummary}. */
export interface BudgetSummary {
  /** Sum of the window budgets of every budgeted spend category. */
  budgetMinor: number;
  /** Net spend (refunds netted) in those same budgeted categories. */
  spentMinor: number;
}

/**
 * Overall budget progress for a `months`-long window: the summed window budget
 * of every spend-kind category that has one (via {@link windowBudgetMinor}, so
 * Po - Switch is honoured) against the net spend in exactly those categories.
 * Unbudgeted categories are left out of both sides so the percentage is fair.
 * `expenses` should already be scoped to the window. Returns null when no
 * category has a budget.
 */
export function budgetSummary(
  expenses: Expense[],
  categories: Category[],
  months: number,
  poSwitch: boolean,
  now: number = Date.now(),
): BudgetSummary | null {
  const budgeted = new Map<ID, number>();
  for (const c of categories) {
    if (categoryKind(c) !== 'spend') continue;
    const b = windowBudgetMinor(c, months, poSwitch, now);
    if (b != null) budgeted.set(c.id, b);
  }
  if (budgeted.size === 0) return null;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  let spentMinor = 0;
  for (const e of expenses) {
    if (budgeted.has(e.categoryId)) spentMinor += spendDelta(e, catMap);
  }
  let budgetMinor = 0;
  for (const b of budgeted.values()) budgetMinor += b;
  return { budgetMinor, spentMinor };
}

// ---------------------------------------------------------------------------
// Month windows & period comparison (ADR 0022)
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

/** An inclusive [start, end] epoch-ms window and its length in days (>= 1). */
export interface DateWindow {
  start: number;
  end: number;
  days: number;
}

/** "YYYY-MM" of a local date. */
export function monthKeyOf(epoch: number): string {
  const d = new Date(epoch);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function parseMonthKey(key: string): { y: number; m: number } {
  const [y, m] = key.split('-').map(Number);
  return { y: y ?? 1970, m: (m ?? 1) - 1 };
}

/** The month `delta` months from `key` ("2026-01", -1 → "2025-12"). */
export function shiftMonthKey(key: string, delta: number): string {
  const { y, m } = parseMonthKey(key);
  return monthKeyOf(new Date(y, m + delta, 1).getTime());
}

/** First and last instant (local) of a calendar month. */
function monthBounds(key: string): { start: number; last: number } {
  const { y, m } = parseMonthKey(key);
  return {
    start: new Date(y, m, 1).getTime(),
    last: new Date(y, m + 1, 1).getTime() - 1,
  };
}

function windowOf(start: number, end: number): DateWindow {
  return { start, end, days: Math.max(1, Math.ceil((end - start) / DAY_MS)) };
}

/**
 * The window for calendar month `key`. A month still in progress ends at
 * `now`, so averages use only the days that have passed.
 */
export function monthWindow(key: string, now: number = Date.now()): DateWindow {
  const { start, last } = monthBounds(key);
  return windowOf(start, Math.min(last, Math.max(start, now)));
}

/**
 * The month before `key`, cut to the same point if `key` is still in progress
 * (e.g. 1–5 Dec compares with 1–5 Nov), so a part-month compares like with
 * like. A finished month compares with the whole previous month.
 */
export function previousComparableWindow(
  key: string,
  now: number = Date.now(),
): DateWindow {
  const current = monthWindow(key, now);
  const prev = monthBounds(shiftMonthKey(key, -1));
  const inProgress = current.end < monthBounds(key).last;
  const end = inProgress
    ? Math.min(prev.last, prev.start + (current.end - current.start))
    : prev.last;
  return windowOf(prev.start, end);
}

/**
 * Whole-percent change from `previous` to `current`, or null when there is no
 * meaningful base (previous ≤ 0).
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
