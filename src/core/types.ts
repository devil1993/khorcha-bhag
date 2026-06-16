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

export interface Category {
  id: ID;
  name: string;
  /** lucide-react icon name, e.g. "utensils". */
  icon: string;
  /** Tailwind-ish hex used for charts & chips. */
  color: string;
  /** Optional monthly budget in minor units. */
  budgetMinor?: number;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export interface Expense {
  id: ID;
  categoryId: ID;
  amountMinor: number;
  currency: CurrencyCode;
  note: string;
  /** Date the spend happened (epoch ms, local midnight-ish). */
  date: EpochMs;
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
  onboardedAt?: EpochMs;
}
