/**
 * Split arithmetic for group expenses.
 *
 * Everything works in integer minor units and every strategy is built on a
 * single primitive — {@link allocateByWeight} — which uses the *largest
 * remainder method* so allocations always sum back to the exact total with no
 * lost or invented paisa.
 */
import type { GroupExpense, ID, SplitParticipant } from './types';

export interface SplitShare {
  memberId: ID;
  /** Amount this member owes for the expense, in minor units. */
  amountMinor: number;
}

export class SplitError extends Error {}

/**
 * Allocate `total` integer units across `weights` proportionally.
 *
 * Each recipient gets `floor(total * w / sumW)`; the leftover units (caused by
 * flooring) are handed out one-by-one to the recipients with the largest
 * fractional remainder, breaking ties by original index for determinism.
 *
 * @returns an array of integer amounts, same length as `weights`, summing to
 *          exactly `total` (when at least one weight is positive).
 */
export function allocateByWeight(total: number, weights: number[]): number[] {
  const n = weights.length;
  if (n === 0) return [];

  const sumW = weights.reduce((a, b) => a + b, 0);
  if (sumW <= 0) {
    throw new SplitError('Total weight must be positive to allocate.');
  }

  const base: number[] = new Array(n).fill(0);
  const remainders: { index: number; frac: number }[] = [];
  let allocated = 0;

  for (let i = 0; i < n; i++) {
    const exact = (total * weights[i]!) / sumW;
    const floored = Math.floor(exact);
    base[i] = floored;
    allocated += floored;
    remainders.push({ index: i, frac: exact - floored });
  }

  let leftover = total - allocated;
  // Distribute leftover minor units to the largest fractional remainders.
  remainders.sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (let k = 0; k < remainders.length && leftover > 0; k++) {
    base[remainders[k]!.index]! += 1;
    leftover -= 1;
  }

  return base;
}

function includedParticipants(participants: SplitParticipant[]) {
  return participants.filter((p) => p.included);
}

/**
 * Compute how much each included participant owes for a single expense.
 * Pure and deterministic — the cornerstone of all balance maths.
 */
export function computeSplit(
  amountMinor: number,
  splitType: GroupExpense['splitType'],
  participants: SplitParticipant[],
): SplitShare[] {
  const included = includedParticipants(participants);
  if (included.length === 0) {
    throw new SplitError('At least one participant must be included.');
  }
  if (amountMinor < 0) {
    throw new SplitError('Amount cannot be negative.');
  }

  let weights: number[];

  switch (splitType) {
    case 'equal':
      weights = included.map(() => 1);
      break;

    case 'percentage': {
      weights = included.map((p) => p.value ?? 0);
      const sum = weights.reduce((a, b) => a + b, 0);
      // Allow a tiny tolerance for human-entered percentages.
      if (Math.abs(sum - 100) > 0.001) {
        throw new SplitError(
          `Percentages must add up to 100 (got ${sum}).`,
        );
      }
      break;
    }

    case 'share': {
      weights = included.map((p) => p.value ?? 0);
      if (weights.some((w) => w < 0)) {
        throw new SplitError('Shares cannot be negative.');
      }
      break;
    }

    default:
      throw new SplitError(`Unknown split type: ${splitType as string}`);
  }

  const amounts = allocateByWeight(amountMinor, weights);
  return included.map((p, i) => ({
    memberId: p.memberId,
    amountMinor: amounts[i]!,
  }));
}

/** Convenience: equal split among a fixed set of member ids. */
export function makeEqualParticipants(memberIds: ID[]): SplitParticipant[] {
  return memberIds.map((memberId) => ({ memberId, included: true }));
}
