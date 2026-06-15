import { describe, expect, it } from 'vitest';
import {
  averagePerDay,
  filterByDateRange,
  spendByCategory,
  spendByMonth,
  totalSpent,
} from './analytics';
import type { Category, Expense } from './types';

const cats: Category[] = [
  { id: 'food', name: 'Food', icon: '', color: '#f00', createdAt: 0, updatedAt: 0 },
  { id: 'travel', name: 'Travel', icon: '', color: '#0f0', createdAt: 0, updatedAt: 0 },
];

function exp(categoryId: string, amountMinor: number, date: number): Expense {
  return {
    id: Math.random().toString(),
    categoryId,
    amountMinor,
    currency: 'INR',
    note: '',
    date,
    createdAt: 0,
    updatedAt: 0,
  };
}

const JAN = new Date('2026-01-15').getTime();
const FEB = new Date('2026-02-10').getTime();

describe('totalSpent', () => {
  it('sums amounts', () => {
    expect(totalSpent([exp('food', 100, JAN), exp('travel', 250, JAN)])).toBe(350);
  });
  it('is zero for no expenses', () => {
    expect(totalSpent([])).toBe(0);
  });
});

describe('spendByCategory', () => {
  it('groups, sorts desc, and computes fractions', () => {
    const slices = spendByCategory(
      [exp('food', 100, JAN), exp('travel', 300, JAN), exp('food', 100, JAN)],
      cats,
    );
    expect(slices[0]).toMatchObject({ categoryId: 'travel', totalMinor: 300, fraction: 0.6 });
    expect(slices[1]).toMatchObject({ categoryId: 'food', totalMinor: 200, fraction: 0.4 });
  });

  it('labels unknown categories', () => {
    const slices = spendByCategory([exp('ghost', 50, JAN)], cats);
    expect(slices[0]!.name).toBe('Uncategorised');
  });
});

describe('spendByMonth', () => {
  it('buckets by YYYY-MM and sorts chronologically', () => {
    const series = spendByMonth([
      exp('food', 100, FEB),
      exp('food', 200, JAN),
      exp('travel', 50, JAN),
    ]);
    expect(series).toEqual([
      { month: '2026-01', totalMinor: 250 },
      { month: '2026-02', totalMinor: 100 },
    ]);
  });
});

describe('filterByDateRange', () => {
  it('keeps inclusive boundaries', () => {
    const all = [exp('food', 1, JAN), exp('food', 1, FEB)];
    expect(filterByDateRange(all, JAN, JAN)).toHaveLength(1);
    expect(filterByDateRange(all, JAN, FEB)).toHaveLength(2);
  });
});

describe('averagePerDay', () => {
  it('divides total by days', () => {
    expect(averagePerDay([exp('food', 700, JAN)], 7)).toBe(100);
  });
  it('guards against zero days', () => {
    expect(averagePerDay([exp('food', 700, JAN)], 0)).toBe(0);
  });
});
