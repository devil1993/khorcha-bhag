/**
 * Pure, DOM-free builders that shape store data into export payloads (CSV rows
 * and JSON reports). Kept side-effect free so they are trivially unit-testable;
 * the actual serialization + download lives in {@link @/core/export} and
 * {@link @/lib/download}.
 */
import { computeBalances, simplifyDebts } from '@/core/balances';
import { toMajor } from '@/core/money';
import type {
  Bhag,
  Category,
  CurrencyCode,
  EpochMs,
  Expense,
  GroupExpense,
  ID,
  Settlement,
} from '@/core/types';

/** yyyy-mm-dd from an epoch-ms timestamp, in UTC for stable, portable output. */
function isoDate(epochMs: EpochMs): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Personal expenses → CSV
// ---------------------------------------------------------------------------

export interface ExpenseCsvRow extends Record<string, unknown> {
  date: string;
  category: string;
  amount: number;
  currency: CurrencyCode;
  note: string;
}

export const EXPENSE_CSV_HEADERS: (keyof ExpenseCsvRow)[] = [
  'date',
  'category',
  'amount',
  'currency',
  'note',
];

/**
 * Flatten personal expenses for CSV export. Amounts are converted to major
 * units and category ids resolved to names (falling back to the id, then
 * 'Unknown') so the spreadsheet is human-readable.
 */
export function expensesToCsvRows(
  expenses: Expense[],
  categories: Category[],
): ExpenseCsvRow[] {
  const nameById = new Map<ID, string>(categories.map((c) => [c.id, c.name]));
  return expenses.map((e) => ({
    date: isoDate(e.date),
    category: nameById.get(e.categoryId) ?? e.categoryId ?? 'Unknown',
    amount: toMajor(e.amountMinor),
    currency: e.currency,
    note: e.note,
  }));
}

// ---------------------------------------------------------------------------
// Bhag report → CSV
// ---------------------------------------------------------------------------

export interface BhagExpenseCsvRow extends Record<string, unknown> {
  date: string;
  description: string;
  paidBy: string;
  amount: number;
  currency: CurrencyCode;
  splitType: string;
}

export const BHAG_EXPENSE_CSV_HEADERS: (keyof BhagExpenseCsvRow)[] = [
  'date',
  'description',
  'paidBy',
  'amount',
  'currency',
  'splitType',
];

/** Build a name resolver for a bhag's members, defensive against unknown ids. */
function memberNameResolver(bhag: Bhag): (id: ID) => string {
  const nameById = new Map<ID, string>(bhag.members.map((m) => [m.id, m.name]));
  return (id: ID) => nameById.get(id) ?? id ?? 'Unknown';
}

/**
 * Flatten a single bhag's group expenses for CSV export. Settlements are passed
 * for signature symmetry with {@link bhagReportJson} (the CSV lists expenses).
 */
export function bhagReportToCsvRows(
  bhag: Bhag,
  groupExpenses: GroupExpense[],
  _settlements: Settlement[],
): BhagExpenseCsvRow[] {
  void _settlements;
  const resolveName = memberNameResolver(bhag);
  return groupExpenses
    .filter((e) => e.bhagId === bhag.id)
    .map((e) => ({
      date: isoDate(e.date),
      description: e.description,
      paidBy: resolveName(e.paidBy),
      amount: toMajor(e.amountMinor),
      currency: e.currency,
      splitType: e.splitType,
    }));
}

// ---------------------------------------------------------------------------
// Bhag report → structured JSON
// ---------------------------------------------------------------------------

export interface BhagReportBalance {
  memberId: ID;
  memberName: string;
  balanceMinor: number;
  balance: number;
}

export interface BhagReportDebt {
  fromMemberId: ID;
  fromMemberName: string;
  toMemberId: ID;
  toMemberName: string;
  amountMinor: number;
  amount: number;
}

export interface BhagReport {
  bhag: Bhag;
  generatedAt: EpochMs;
  expenses: GroupExpense[];
  settlements: Settlement[];
  balances: BhagReportBalance[];
  simplifiedDebts: BhagReportDebt[];
}

/**
 * Produce a self-contained JSON report for one bhag: its scoped expenses and
 * settlements, the final net balance per member, and the simplified
 * "who-pays-whom" list. Member names are resolved for readability; balances
 * always net to zero (see {@link computeBalances}).
 */
export function bhagReportJson(
  bhag: Bhag,
  groupExpenses: GroupExpense[],
  settlements: Settlement[],
): BhagReport {
  const resolveName = memberNameResolver(bhag);
  const memberIds = bhag.members.map((m) => m.id);

  const expenses = groupExpenses.filter((e) => e.bhagId === bhag.id);
  const scopedSettlements = settlements.filter((s) => s.bhagId === bhag.id);

  const rawBalances = computeBalances(memberIds, expenses, scopedSettlements);
  const balances: BhagReportBalance[] = rawBalances.map((b) => ({
    memberId: b.memberId,
    memberName: resolveName(b.memberId),
    balanceMinor: b.balanceMinor,
    balance: toMajor(b.balanceMinor),
  }));

  const simplifiedDebts: BhagReportDebt[] = simplifyDebts(rawBalances).map(
    (d) => ({
      fromMemberId: d.fromMemberId,
      fromMemberName: resolveName(d.fromMemberId),
      toMemberId: d.toMemberId,
      toMemberName: resolveName(d.toMemberId),
      amountMinor: d.amountMinor,
      amount: toMajor(d.amountMinor),
    }),
  );

  return {
    bhag,
    generatedAt: Date.now(),
    expenses,
    settlements: scopedSettlements,
    balances,
    simplifiedDebts,
  };
}
