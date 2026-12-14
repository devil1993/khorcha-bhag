/**
 * Core domain types for Khorcha-Bhag.
 *
 * Money is always stored in integer **minor units** (e.g. paisa for INR,
 * cents for USD). This keeps split arithmetic exact — see {@link ./money.ts}
 * and {@link ./split.ts}. UI converts to/from major units at the boundary.
 */

export type ID = string;

/** ISO-4217-ish currency code. We do not enforce the full list. */
export type CurrencyCode = string;

/** Unix epoch milliseconds. Used for all timestamps so data is sortable & portable. */
export type EpochMs = number;

// ---------------------------------------------------------------------------
// Khorcha — personal spend tracker
// ---------------------------------------------------------------------------

/**
 * What flow a category belongs to (ADR 0017). Absent is treated as `'spend'`,
 * so every pre-existing category keeps its meaning with no migration.
 *  - `spend`      — money consumed (food, rent). Counted in spend totals.
 *  - `earning`    — money earned ("Aye": salary, gifts). Counted as income.
 *  - `investment` — capital moved in/out (mutual funds, stocks). Tracked as
 *                   net deployed and kept *out* of spend and earnings.
 *  - `tax`        — tax and other statutory deductions (income tax, TDS,
 *                   professional tax). Expense = tax paid, income = tax
 *                   refund. Reduces take-home earnings; never counted as
 *                   spend. See ADR 0019.
 *  - `transfer`   — money that only changes hands (loans given/taken,
 *                   repayments, moving money between own accounts). Counted
 *                   in no total. See ADR 0019.
 */
export type CategoryKind =
  | 'spend'
  | 'earning'
  | 'investment'
  | 'tax'
  | 'transfer';

/**
 * Direction of a Khorcha transaction (ADR 0017). Amounts are always stored
 * positive; the direction carries the sign. Absent is treated as `'expense'`.
 *  - `expense` — money out (a spend, an investment contribution).
 *  - `income`  — money in (salary, a refund, an investment liquidation).
 */
export type TransactionDirection = 'expense' | 'income';

