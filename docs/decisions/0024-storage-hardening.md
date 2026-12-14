# 0024 — Storage hardening: persistent storage and backup reminders

- **Status:** Accepted
- **Date:** 2026-12-14
- **Type:** Architecture
- **Relates to:** 0002 (repository seam), 0003 (IndexedDB/Dexie), 0006 (online mode), 0009 (PWA)

## Context

All user data lives in IndexedDB (via Dexie, ADR 0003) on one device. That is
still the right store: it is fast, offline, and sits behind the `DataProvider`
seam, so sync can be added later (ADR 0006). The risk is losing it:

- Without `navigator.storage.persist()`, IndexedDB is *best-effort* storage and
  the browser may evict it when space runs low.
- Safari can clear script-written storage after 7 days without a visit unless
  the app is installed to the home screen.
- `exportAll()` already makes a full backup, but nothing reminds the user to
  take one, so most users never will.

## Options

1. **Replace the store** (e.g. a cloud database). Out of scope: the app is
   offline-first and has no backend; sync stays additive per ADR 0006.
2. **Harden what we have:** ask for persistent storage and nudge backups.
3. Do nothing.

## Decision

Option 2.

- **Persistent storage.** `src/lib/storage.ts` wraps `navigator.storage`
  (`getPersistenceState`, `requestPersistentStorage`), feature-detected and
  never throwing. The app asks once it is loaded *and* has at least one entry:
  Chromium decides silently, but Firefox shows a prompt, and asking a
  first-time visitor with no data would be noise. Settings gains a *Keep your
  data safe* card showing the state with a manual *Ask to keep my data* button.
- **Backup reminders.** `Settings.lastBackupAt` is written after a full JSON
  backup downloads (Settings or the reminder). A pure helper,
  `isBackupDue` in `core/backup.ts`, shows a dashboard reminder when there are
  entries and the last backup is missing or 14+ days old. *Remind me later*
  sets `Settings.backupReminderSnoozedUntil` (3 days). Both fields go through
  the `DataProvider` seam like other preferences.
- Restoring a backup restores the `lastBackupAt` stored in it (the time before
  that backup was taken), so a restore never makes the data look more recently
  backed up than it is.
- Automatic saving to a chosen file (File System Access API) is left out: it
  only works in desktop Chromium.

## Consequences

- Installed or regularly used PWAs keep their data; users see when they are not
  protected and are reminded to back up.
- The reminder interval and snooze are constants, not settings; they can be made
  configurable later if needed.
- Multi-device sync remains future work (issue #25, ADR 0006).
