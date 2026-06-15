/**
 * Pure data-shaping helpers for exporting to CSV/JSON. Kept free of DOM APIs so
 * they are trivially unit-testable; the actual file download lives in
 * {@link ../lib/download.ts}.
 */

/** Escape a single CSV field per RFC 4180 (quote if it contains , " or newline). */
export function csvEscape(value: unknown): string {
  const s = value == null ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Turn an array of flat records into a CSV string. Columns are derived from the
 * provided header order so output is stable and predictable.
 */
export function toCsv<T extends Record<string, unknown>>(
  rows: T[],
  headers: (keyof T)[],
): string {
  const headerLine = headers.map((h) => csvEscape(String(h))).join(',');
  const lines = rows.map((row) =>
    headers.map((h) => csvEscape(row[h])).join(','),
  );
  return [headerLine, ...lines].join('\r\n');
}

/** Pretty-printed, stable JSON for export files. */
export function toJson(data: unknown): string {
  return JSON.stringify(data, null, 2);
}