export interface Category {
  id: ID;
  name: string;
  /** lucide-react icon name, e.g. "utensils". */
  icon: string;
  /** Tailwind-ish hex used for charts & chips. */
  color: string;
  /** Which flow this category belongs to. Absent → `'spend'`. See ADR 0017. */
  kind?: CategoryKind;
  /** Optional monthly budget in minor units. */
  budgetMinor?: number;
  /**
   * Optional per-month budget overrides, keyed by "YYYY-MM" → minor units.
   * Used only when the "Po - Switch" setting is on (see ADR 0015): a
   * multi-month budget is the sum of these per-month values (falling back to
   * {@link budgetMinor} for months without an explicit entry) instead of
   * `budgetMinor × months`. Purely additive — ignored when the switch is off.
   */
  monthlyBudgets?: Record<string, number>;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export interface Expense {
  id: ID;
  categoryId: ID;
  amountMinor: number;
  currency: CurrencyCode;
  /**
   * Money direction (ADR 0017). Absent → `'expense'`, so every pre-existing
   * row stays a spend. `amountMinor` is always positive regardless.
   */
  direction?: TransactionDirection;
  note: string;
  /** Date the spend happened (epoch ms, local midnight-ish). */
  date: EpochMs;
  /**
   * Links transactions that were created together, e.g. the lines of one
   * paycheck (ADR 0021). Absent for ordinary single entries.
   */
  groupId?: ID;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

// ---------------------------------------------------------------------------
// Khorcha-Bhag — group expense splitting
// ---------------------------------------------------------------------------

/**
 * A member of a Bhag. In offline mode these are local participants identified
 * by name. `email` and `userId` are carried so the same shape works online,
 * where a member maps to an authenticated account.
 */
export interface Member {
  id: ID;
  name: string;
  email?: string;
  /** Populated only in online mode (Firebase auth uid). */
  userId?: string;
}

export type SplitType = 'equal' | 'percentage' | 'share';

/**
 * Per-member participation in a group expense.
 *  - equal:      `value` is ignored; included members split evenly.
 *  - percentage: `value` is a percentage (0..100); included values sum to 100.
 *  - share:      `value` is an integer weight; cost is split by weight.
 */
export interface SplitParticipant {
  memberId: ID;
  included: boolean;
  value?: number;
}

export interface GroupExpense {
  id: ID;
  bhagId: ID;
  description: string;
  amountMinor: number;
  currency: CurrencyCode;
  /** Member who paid the bill. */
  paidBy: ID;
  date: EpochMs;
  splitType: SplitType;
  participants: SplitParticipant[];
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

/** A direct payment from one member to another to settle debts. */
export interface Settlement {
  id: ID;
  bhagId: ID;
  fromMemberId: ID;
  toMemberId: ID;
  amountMinor: number;
  currency: CurrencyCode;
  date: EpochMs;
  note?: string;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export interface Bhag {
  id: ID;
  name: string;
  description: string;
  currency: CurrencyCode;
  members: Member[];
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

// ---------------------------------------------------------------------------
// App-wide
// ---------------------------------------------------------------------------

export type AppMode = 'offline' | 'online';

/**
 * UI languages the app ships translations for. The default is English; the
 * initial value is detected from the browser. See ADR 0012.
 */
export type LanguageCode = 'en' | 'es' | 'de';

export interface Settings {
  id: 'singleton';
  defaultCurrency: CurrencyCode;
  /** Name shown as "you" in Bhag flows when offline. */
  displayName: string;
  mode: AppMode;
  /**
   * Chosen UI language. When unset, the app follows the browser's language
   * (falling back to English). Persisted here — through the DataProvider seam —
   * rather than in localStorage, so it travels with a backup and is ready for
   * online mode.
   */
  language?: LanguageCode;
  /**
   * Category ids the user has hidden from the dashboard's "by category" pie
   * chart. Persisted here — through the DataProvider seam — so the choice
   * survives reloads and travels with a backup. Absent/empty means show all.
   */
  hiddenChartCategoryIds?: ID[];
  /**
   * "Po - Switch" — when on, category budgets over a multi-month window are
   * computed from per-month values ({@link Category.monthlyBudgets}) rather
   * than a flat monthly budget × months. See ADR 0015. Off/absent = flat.
   */
  poSwitchEnabled?: boolean;
  /**
   * The last paycheck the user entered, used to pre-fill the next one
   * ("repeat last paycheck"). Stored here, through the DataProvider seam, so it
   * travels with a backup. See ADR 0021.
   */
  paycheckTemplate?: PaycheckTemplate;
  /**
   * Optional cash and bank savings the user had when they started tracking.
   * Lets the dashboard show a negative Left over as savings drawn on, with
   * what remains. Absent = not set; the dashboard is unchanged. See ADR 0023.
   */
  openingBalance?: OpeningBalance;
  /**
   * When the user last downloaded a full backup. Drives the backup reminder
   * (ADR 0024). Absent = never backed up on this device.
   */
  lastBackupAt?: EpochMs;
  /** The backup reminder is hidden until this time ("Remind me later"). */
  backupReminderSnoozedUntil?: EpochMs;
  /**
   * On-device AI models the user chose to download for Ask (ADR 0026), so
   * they start again from the browser cache next time. Absent = none.
   */
  askModels?: ('embedder' | 'llm')[];
  onboardedAt?: EpochMs;
}

/** Savings on a given day: a positive amount in minor units, from local midnight. */
export interface OpeningBalance {
  amountMinor: number;
  date: EpochMs;
}

/** One deduction line on a paycheck: tax, an investment or another deduction. */
export interface PaycheckDeduction {
  /** A tax-, investment- or spend-kind category. */
  categoryId: ID;
  amountMinor: number;
  note: string;
}

/**
 * A paycheck as entered in the Paycheck form (ADR 0021): gross pay into an
 * earning category, deductions taken from it, and an optional employer
 * contribution that is both earned and invested.
 */
export interface PaycheckTemplate {
  earningCategoryId: ID;
  grossMinor: number;
  note: string;
  deductions: PaycheckDeduction[];
  employer?: {
    amountMinor: number;
    investmentCategoryId: ID;
  };
}
