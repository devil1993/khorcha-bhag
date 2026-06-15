import { describe, expect, it } from 'vitest';
import { computeBalances, simplifyDebts } from './balances';
import { makeEqualParticipants } from './split';
import type { GroupExpense, Settlement } from './types';

function expense(partial: Partial<GroupExpense>): GroupExpense {
  return {
    id: 'e',
    bhagId: 'g',
    description: '',
    amountMinor: 0,
    currency: 'INR',
    paidBy: 'a',
    date: 0,
    splitType: 'equal',
    participants: makeEqualParticipants(['a', 'b', 'c']),
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

describe('computeBalances', () => {
  it('credits the payer and debits participants', () => {
    // a pays 900, split equally among a,b,c -> each owes 300.
    const balances = computeBalances(
      ['a', 'b', 'c'],
      [expense({ amountMinor: 900, paidBy: 'a' })],
      [],
    );
    expect(balances).toEqual([
      { memberId: 'a', balanceMinor: 600 }, // paid 900, owes 300
      { memberId: 'b', balanceMinor: -300 },
      { memberId: 'c', balanceMinor: -300 },
    ]);
  });

  it('always nets to zero across the group', () => {
    const balances = computeBalances(
      ['a', 'b', 'c'],
      [
        expense({ amountMinor: 1000, paidBy: 'a' }),
        expense({ amountMinor: 550, paidBy: 'b' }),
      ],
      [],
    );
    expect(balances.reduce((acc, b) => acc + b.balanceMinor, 0)).toBe(0);
  });

  it('applies settlements', () => {
    // b owes a 300, then b pays a 300 -> everyone square.
    const settlement: Settlement = {
      id: 's',
      bhagId: 'g',
      fromMemberId: 'b',
      toMemberId: 'a',
      amountMinor: 300,
      currency: 'INR',
      date: 0,
      createdAt: 0,
      updatedAt: 0,
    };
    const balances = computeBalances(
      ['a', 'b'],
      [
        expense({
          amountMinor: 600,
          paidBy: 'a',
          participants: makeEqualParticipants(['a', 'b']),
        }),
      ],
      [settlement],
    );
    expect(balances).toEqual([
      { memberId: 'a', balanceMinor: 0 },
      { memberId: 'b', balanceMinor: 0 },
    ]);
  });
});

describe('simplifyDebts', () => {
  it('produces a single transfer for a simple two-person debt', () => {
    const debts = simplifyDebts([
      { memberId: 'a', balanceMinor: 300 },
      { memberId: 'b', balanceMinor: -300 },
    ]);
    expect(debts).toEqual([
      { fromMemberId: 'b', toMemberId: 'a', amountMinor: 300 },
    ]);
  });

  it('settles every balance to zero', () => {
    const balances = [
      { memberId: 'a', balanceMinor: 600 },
      { memberId: 'b', balanceMinor: -300 },
      { memberId: 'c', balanceMinor: -300 },
    ];
    const debts = simplifyDebts(balances);
    const net = new Map(balances.map((b) => [b.memberId, b.balanceMinor]));
    for (const d of debts) {
      net.set(d.fromMemberId, (net.get(d.fromMemberId) ?? 0) + d.amountMinor);
      net.set(d.toMemberId, (net.get(d.toMemberId) ?? 0) - d.amountMinor);
    }
    for (const v of net.values()) expect(v).toBe(0);
  });

  it('minimises transfers in a circular debt', () => {
    // a owed 100, b owes 100... but also chained. Greedy should keep it tight.
    const debts = simplifyDebts([
      { memberId: 'a', balanceMinor: 100 },
      { memberId: 'b', balanceMinor: 100 },
      { memberId: 'c', balanceMinor: -200 },
    ]);
    expect(debts).toHaveLength(2);
    expect(debts.every((d) => d.fromMemberId === 'c')).toBe(true);
  });

  it('returns nothing when all square', () => {
    expect(
      simplifyDebts([
        { memberId: 'a', balanceMinor: 0 },
        { memberId: 'b', balanceMinor: 0 },
      ]),
    ).toEqual([]);
  });
});
