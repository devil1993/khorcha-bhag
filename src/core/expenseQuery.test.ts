import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EXPENSE_QUERY,
  activeQueryCount,
  hasQueryFilters,
  queryExpenses,
} from './expenseQuery';
import type { ExpenseQuery } from './expenseQuery';
import type { Expense } from './types';

function exp(id: string, amountMinor: number, note: string, day: number): Expense {
  return {
    id,
    categoryId: 'c',
    amountMinor,
    currency: 'INR',
    note,
    date: new Date(2026, 10, day).getTime(),
    createdAt: 0,
    updatedAt: 0,
  };
}

const LIST = [
  exp('a', 25_000, 'Lunch', 3),
  exp('b', 100_000, 'Cricket turf', 5),
  exp('c', 5_000, 'tea', 1),
  exp('d', 25_000, 'Badminton', 4),
];
const note = (e: Expense) => e.note;
const ids = (q: Partial<ExpenseQuery>) =>
  queryExpenses(LIST, { ...DEFAULT_EXPENSE_QUERY, ...q }, note, 'en').map((e) => e.id);

describe('queryExpenses', () => {
  it('defaults to everything, newest first', () => {
    expect(ids({})).toEqual(['b', 'd', 'a', 'c']);
  });

  it('applies inclusive amount bounds in minor units', () => {
    expect(ids({ minMinor: 25_000 })).toEqual(['b', 'd', 'a']);
    expect(ids({ maxMinor: 25_000 })).toEqual(['d', 'a', 'c']);
    expect(ids({ minMinor: 25_000, maxMinor: 25_000 })).toEqual(['d', 'a']);
    expect(ids({ minMinor: 200_000 })).toEqual([]);
  });

  it('matches description text case-insensitively, ignoring outer spaces', () => {
    expect(ids({ text: '  CRICKET ' })).toEqual(['b']);
    expect(ids({ text: 'T' })).toEqual(['b', 'd', 'c']);
  });

  it('sorts by date oldest first', () => {
    expect(ids({ sortDirection: 'asc' })).toEqual(['c', 'a', 'd', 'b']);
  });

  it('sorts by amount, breaking ties newest first', () => {
    expect(ids({ sortKey: 'amount', sortDirection: 'desc' })).toEqual(['b', 'd', 'a', 'c']);
    expect(ids({ sortKey: 'amount', sortDirection: 'asc' })).toEqual(['c', 'd', 'a', 'b']);
  });

  it('sorts by description, ignoring case', () => {
    expect(ids({ sortKey: 'description', sortDirection: 'asc' })).toEqual(['d', 'b', 'a', 'c']);
    expect(ids({ sortKey: 'description', sortDirection: 'desc' })).toEqual(['c', 'a', 'b', 'd']);
  });

  it('does not mutate its input', () => {
    const before = LIST.map((e) => e.id);
    ids({ sortKey: 'amount' });
    expect(LIST.map((e) => e.id)).toEqual(before);
  });
});

describe('activeQueryCount / hasQueryFilters', () => {
  it('is zero for the default', () => {
    expect(activeQueryCount(DEFAULT_EXPENSE_QUERY)).toBe(0);
    expect(hasQueryFilters(DEFAULT_EXPENSE_QUERY)).toBe(false);
  });

  it('counts each filter and the sort once', () => {
    const q: ExpenseQuery = {
      minMinor: 0,
      maxMinor: 100,
      text: 'x',
      sortKey: 'amount',
      sortDirection: 'asc',
    };
    expect(activeQueryCount(q)).toBe(4);
    expect(hasQueryFilters(q)).toBe(true);
    expect(hasQueryFilters({ ...DEFAULT_EXPENSE_QUERY, sortKey: 'amount' })).toBe(false);
    expect(activeQueryCount({ ...DEFAULT_EXPENSE_QUERY, text: '   ' })).toBe(0);
  });
});
