import { describe, expect, it } from 'vitest';
import {
  averagePerDay,
  budgetSummary,
  earningsTotalMinor,
  excludeCategories,
  filterByDateRange,
  investmentFlowsMinor,
  investmentNetMinor,
  leftOverMinor,
  monthKeyOf,
  monthWindow,
  percentChange,
  previousComparableWindow,
  savingsMinor,
  shiftMonthKey,
  takeHomeMinor,
  taxTotalMinor,
  transferNetMinor,
  spendByCategory,
  spendByMonth,
  spendTotalMinor,
  totalSpent,
  windowBudgetMinor,
  windowMonthKeys,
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

// A mid-month reference so month arithmetic can't accidentally roll over.
const MAR_2026 = new Date('2026-03-15').getTime();

describe('windowMonthKeys', () => {
  it('returns the current month for a 1-month window', () => {
    expect(windowMonthKeys(1, MAR_2026)).toEqual(['2026-03']);
  });

  it('spans N calendar months ending at now, oldest first', () => {
    expect(windowMonthKeys(3, MAR_2026)).toEqual(['2026-01', '2026-02', '2026-03']);
  });

  it('crosses year boundaries correctly', () => {
    expect(windowMonthKeys(6, MAR_2026)).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });

  it('clamps months below 1', () => {
    expect(windowMonthKeys(0, MAR_2026)).toEqual(['2026-03']);
  });
});

describe('windowBudgetMinor', () => {
  it('off: flat budget × months', () => {
    expect(windowBudgetMinor({ budgetMinor: 5000 }, 3, false, MAR_2026)).toBe(15_000);
  });

  it('off: null when no flat budget, even with per-month values', () => {
    expect(
      windowBudgetMinor({ monthlyBudgets: { '2026-03': 9000 } }, 3, false, MAR_2026),
    ).toBeNull();
  });

  it('on: sums per-month values across the window', () => {
    const cat = {
      monthlyBudgets: { '2026-01': 4000, '2026-02': 6000, '2026-03': 5000 },
    };
    expect(windowBudgetMinor(cat, 3, true, MAR_2026)).toBe(15_000);
  });

  it('on: falls back to the flat budget for months without an override', () => {
    const cat = { budgetMinor: 5000, monthlyBudgets: { '2026-03': 8000 } };
    // Jan + Feb fall back to 5000, Mar overrides to 8000.
    expect(windowBudgetMinor(cat, 3, true, MAR_2026)).toBe(18_000);
  });

  it('on: null when neither a flat budget nor any in-window value applies', () => {
    expect(
      windowBudgetMinor({ monthlyBudgets: { '2020-01': 9000 } }, 3, true, MAR_2026),
    ).toBeNull();
  });

  it('on with only a flat budget equals the off result', () => {
    const cat = { budgetMinor: 5000 };
    expect(windowBudgetMinor(cat, 6, true, MAR_2026)).toBe(
      windowBudgetMinor(cat, 6, false, MAR_2026),
    );
  });
});

// --- income / investment flows (ADR 0017) ---------------------------------

const flowCats: Category[] = [
  { id: 'food', name: 'Food', icon: '', color: '#f00', kind: 'spend', createdAt: 0, updatedAt: 0 },
  { id: 'salary', name: 'Salary', icon: '', color: '#0f0', kind: 'earning', createdAt: 0, updatedAt: 0 },
  { id: 'invest', name: 'Investments', icon: '', color: '#00f', kind: 'investment', createdAt: 0, updatedAt: 0 },
];

function tx(
  categoryId: string,
  amountMinor: number,
  direction: 'expense' | 'income',
): Expense {
  return { ...exp(categoryId, amountMinor, JAN), direction };
}

describe('spendTotalMinor', () => {
  it('counts only spend categories and nets refunds', () => {
    const rows = [
      tx('food', 1000, 'expense'),
      tx('food', 200, 'income'), // refund nets down
      tx('salary', 80_000, 'income'), // ignored
      tx('invest', 5000, 'expense'), // ignored
    ];
    expect(spendTotalMinor(rows, flowCats)).toBe(800);
  });

  it('treats missing kind/direction as spend expense (legacy)', () => {
    const rows = [exp('food', 1000, JAN), exp('travel', 500, JAN)];
    expect(spendTotalMinor(rows, cats)).toBe(1500);
  });
});

describe('earningsTotalMinor', () => {
  it('nets income minus expenses in earning categories only', () => {
    const rows = [
      tx('salary', 80_000, 'income'),
      tx('salary', 5000, 'expense'), // e.g. a correction
      tx('food', 1000, 'expense'), // ignored
    ];
    expect(earningsTotalMinor(rows, flowCats)).toBe(75_000);
  });
});

describe('investmentNetMinor', () => {
  it('is contributions minus liquidations (net deployed)', () => {
    const rows = [
      tx('invest', 10_000, 'expense'), // contribute
      tx('invest', 10_500, 'income'), // liquidate a bit more
    ];
    expect(investmentNetMinor(rows, flowCats)).toBe(-500);
  });
});

describe('spendByCategory (flow-aware)', () => {
  it('excludes earning & investment categories', () => {
    const slices = spendByCategory(
      [
        tx('food', 1000, 'expense'),
        tx('salary', 80_000, 'income'),
        tx('invest', 5000, 'expense'),
      ],
      flowCats,
    );
    expect(slices).toHaveLength(1);
    expect(slices[0]).toMatchObject({ categoryId: 'food', totalMinor: 1000, fraction: 1 });
  });

  it('drops a spend category that nets to zero or below', () => {
    const slices = spendByCategory(
      [tx('food', 1000, 'expense'), tx('food', 1000, 'income')],
      flowCats,
    );
    expect(slices).toHaveLength(0);
  });
});

describe('spendByMonth (flow-aware)', () => {
  it('nets spend and ignores non-spend categories when given categories', () => {
    const series = spendByMonth(
      [
        tx('food', 1000, 'expense'),
        tx('salary', 80_000, 'income'),
        tx('food', 200, 'income'),
      ],
      flowCats,
    );
    expect(series).toEqual([{ month: '2026-01', totalMinor: 800 }]);
  });
});

describe('savingsMinor', () => {
  const opening = { amountMinor: 500_000, date: JAN };
  const at = (row: Expense, date: number): Expense => ({ ...row, date });

  it('is null when no opening balance is set', () => {
    expect(savingsMinor([tx('salary', 1_000, 'income')], flowCats, undefined, FEB)).toBeNull();
  });

  it('is null before the opening date', () => {
    expect(savingsMinor([], flowCats, opening, JAN - 1)).toBeNull();
  });

  it('equals the opening amount with nothing logged since', () => {
    expect(savingsMinor([], flowCats, opening, FEB)).toBe(500_000);
  });

  it('adds left over from the opening date to asOf, drawing down when negative', () => {
    const rows = [
      at(tx('salary', 100_000, 'income'), JAN),
      at(tx('food', 60_000, 'expense'), JAN),
      at(tx('invest', 70_000, 'expense'), FEB),
    ];
    // 500k + (100k − 60k − 70k) = 470k
    expect(savingsMinor(rows, flowCats, opening, FEB)).toBe(470_000);
    // As of January only the January rows count: 500k + 40k.
    expect(savingsMinor(rows, flowCats, opening, JAN)).toBe(540_000);
  });

  it('ignores entries before the opening date and transfers', () => {
    const cats2: Category[] = [
      ...flowCats,
      { id: 'loan', name: 'Loan', icon: '', color: '#999', kind: 'transfer', createdAt: 0, updatedAt: 0 },
    ];
    const rows = [
      at(tx('food', 99_000, 'expense'), JAN - 86_400_000),
      at(tx('loan', 20_000, 'expense'), JAN),
    ];
    expect(savingsMinor(rows, cats2, opening, FEB)).toBe(500_000);
  });
});

describe('leftOverMinor', () => {
  it('is earnings minus spend minus net investment', () => {
    const rows = [
      tx('salary', 100_000, 'income'),
      tx('food', 30_000, 'expense'),
      tx('food', 5_000, 'income'), // refund
      tx('invest', 50_000, 'expense'),
      tx('invest', 10_000, 'income'), // liquidation
    ];
    // 100k − (30k − 5k) − (50k − 10k) = 35k
    expect(leftOverMinor(rows, flowCats)).toBe(35_000);
  });

  it('goes negative when more is spent and invested than earned', () => {
    const rows = [
      tx('salary', 10_000, 'income'),
      tx('food', 4_000, 'expense'),
      tx('invest', 9_000, 'expense'),
    ];
    expect(leftOverMinor(rows, flowCats)).toBe(-3_000);
  });

  it('matches a payslip: gross minus deductions equals take-home', () => {
    // Gross pay as earning; tax entered in an earning-kind category as an
    // expense (reduces earnings); retirement contribution as investment.
    const cats2: Category[] = [
      ...flowCats,
      { id: 'tax', name: 'Tax', icon: '', color: '#000', kind: 'earning', createdAt: 0, updatedAt: 0 },
    ];
    const rows = [
      tx('salary', 400_000, 'income'),
      tx('tax', 80_000, 'expense'),
      tx('invest', 40_000, 'expense'),
    ];
    expect(leftOverMinor(rows, cats2)).toBe(280_000);
  });
});

describe('excludeCategories', () => {
  it('drops rows in the excluded categories only', () => {
    const rows = [tx('food', 1, 'expense'), tx('salary', 2, 'income')];
    expect(excludeCategories(rows, new Set(['food']))).toEqual([rows[1]]);
  });

  it('returns the same array when nothing is excluded', () => {
    const rows = [tx('food', 1, 'expense')];
    expect(excludeCategories(rows, new Set())).toBe(rows);
  });
});

describe('tax and transfer kinds (ADR 0019)', () => {
  const kindCats: Category[] = [
    ...flowCats,
    { id: 'tax', name: 'Tax', icon: '', color: '#000', kind: 'tax', createdAt: 0, updatedAt: 0 },
    { id: 'loan', name: 'Loans', icon: '', color: '#111', kind: 'transfer', createdAt: 0, updatedAt: 0 },
  ];
  const rows = [
    tx('salary', 400_000, 'income'),
    tx('tax', 80_000, 'expense'),
    tx('tax', 5_000, 'income'), // refund
    tx('food', 50_000, 'expense'),
    tx('invest', 40_000, 'expense'),
    tx('loan', 100_000, 'income'), // borrowed
    tx('loan', 30_000, 'expense'), // repaid part
  ];

  it('nets tax paid minus refunds', () => {
    expect(taxTotalMinor(rows, kindCats)).toBe(75_000);
  });

  it('take-home is earnings minus tax', () => {
    expect(takeHomeMinor(rows, kindCats)).toBe(325_000);
  });

  it('keeps tax and transfers out of spend, earnings and investments', () => {
    expect(spendTotalMinor(rows, kindCats)).toBe(50_000);
    expect(earningsTotalMinor(rows, kindCats)).toBe(400_000);
    expect(investmentNetMinor(rows, kindCats)).toBe(40_000);
    expect(spendByCategory(rows, kindCats).map((s) => s.categoryId)).toEqual(['food']);
  });

  it('transfer net is out minus in', () => {
    expect(transferNetMinor(rows, kindCats)).toBe(-70_000);
  });

  it('left over subtracts tax and ignores transfers', () => {
    // 400k − 75k − 50k − 40k
    expect(leftOverMinor(rows, kindCats)).toBe(235_000);
  });
});

describe('budgetSummary', () => {
  const NOW = new Date('2026-03-15T12:00:00').getTime();
  const bCats: Category[] = [
    { id: 'food', name: 'Food', icon: '', color: '#f00', budgetMinor: 10_000, createdAt: 0, updatedAt: 0 },
    {
      id: 'rent', name: 'Rent', icon: '', color: '#0f0', kind: 'spend', budgetMinor: 50_000,
      monthlyBudgets: { '2026-03': 60_000 }, createdAt: 0, updatedAt: 0,
    },
    { id: 'misc', name: 'Misc', icon: '', color: '#00f', createdAt: 0, updatedAt: 0 },
    { id: 'tax', name: 'Tax', icon: '', color: '#000', kind: 'tax', budgetMinor: 99_999, createdAt: 0, updatedAt: 0 },
  ];
  const rows = [
    tx('food', 4_000, 'expense'),
    tx('food', 1_000, 'income'), // refund
    tx('rent', 50_000, 'expense'),
    tx('misc', 7_000, 'expense'), // unbudgeted → ignored
    tx('tax', 20_000, 'expense'), // not spend → ignored
  ];

  it('sums budgets and spend of budgeted spend categories only', () => {
    expect(budgetSummary(rows, bCats, 1, false, NOW)).toEqual({
      budgetMinor: 60_000,
      spentMinor: 53_000,
    });
  });

  it('honours Po - Switch per-month budgets and the window length', () => {
    expect(budgetSummary(rows, bCats, 1, true, NOW)?.budgetMinor).toBe(70_000);
    expect(budgetSummary(rows, bCats, 3, false, NOW)?.budgetMinor).toBe(180_000);
  });

  it('is null when nothing has a budget', () => {
    expect(budgetSummary(rows, cats, 1, false, NOW)).toBeNull();
  });
});

describe('investmentFlowsMinor', () => {
  it('keeps contributions and withdrawals apart, investment kind only', () => {
    const rows = [
      tx('invest', 50_000, 'expense'),
      tx('invest', 20_000, 'income'),
      tx('invest', 5_000, 'expense'),
      tx('food', 9_999, 'expense'),
      tx('salary', 9_999, 'income'),
    ];
    expect(investmentFlowsMinor(rows, flowCats)).toEqual({
      contributedMinor: 55_000,
      withdrawnMinor: 20_000,
    });
    expect(investmentNetMinor(rows, flowCats)).toBe(35_000);
  });
});

describe('month windows & comparison', () => {
  const at = (s: string) => new Date(s).getTime();

  it('shifts month keys across years', () => {
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(monthKeyOf(at('2026-03-31T23:00:00'))).toBe('2026-03');
  });

  it('a finished month spans the whole month', () => {
    const w = monthWindow('2026-02', at('2026-12-02T10:00:00'));
    expect(w.start).toBe(at('2026-02-01T00:00:00'));
    expect(w.end).toBe(at('2026-03-01T00:00:00') - 1);
    expect(w.days).toBe(28);
  });

  it('the current month ends now', () => {
    const now = at('2026-12-05T12:00:00');
    const w = monthWindow('2026-12', now);
    expect(w.end).toBe(now);
    expect(w.days).toBe(5);
  });

  it('compares a part-month with the same point last month', () => {
    const now = at('2026-12-05T12:00:00');
    const p = previousComparableWindow('2026-12', now);
    expect(p.start).toBe(at('2026-11-01T00:00:00'));
    expect(p.end).toBe(at('2026-11-05T12:00:00'));
  });

  it('caps the comparison at the end of a shorter previous month', () => {
    const now = at('2026-03-31T20:00:00');
    const p = previousComparableWindow('2026-03', now);
    expect(p.end).toBe(at('2026-03-01T00:00:00') - 1); // end of Feb
  });

  it('a finished month compares with the whole previous month', () => {
    const p = previousComparableWindow('2026-11', at('2026-12-02T00:00:00'));
    expect(p.start).toBe(at('2026-10-01T00:00:00'));
    expect(p.end).toBe(at('2026-11-01T00:00:00') - 1);
  });

  it('percent change', () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(50, 200)).toBe(-75);
    expect(percentChange(10, 0)).toBeNull();
  });
});
