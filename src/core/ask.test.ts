import { describe, it, expect } from 'vitest';
import {
  askTotals,
  buildQueryMessages,
  cosineSimilarity,
  headlineFlow,
  normalizeQuery,
  parseQueryJson,
  periodWindow,
  ruleQuery,
  scoreEntries,
  textsToEmbed,
} from './ask';
import type { Category, Expense } from './types';

// Wednesday 17 Dec 2026, 15:00 local.
const NOW = new Date(2026, 11, 17, 15).getTime();
const at = (y: number, m: number, d: number, h = 0) => new Date(y, m, d, h).getTime();

describe('periodWindow', () => {
  it('today and yesterday', () => {
    expect(periodWindow('today', NOW)).toMatchObject({ start: at(2026, 11, 17), end: NOW });
    expect(periodWindow('yesterday', NOW)).toMatchObject({
      start: at(2026, 11, 16),
      end: at(2026, 11, 17) - 1,
    });
  });

  it('weeks run Monday to Sunday', () => {
    expect(periodWindow('this_week', NOW)).toMatchObject({ start: at(2026, 11, 14), end: NOW });
    expect(periodWindow('last_week', NOW)).toMatchObject({
      start: at(2026, 11, 7),
      end: at(2026, 11, 14) - 1,
    });
  });

  it('last week from a Monday and a Sunday', () => {
    const monday = at(2026, 11, 14, 9);
    expect(periodWindow('last_week', monday)?.start).toBe(at(2026, 11, 7));
    const sunday = at(2026, 11, 20, 9);
    expect(periodWindow('last_week', sunday)?.start).toBe(at(2026, 11, 7));
  });

  it('months, across the year boundary', () => {
    expect(periodWindow('this_month', NOW)?.start).toBe(at(2026, 11, 1));
    const jan = at(2027, 0, 10);
    expect(periodWindow('last_month', jan)).toMatchObject({
      start: at(2026, 11, 1),
      end: at(2027, 0, 1) - 1,
    });
  });

  it('calendar quarters', () => {
    expect(periodWindow('this_quarter', NOW)?.start).toBe(at(2026, 9, 1));
    expect(periodWindow('last_quarter', NOW)).toMatchObject({
      start: at(2026, 6, 1),
      end: at(2026, 9, 1) - 1,
    });
    const feb = at(2027, 1, 3);
    expect(periodWindow('last_quarter', feb)).toMatchObject({
      start: at(2026, 9, 1),
      end: at(2027, 0, 1) - 1,
    });
  });

  it('years, last N days, named months and all', () => {
    expect(periodWindow('last_year', NOW)).toMatchObject({
      start: at(2025, 0, 1),
      end: at(2026, 0, 1) - 1,
    });
    expect(periodWindow('this_year', NOW)?.start).toBe(at(2026, 0, 1));
    expect(periodWindow('last_7_days', NOW)?.start).toBe(at(2026, 11, 11));
    expect(periodWindow('2026-11', NOW)).toMatchObject({
      start: at(2026, 10, 1),
      end: at(2026, 11, 1) - 1,
    });
    expect(periodWindow('2026-12', NOW)?.end).toBe(NOW);
    expect(periodWindow('all', NOW)?.start).toBe(0);
  });

  it('rejects unknown or future periods', () => {
    expect(periodWindow('next_week', NOW)).toBeNull();
    expect(periodWindow('2027-03', NOW)).toBeNull();
    expect(periodWindow('2026-13', NOW)).toBeNull();
  });
});

describe('model output', () => {
  it('pulls JSON out of chatty output', () => {
    expect(
      parseQueryJson('Sure! {"flow":"spend","about":"cricket","period":"last_week"} hope that helps'),
    ).toEqual({ flow: 'spend', about: 'cricket', period: 'last_week' });
  });

  it('falls back safely on bad fields', () => {
    expect(normalizeQuery({ flow: 'shopping', about: 'none', period: 'someday' })).toEqual({
      flow: 'any',
      about: '',
      period: 'this_month',
    });
    expect(normalizeQuery({ flow: 'Earning', about: ' dividends ', period: 'Last 30 days' })).toEqual({
      flow: 'earning',
      about: 'dividends',
      period: 'last_30_days',
    });
  });

  it('returns null for non-JSON', () => {
    expect(parseQueryJson('I cannot help')).toBeNull();
    expect(parseQueryJson('{not json}')).toBeNull();
    expect(normalizeQuery('x')).toBeNull();
  });

  it('builds a few-shot prompt ending with the question and today', () => {
    const msgs = buildQueryMessages('  cricket last week?  ', NOW);
    expect(msgs[0]?.role).toBe('system');
    expect(msgs[0]?.content).toContain('Today is 2026-12-17.');
    expect(msgs.at(-1)).toEqual({ role: 'user', content: 'cricket last week?' });
    // Every example answer is itself a valid query.
    for (const m of msgs.filter((x) => x.role === 'assistant')) {
      expect(parseQueryJson(m.content)).not.toBeNull();
    }
  });
});

