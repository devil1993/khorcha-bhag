/**
 * Paycheck entry (ADR 0021): turn one payslip into ordinary Khorcha
 * transactions. Pure — no React/DOM — so it is exhaustively unit-tested.
 *
 *  - gross pay           → income  in the earning category
 *  - each deduction      → expense in its tax / investment / spend category
 *  - employer contribution (optional) → income in the earning category AND
 *    expense in an investment category, so it counts as earned and invested
 *    and leaves Left over unchanged.
 *
 * Take-home = gross − deductions. The employer contribution never reaches the
 * bank, so it does not change take-home.
 */
import { categoryKind } from './analytics';
import type {
  Category,
  CurrencyCode,
  EpochMs,
  Expense,
  ID,
  PaycheckTemplate,
} from './types';

export type PaycheckError =
  | 'earningCategory'
  | 'grossRequired'
  | 'deductionCategory'
  | 'deductionAmount'
  | 'deductionsExceedGross'
  | 'employerCategory';

/** What the bank should receive: gross minus every deduction (minor units). */
export function paycheckTakeHomeMinor(p: PaycheckTemplate): number {
  return p.deductions.reduce((sum, d) => sum - d.amountMinor, p.grossMinor);
}

/** The first problem with a paycheck, or null when it can be saved. */
export function validatePaycheck(
  p: PaycheckTemplate,
  categories: Category[],
): PaycheckError | null {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const earning = byId.get(p.earningCategoryId);
  if (!earning || categoryKind(earning) !== 'earning') return 'earningCategory';
  if (!(p.grossMinor > 0)) return 'grossRequired';
  for (const d of p.deductions) {
    const cat = byId.get(d.categoryId);
    const kind = categoryKind(cat);
    if (!cat || (kind !== 'tax' && kind !== 'investment' && kind !== 'spend')) {
      return 'deductionCategory';
    }
    if (!(d.amountMinor > 0)) return 'deductionAmount';
  }
  if (paycheckTakeHomeMinor(p) < 0) return 'deductionsExceedGross';
  if (p.employer && p.employer.amountMinor > 0) {
    const inv = byId.get(p.employer.investmentCategoryId);
    if (!inv || categoryKind(inv) !== 'investment') return 'employerCategory';
  }
  return null;
}

export type NewExpense = Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * The transactions a paycheck becomes, all sharing `groupId` and `date`.
 * Call {@link validatePaycheck} first. `employerNote` labels the employer
 * contribution lines (it is user-facing, so the caller translates it).
 */
export function buildPaycheckEntries(
  p: PaycheckTemplate,
  opts: { date: EpochMs; currency: CurrencyCode; groupId: ID; employerNote: string },
): NewExpense[] {
  const base = {
    currency: opts.currency,
    date: opts.date,
    groupId: opts.groupId,
  };
  const entries: NewExpense[] = [
    {
      ...base,
      categoryId: p.earningCategoryId,
      amountMinor: p.grossMinor,
      direction: 'income',
      note: p.note,
    },
  ];
  for (const d of p.deductions) {
    entries.push({
      ...base,
      categoryId: d.categoryId,
      amountMinor: d.amountMinor,
      direction: 'expense',
      note: d.note,
    });
  }
  if (p.employer && p.employer.amountMinor > 0) {
    entries.push(
      {
        ...base,
        categoryId: p.earningCategoryId,
        amountMinor: p.employer.amountMinor,
        direction: 'income',
        note: opts.employerNote,
      },
      {
        ...base,
        categoryId: p.employer.investmentCategoryId,
        amountMinor: p.employer.amountMinor,
        direction: 'expense',
        note: opts.employerNote,
      },
    );
  }
  return entries;
}

