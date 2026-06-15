import { describe, expect, it } from 'vitest';
import {
  allocateByWeight,
  computeSplit,
  makeEqualParticipants,
  SplitError,
} from './split';
import type { SplitParticipant } from './types';

describe('allocateByWeight', () => {
  it('splits evenly when it divides cleanly', () => {
    expect(allocateByWeight(900, [1, 1, 1])).toEqual([300, 300, 300]);
  });

  it('distributes leftover minor units by largest remainder, deterministically', () => {
    // 1000 / 3 = 333.33 -> 334, 333, 333 (first index wins the tie-break)
    const result = allocateByWeight(1000, [1, 1, 1]);
    expect(result).toEqual([334, 333, 333]);
    expect(result.reduce((a, b) => a + b, 0)).toBe(1000);
  });

  it('always sums back to the exact total', () => {
    for (const total of [1, 7, 99, 100, 101, 9999, 12345]) {
      for (const weights of [[1, 1, 1], [2, 1], [5, 3, 2], [1, 1, 1, 1, 1, 1, 1]]) {
        const out = allocateByWeight(total, weights);
        expect(out.reduce((a, b) => a + b, 0)).toBe(total);
      }
    }
  });

  it('respects weighting', () => {
    expect(allocateByWeight(100, [3, 1])).toEqual([75, 25]);
  });

  it('throws when all weights are zero', () => {
    expect(() => allocateByWeight(100, [0, 0])).toThrow(SplitError);
  });

  it('handles empty weights', () => {
    expect(allocateByWeight(100, [])).toEqual([]);
  });
});

describe('computeSplit', () => {
  const members = ['a', 'b', 'c'];

  it('equal split assigns the remainder to earlier members', () => {
    const shares = computeSplit(1000, 'equal', makeEqualParticipants(members));
    expect(shares).toEqual([
      { memberId: 'a', amountMinor: 334 },
      { memberId: 'b', amountMinor: 333 },
      { memberId: 'c', amountMinor: 333 },
    ]);
  });

  it('excludes members who are not participating', () => {
    const participants: SplitParticipant[] = [
      { memberId: 'a', included: true },
      { memberId: 'b', included: false },
      { memberId: 'c', included: true },
    ];
    const shares = computeSplit(1000, 'equal', participants);
    expect(shares.map((s) => s.memberId)).toEqual(['a', 'c']);
    expect(shares.reduce((a, s) => a + s.amountMinor, 0)).toBe(1000);
  });

  it('percentage split honours the weights and totals exactly', () => {
    const participants: SplitParticipant[] = [
      { memberId: 'a', included: true, value: 50 },
      { memberId: 'b', included: true, value: 30 },
      { memberId: 'c', included: true, value: 20 },
    ];
    const shares = computeSplit(10000, 'percentage', participants);
    expect(shares).toEqual([
      { memberId: 'a', amountMinor: 5000 },
      { memberId: 'b', amountMinor: 3000 },
      { memberId: 'c', amountMinor: 2000 },
    ]);
  });

  it('rejects percentages that do not sum to 100', () => {
    const participants: SplitParticipant[] = [
      { memberId: 'a', included: true, value: 50 },
      { memberId: 'b', included: true, value: 40 },
    ];
    expect(() => computeSplit(1000, 'percentage', participants)).toThrow(
      /add up to 100/,
    );
  });

  it('share split divides by integer weights', () => {
    const participants: SplitParticipant[] = [
      { memberId: 'a', included: true, value: 2 },
      { memberId: 'b', included: true, value: 1 },
      { memberId: 'c', included: true, value: 1 },
    ];
    const shares = computeSplit(10000, 'share', participants);
    expect(shares).toEqual([
      { memberId: 'a', amountMinor: 5000 },
      { memberId: 'b', amountMinor: 2500 },
      { memberId: 'c', amountMinor: 2500 },
    ]);
  });

  it('throws when nobody is included', () => {
    expect(() =>
      computeSplit(1000, 'equal', [{ memberId: 'a', included: false }]),
    ).toThrow(SplitError);
  });

  it('throws on negative amounts', () => {
    expect(() =>
      computeSplit(-1, 'equal', makeEqualParticipants(['a'])),
    ).toThrow(SplitError);
  });
});
