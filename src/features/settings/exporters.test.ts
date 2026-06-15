import { describe, expect, it } from 'vitest';
import { makeEqualParticipants } from '@/core/split';
import type {
  Bhag,
  Category,
  Expense,
  GroupExpense,
  Settlement,
} from '@/core/types';
import {
  bhagReportJson,
  EXPENSE_CSV_HEADERS,
  expensesToCsvRows,
} from './exporters';

function category(partial: Partial<Category>): Category {
  return {
    id: 'c1',
    name: 'Food',
    icon: 'utensils',
    color: '#f00',
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

function expense(partial: Partial<Expense>): Expense {
  return {
    id: 'e1',
    categoryId: 'c1',
    amountMinor: 0,
    currency: 'INR',
    note: '',
    date: Date.UTC(2026, 0, 15),
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

function groupExpense(partial: Partial<GroupExpense>): GroupExpense {
  return {
    id: 'g1',
    bhagId: 'b1',
    description: 'Dinner',
    amountMinor: 0,
    currency: 'INR',
    paidBy: 'a',
    date: Date.UTC(2026, 0, 15),
    splitType: 'equal',
    participants: makeEqualParticipants(['a', 'b', 'c']),
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

describe('expensesToCsvRows', () => {
  it('resolves category names and converts minor units to major', () => {
    const categories = [category({ id: 'c1', name: 'Groceries' })];
    const rows = expensesToCsvRows(
      [expense({ categoryId: 'c1', amountMinor: 12345, note: 'weekly' })],
      categories,
    );

    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row).toMatchObject({
      date: '2026-01-15',
      category: 'Groceries',
      amount: 123.45,
      currency: 'INR',
      note: 'weekly',
    });
    // Headers must align with row keys.
    expect(EXPENSE_CSV_HEADERS).toEqual([
      'date',
      'category',
      'amount',
      'currency',
      'note',
    ]);
  });

  it('falls back when the category id is unknown', () => {
    const rows = expensesToCsvRows(
      [expense({ categoryId: 'missing', amountMinor: 100 })],
      [],
    );
    expect(rows[0]?.category).toBe('missing');
  });
});

describe('bhagReportJson', () => {
  const bhag: Bhag = {
    id: 'b1',
    name: 'Trip',
    description: '',
    currency: 'INR',
    members: [
      { id: 'a', name: 'Asha' },
      { id: 'b', name: 'Bina' },
      { id: 'c', name: 'Chandan' },
    ],
    createdAt: 0,
    updatedAt: 0,
  };

  it('includes balances that net to zero and resolves member names', () => {
    const expenses = [
      groupExpense({ amountMinor: 900, paidBy: 'a' }), // a +600, b/c -300
    ];
    const settlements: Settlement[] = [];

    const report = bhagReportJson(bhag, expenses, settlements);

    expect(report.balances).toHaveLength(3);
    const total = report.balances.reduce((s, b) => s + b.balanceMinor, 0);
    expect(total).toBe(0);

    const asha = report.balances.find((b) => b.memberId === 'a');
    expect(asha?.memberName).toBe('Asha');
    expect(asha?.balanceMinor).toBe(600);
    expect(asha?.balance).toBe(6);

    // Simplified debts should point at the creditor (Asha) with names resolved.
    expect(report.simplifiedDebts.length).toBeGreaterThan(0);
    for (const d of report.simplifiedDebts) {
      expect(d.toMemberName).toBe('Asha');
      expect(d.fromMemberName).not.toBe('');
    }
    const repaid = report.simplifiedDebts.reduce(
      (s, d) => s + d.amountMinor,
      0,
    );
    expect(repaid).toBe(600);
  });

  it('scopes expenses and settlements to the bhag', () => {
    const expenses = [
      groupExpense({ id: 'g1', bhagId: 'b1', amountMinor: 300 }),
      groupExpense({ id: 'g2', bhagId: 'other', amountMinor: 999 }),
    ];
    const report = bhagReportJson(bhag, expenses, []);
    expect(report.expenses).toHaveLength(1);
    expect(report.expenses[0]?.id).toBe('g1');
  });
});