describe('ruleQuery', () => {
  it.each([
    ['How much did I spend on cricket last week?', { flow: 'spend', about: 'cricket', period: 'last_week' }],
    ['how much did I invest in stocks last month', { flow: 'investment', about: 'stocks', period: 'last_month' }],
    ['how much I earned in dividends last quarter', { flow: 'earning', about: 'dividends', period: 'last_quarter' }],
    ['petrol in the last 10 days', { flow: 'any', about: 'petrol', period: 'last_10_days' }],
    ['total spending this year', { flow: 'spend', about: '', period: 'this_year' }],
    ['groceries in november', { flow: 'any', about: 'groceries', period: '2026-11' }],
  ])('%s', (q, expected) => {
    expect(ruleQuery(q, NOW)).toEqual(expected);
  });

  it('a month later in the year than now means last year', () => {
    expect(ruleQuery('rent in december', at(2026, 2, 1)).period).toBe('2025-12');
  });
});

const CATS: Category[] = [
  { id: 'sport', name: 'Sports', icon: 'tag', color: '#000', createdAt: 0, updatedAt: 0 },
  { id: 'food', name: 'Food', icon: 'tag', color: '#000', createdAt: 0, updatedAt: 0 },
  { id: 'stocks', name: 'Stocks', icon: 'tag', color: '#000', kind: 'investment', createdAt: 0, updatedAt: 0 },
  { id: 'div', name: 'Dividends', icon: 'tag', color: '#000', kind: 'earning', createdAt: 0, updatedAt: 0 },
  { id: 'tax', name: 'Income tax', icon: 'tag', color: '#000', kind: 'tax', createdAt: 0, updatedAt: 0 },
];

function entry(id: string, categoryId: string, amountMinor: number, note: string, direction?: 'income'): Expense {
  return { id, categoryId, amountMinor, currency: 'INR', note, date: NOW - 1000, createdAt: 0, updatedAt: 0, direction };
}

const ENTRIES = [
  entry('turf', 'sport', 120_000, 'Turf booking'),
  entry('bat', 'sport', 450_000, 'New bat'),
  entry('lunch', 'food', 30_000, 'Lunch'),
  entry('buy', 'stocks', 1_000_000, 'Bought INFY'),
  entry('sell', 'stocks', 200_000, 'Sold some', 'income'),
  entry('d1', 'div', 5_000, 'ITC dividend', 'income'),
];

describe('scoreEntries', () => {
  // Fake 2-d "embeddings": cricket-ish texts point one way, food another.
  const VEC: Record<string, number[]> = {
    cricket: [1, 0],
    'Turf booking': [0.8, 0.6],
    'New bat': [0.9, 0.44],
    Sports: [0.7, 0.7],
    Lunch: [0, 1],
    Food: [0.1, 1],
  };

  it('scores by meaning and sorts best first', () => {
    const scored = scoreEntries(ENTRIES.slice(0, 3), CATS, 'cricket', VEC.cricket ?? null, (t) => VEC[t]);
    expect(scored.map((s) => s.expense.id)).toEqual(['bat', 'turf', 'lunch']);
    expect(scored[2]?.score).toBeLessThan(0.4);
    expect(scored[0]?.score).toBeGreaterThan(0.8);
  });

  it('literal words always match, plural-tolerant', () => {
    const scored = scoreEntries(ENTRIES, CATS, 'stock', null, () => undefined);
    expect(scored.filter((s) => s.score === 1).map((s) => s.expense.id).sort()).toEqual(['buy', 'sell']);
    const div = scoreEntries(ENTRIES, CATS, 'dividends', null, () => undefined);
    expect(div[0]?.expense.id).toBe('d1');
    expect(div[0]?.score).toBe(1);
  });

  it('a broad category only half-counts unless it is a close match', () => {
    const vec: Record<string, number[]> = { cricket: [1, 0], Sports: [0.63, 0.777], Lunch: [0, 1] };
    const e = entry('badminton', 'sport', 50_000, 'Lunch');
    const [s] = scoreEntries([e], CATS, 'cricket', vec.cricket ?? null, (t) => vec[t]);
    expect(s?.score).toBeCloseTo(0.63 * 0.6, 2);
  });

  it('no subject matches everything', () => {
    expect(scoreEntries(ENTRIES, CATS, '', null, () => undefined).every((s) => s.score === 1)).toBe(true);
  });

  it('lists each text to embed once', () => {
    expect(textsToEmbed(ENTRIES.slice(0, 2), CATS).sort()).toEqual(['New bat', 'Sports', 'Turf booking']);
  });
});

describe('totals and headline', () => {
  it('splits totals by kind with the shared helpers', () => {
    expect(askTotals(ENTRIES, CATS)).toEqual({
      count: 6,
      spentMinor: 600_000,
      earnedMinor: 5_000,
      investedMinor: 1_000_000,
      withdrawnMinor: 200_000,
      taxMinor: 0,
    });
  });

  it('headlines the asked flow, or the kind the matches belong to', () => {
    const divs = ENTRIES.filter((e) => e.categoryId === 'div');
    expect(headlineFlow({ flow: 'spend', about: 'dividends', period: 'all' }, divs, CATS)).toBe('earning');
    expect(headlineFlow({ flow: 'investment', about: '', period: 'all' }, ENTRIES, CATS)).toBe('investment');
    expect(headlineFlow({ flow: 'any', about: '', period: 'all' }, [], CATS)).toBe('spend');
    expect(headlineFlow({ flow: 'tax', about: '', period: 'all' }, [], CATS)).toBe('tax');
  });
});

describe('cosineSimilarity', () => {
  it('handles zero vectors', () => {
    expect(cosineSimilarity([0, 0], [1, 0])).toBe(0);
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
  });
});
