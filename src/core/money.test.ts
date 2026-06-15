import { describe, expect, it } from 'vitest';
import { formatAmount, formatMoney, toMajor, toMinor } from './money';

describe('toMinor', () => {
  it('converts major units to integer minor units', () => {
    expect(toMinor(19.99)).toBe(1999);
    expect(toMinor('1,250.50')).toBe(125050);
    expect(toMinor(0)).toBe(0);
  });

  it('rounds to avoid float drift', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30); // 0.30000000000000004 -> 30
  });

  it('returns 0 for non-finite input', () => {
    expect(toMinor('abc')).toBe(0);
    expect(toMinor(NaN)).toBe(0);
  });
});

describe('toMajor', () => {
  it('is the inverse of toMinor', () => {
    expect(toMajor(1999)).toBeCloseTo(19.99);
  });
});

describe('formatMoney', () => {
  it('formats INR by default', () => {
    const out = formatMoney(125050, 'INR', 'en-IN');
    expect(out).toContain('1,250.50');
  });

  it('falls back gracefully on an unknown currency', () => {
    const out = formatMoney(1000, 'XYZ');
    expect(out).toContain('10.00');
  });
});

describe('formatAmount', () => {
  it('formats without a currency symbol', () => {
    expect(formatAmount(125050, 'en-IN')).toBe('1,250.50');
  });
});
