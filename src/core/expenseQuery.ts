/**
 * Ledger refinement: amount range, description search and sort order for the
 * expenses list. Pure — no React/DOM — so it is unit-tested here and
 * the page just renders the result.
 *
 * Amounts compare in integer minor units (ADR 0004). Amounts are always
 * positive (direction carries the sign, ADR 0017), so the range is on the
 * magnitude a user sees in the list.
 */
import type { Expense } from './types';

export type ExpenseSortKey = 'date' | 'amount' | 'description';
export type SortDirection = 'asc' | 'desc';

export interface ExpenseQuery {
  /** Inclusive lower bound in minor units; `null` = no bound. */
  minMinor: number | null;
  /** Inclusive upper bound in minor units; `null` = no bound. */
  maxMinor: number | null;
  /** Case-insensitive substring to look for in the description. */
  text: string;
  sortKey: ExpenseSortKey;
  sortDirection: SortDirection;
}

/** The list's long-standing behaviour: everything, newest first. */
export const DEFAULT_EXPENSE_QUERY: ExpenseQuery = {
  minMinor: null,
  maxMinor: null,
  text: '',
  sortKey: 'date',
  sortDirection: 'desc',
};

/** How many refinements differ from the default (for a badge). */
export function activeQueryCount(q: ExpenseQuery): number {
  let n = 0;
  if (q.minMinor !== null) n += 1;
  if (q.maxMinor !== null) n += 1;
  if (q.text.trim() !== '') n += 1;
  if (
    q.sortKey !== DEFAULT_EXPENSE_QUERY.sortKey ||
    q.sortDirection !== DEFAULT_EXPENSE_QUERY.sortDirection
  ) {
    n += 1;
  }
  return n;
}

/** True when any filter (not sort) narrows the list. */
export function hasQueryFilters(q: ExpenseQuery): boolean {
  return q.minMinor !== null || q.maxMinor !== null || q.text.trim() !== '';
}

/**
 * Filter and sort `expenses` by `q`.
 *
 * @param describe the text a row shows as its description (e.g. the note, or
 *   the category name when there is no note). Used for both the text filter
 *   and the description sort, so both match what the user sees.
 * @param locale used for description ordering.
 */
export function queryExpenses(
  expenses: readonly Expense[],
  q: ExpenseQuery,
  describe: (e: Expense) => string,
  locale?: string,
): Expense[] {
  const needle = q.text.trim().toLocaleLowerCase(locale);
  const filtered = expenses.filter((e) => {
    if (q.minMinor !== null && e.amountMinor < q.minMinor) return false;
    if (q.maxMinor !== null && e.amountMinor > q.maxMinor) return false;
    if (needle && !describe(e).toLocaleLowerCase(locale).includes(needle)) {
      return false;
    }
    return true;
  });

  const sign = q.sortDirection === 'asc' ? 1 : -1;
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const byDateDesc = (a: Expense, b: Expense) => b.date - a.date;

  return filtered.sort((a, b) => {
    let primary = 0;
    if (q.sortKey === 'date') primary = a.date - b.date;
    else if (q.sortKey === 'amount') primary = a.amountMinor - b.amountMinor;
    else primary = collator.compare(describe(a), describe(b));
    // Ties fall back to newest first, so equal amounts/descriptions read in
    // the same order as the default list.
    return primary !== 0 ? sign * primary : byDateDesc(a, b);
  });
}
