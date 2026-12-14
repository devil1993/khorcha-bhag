/**
 * Backup reminder rules (ADR 0024). Pure: no DOM, no storage — the caller
 * passes in what it knows and gets a decision back.
 */
import type { EpochMs } from './types';

/** Remind the user to back up when the last backup is older than this. */
export const BACKUP_REMINDER_DAYS = 14;
/** "Remind me later" hides the reminder for this long. */
export const BACKUP_SNOOZE_DAYS = 3;

const DAY_MS = 86_400_000;

export interface BackupReminderInput {
  /** When the user last downloaded a full backup; absent = never. */
  lastBackupAt?: EpochMs;
  /** Hide the reminder until this time; absent = not snoozed. */
  snoozedUntil?: EpochMs;
  /** Whether there is anything worth backing up. */
  hasData: boolean;
  now: EpochMs;
  intervalDays?: number;
}

/** Whole days since `then` (0 for the same moment or the future). */
export function daysSince(then: EpochMs, now: EpochMs): number {
  return Math.max(0, Math.floor((now - then) / DAY_MS));
}

/**
 * Whether to show the backup reminder: there is data, the reminder isn't
 * snoozed, and there has never been a backup or the last one is at least
 * `intervalDays` old.
 */
export function isBackupDue({
  lastBackupAt,
  snoozedUntil,
  hasData,
  now,
  intervalDays = BACKUP_REMINDER_DAYS,
}: BackupReminderInput): boolean {
  if (!hasData) return false;
  if (snoozedUntil !== undefined && now < snoozedUntil) return false;
  if (lastBackupAt === undefined) return true;
  return now - lastBackupAt >= intervalDays * DAY_MS;
}

/** When a snooze started at `now` ends. */
export function snoozeUntil(now: EpochMs, days = BACKUP_SNOOZE_DAYS): EpochMs {
  return now + days * DAY_MS;
}
