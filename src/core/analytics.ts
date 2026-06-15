/**
 * Pure aggregation helpers that turn raw expenses into chart-ready series.
 * No React, no DOM — unit tested in analytics.test.ts.
 */
import type { Category, Expense, ID } from './types';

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

/** Spend grouped by category, sorted descending, with fractions of the total. */
export function spendByCategory(
  expenses: Expense[],
  categories: Category[],
): CategorySlice[] {
  const total = totalSpent(expenses);
  const byId = new Map<ID, number>();
  for (const e of expenses) {
    byId.set(e.categoryId, (byId.get(e.categoryId) ?? 0) + e.amountMinor);
  }
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return [...byId.entries()]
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

/** Monthly spend series across the given range, oldest → newest. */
export function spendByMonth(expenses: Expense[]): MonthlyPoint[] {
  const byMonth = new Map<string, number>();
  for (const e of expenses) {
    const d = new Date(e.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    byMonth.set(key, (byMonth.get(key) ?? 0) + e.amountMinor);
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
