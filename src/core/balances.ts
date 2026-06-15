/**
 * Balance computation and debt simplification for a Bhag.
 *
 * Net balance convention (minor units):
 *   positive  → the member is *owed* money (a creditor)
 *   negative  → the member *owes* money (a debtor)
 * Balances across a Bhag always sum to zero.
 */
import { computeSplit } from './split';
import type { GroupExpense, ID, Settlement } from './types';

export interface MemberBalance {
  memberId: ID;
  balanceMinor: number;
}

export interface Debt {
  fromMemberId: ID;
  toMemberId: ID;
  amountMinor: number;
}

/**
 * Net balance per member from all expenses + settlements.
 *
 * Expense: payer is credited the full amount, each participant is debited
 * their computed share. Settlement: the payer's debt shrinks (credit), the
 * receiver's credit shrinks (debit).
 */
export function computeBalances(
  memberIds: ID[],
  expenses: GroupExpense[],
  settlements: Settlement[],
): MemberBalance[] {
  const bal = new Map<ID, number>();
  for (const id of memberIds) bal.set(id, 0);

  const add = (id: ID, delta: number) => {
    bal.set(id, (bal.get(id) ?? 0) + delta);
  };

  for (const exp of expenses) {
    add(exp.paidBy, exp.amountMinor);
    for (const share of computeSplit(
      exp.amountMinor,
      exp.splitType,
      exp.participants,
    )) {
      add(share.memberId, -share.amountMinor);
    }
  }

  for (const s of settlements) {
    add(s.fromMemberId, s.amountMinor);
    add(s.toMemberId, -s.amountMinor);
  }

  return memberIds.map((memberId) => ({
    memberId,
    balanceMinor: bal.get(memberId) ?? 0,
  }));
}

/**
 * Greedily reduce net balances to a minimal-ish list of "who pays whom".
 *
 * Repeatedly settles the largest debtor against the largest creditor. This is
 * the standard greedy heuristic Splitwise-style apps use — not provably the
 * global minimum (that is NP-hard), but optimal in the common cases and always
 * correct (resulting debts net out every balance to zero).
 */
export function simplifyDebts(balances: MemberBalance[]): Debt[] {
  const EPS = 0; // integer minor units — exact.
  const creditors = balances
    .filter((b) => b.balanceMinor > EPS)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.balanceMinor - a.balanceMinor);
  const debtors = balances
    .filter((b) => b.balanceMinor < -EPS)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.balanceMinor - b.balanceMinor);

  const debts: Debt[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci]!;
    const debtor = debtors[di]!;
    const amount = Math.min(creditor.balanceMinor, -debtor.balanceMinor);

    if (amount > 0) {
      debts.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amountMinor: amount,
      });
      creditor.balanceMinor -= amount;
      debtor.balanceMinor += amount;
    }

    if (creditor.balanceMinor === 0) ci++;
    if (debtor.balanceMinor === 0) di++;
  }

  return debts;
}
