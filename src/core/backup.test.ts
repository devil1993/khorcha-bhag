import { describe, it, expect } from 'vitest';
import {
  BACKUP_REMINDER_DAYS,
  BACKUP_SNOOZE_DAYS,
  daysSince,
  isBackupDue,
  snoozeUntil,
} from './backup';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 14, 12);

describe('isBackupDue', () => {
  it('is never due without data', () => {
    expect(isBackupDue({ hasData: false, now: NOW })).toBe(false);
  });

  it('is due when there has never been a backup', () => {
    expect(isBackupDue({ hasData: true, now: NOW })).toBe(true);
  });

  it('is not due for a recent backup', () => {
    const lastBackupAt = NOW - (BACKUP_REMINDER_DAYS - 1) * DAY;
    expect(isBackupDue({ hasData: true, now: NOW, lastBackupAt })).toBe(false);
  });

  it('is due once the interval has passed (inclusive)', () => {
    const lastBackupAt = NOW - BACKUP_REMINDER_DAYS * DAY;
    expect(isBackupDue({ hasData: true, now: NOW, lastBackupAt })).toBe(true);
  });

  it('honours a custom interval', () => {
    const lastBackupAt = NOW - 8 * DAY;
    expect(isBackupDue({ hasData: true, now: NOW, lastBackupAt, intervalDays: 7 })).toBe(true);
    expect(isBackupDue({ hasData: true, now: NOW, lastBackupAt, intervalDays: 30 })).toBe(false);
  });

  it('stays hidden while snoozed, then returns', () => {
    const snoozedUntil = snoozeUntil(NOW);
    expect(isBackupDue({ hasData: true, now: NOW, snoozedUntil })).toBe(false);
    expect(
      isBackupDue({ hasData: true, now: snoozedUntil, snoozedUntil }),
    ).toBe(true);
  });

  it('a backup in the future (clock skew) is not due', () => {
    expect(isBackupDue({ hasData: true, now: NOW, lastBackupAt: NOW + DAY })).toBe(false);
  });
});

describe('daysSince / snoozeUntil', () => {
  it('counts whole days and never goes negative', () => {
    expect(daysSince(NOW - 3.5 * DAY, NOW)).toBe(3);
    expect(daysSince(NOW + DAY, NOW)).toBe(0);
  });

  it('snoozes for the default number of days', () => {
    expect(snoozeUntil(NOW)).toBe(NOW + BACKUP_SNOOZE_DAYS * DAY);
  });
});
