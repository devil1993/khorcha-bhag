import { describe, expect, it } from 'vitest';
import {
  buildPaycheckEntries,
  paycheckTakeHomeMinor,
  validatePaycheck,
} from './paycheck';
import { earningsTotalMinor, investmentNetMinor, leftOverMinor, spendTotalMinor, takeHomeMinor } from './analytics';
import type { Category, Expense, PaycheckTemplate } from './types';

function cat(id: string, kind: Category['kind']): Category {
  return { id, name: id, icon: '', color: '#000', kind, createdAt: 0, updatedAt: 0 };
}
const CATS = [
  cat('salary', 'earning'),
  cat('tax', 'tax'),
  cat('pf', 'investment'),
  cat('nps', 'investment'),
  cat('food', 'spend'),
  cat('loan', 'transfer'),
];

const SLIP: PaycheckTemplate = {
  earningCategoryId: 'salary',
  grossMinor: 40_000_000,
  note: 'Salary',
  deductions: [
    { categoryId: 'tax', amountMinor: 8_000_000, note: 'Income tax' },
    { categoryId: 'pf', amountMinor: 4_000_000, note: 'PF' },
    { categoryId: 'nps', amountMinor: 1_800_000, note: 'NPS' },
  ],
  employer: { amountMinor: 1_000_000, investmentCategoryId: 'pf' },
};

const OPTS = { date: 1_000, currency: 'INR', groupId: 'g1', employerNote: 'Employer contribution' };

describe('paycheckTakeHomeMinor', () => {
  it('is gross minus deductions; the employer share does not reach the bank', () => {
    expect(paycheckTakeHomeMinor(SLIP)).toBe(26_200_000);
  });
});

describe('validatePaycheck', () => {
  it('accepts a well-formed paycheck', () => {
    expect(validatePaycheck(SLIP, CATS)).toBeNull();
  });

  it.each([
    [{ ...SLIP, earningCategoryId: 'food' }, 'earningCategory'],
    [{ ...SLIP, grossMinor: 0 }, 'grossRequired'],
    [{ ...SLIP, deductions: [{ categoryId: 'loan', amountMinor: 1, note: '' }] }, 'deductionCategory'],
    [{ ...SLIP, deductions: [{ categoryId: 'tax', amountMinor: 0, note: '' }] }, 'deductionAmount'],
    [{ ...SLIP, grossMinor: 100 }, 'deductionsExceedGross'],
    [{ ...SLIP, employer: { amountMinor: 5, investmentCategoryId: 'tax' } }, 'employerCategory'],
  ] as const)('flags %#', (p, err) => {
    expect(validatePaycheck(p as PaycheckTemplate, CATS)).toBe(err);
  });
});

describe('buildPaycheckEntries', () => {
  const entries = buildPaycheckEntries(SLIP, OPTS);
  const rows: Expense[] = entries.map((e, i) => ({ ...e, id: String(i), createdAt: 0, updatedAt: 0 }));

  it('writes gross, each deduction and both employer legs, linked by groupId', () => {
    expect(entries).toHaveLength(6);
    expect(new Set(entries.map((e) => e.groupId))).toEqual(new Set(['g1']));
    expect(entries.every((e) => e.amountMinor > 0 && e.date === 1_000)).toBe(true);
    expect(entries[0]).toMatchObject({ categoryId: 'salary', direction: 'income', amountMinor: 40_000_000 });
  });

  it('adds up on the dashboard: take-home = credited, Left over = what reached the bank', () => {
    expect(earningsTotalMinor(rows, CATS)).toBe(41_000_000); // gross + employer
    expect(takeHomeMinor(rows, CATS)).toBe(33_000_000);
    expect(investmentNetMinor(rows, CATS)).toBe(6_800_000); // own PF + NPS + employer
    expect(spendTotalMinor(rows, CATS)).toBe(0);
    expect(leftOverMinor(rows, CATS)).toBe(paycheckTakeHomeMinor(SLIP));
  });

  it('skips the employer legs when there is no contribution', () => {
    const { employer: _unused, ...noEmployer } = SLIP;
    void _unused;
    expect(buildPaycheckEntries(noEmployer, OPTS)).toHaveLength(4);
  });
});
