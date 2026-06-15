/**
 * Money helpers. All domain amounts are integer **minor units**; we only ever
 * touch floating point at the parse/format boundary here.
 */

const MINOR_PER_MAJOR = 100;

/** Parse a user-entered major-unit string/number into integer minor units. */
export function toMinor(major: number | string): number {
  const n = typeof major === 'string' ? Number(major.replace(/,/g, '')) : major;
  if (!Number.isFinite(n)) return 0;
  // Round to avoid 19.99 * 100 = 1998.9999...
  return Math.round(n * MINOR_PER_MAJOR);
}

/** Convert integer minor units back to a major-unit number. */
export function toMajor(minor: number): number {
  return minor / MINOR_PER_MAJOR;
}

/**
 * Format minor units as a localized currency string.
 * Falls back gracefully if the runtime lacks the requested currency.
 */
export function formatMoney(
  minor: number,
  currency = 'INR',
  locale = 'en-IN',
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(toMajor(minor));
  } catch {
    return `${currency} ${toMajor(minor).toFixed(2)}`;
  }
}

/** Format without the currency symbol — handy for inputs and compact tables. */
export function formatAmount(minor: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toMajor(minor));
}
