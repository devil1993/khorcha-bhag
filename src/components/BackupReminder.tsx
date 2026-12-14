/**
 * Dashboard nudge to download a backup (ADR 0024). Shown when there is data
 * and the last backup is missing or old; "Remind me later" snoozes it.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HardDriveDownload } from 'lucide-react';
import { useAppStore } from '@/app/store';
import { isBackupDue, snoozeUntil } from '@/core/backup';
import { downloadFullBackup } from '@/lib/backup';
import { Button } from '@/components/ui';

export function BackupReminder({ now = Date.now() }: { now?: number }) {
  const { t, i18n } = useTranslation('settings');
  const provider = useAppStore((s) => s.provider);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const hasData = useAppStore(
    (s) => s.expenses.length > 0 || s.groupExpenses.length > 0,
  );
  const [failed, setFailed] = useState(false);

  const due = isBackupDue({
    lastBackupAt: settings.lastBackupAt,
    snoozedUntil: settings.backupReminderSnoozedUntil,
    hasData,
    now,
  });
  if (!due) return null;

  async function handleBackup() {
    try {
      if (!provider) throw new Error('no data provider');
      await downloadFullBackup(provider);
      await updateSettings({ lastBackupAt: Date.now() });
    } catch {
      setFailed(true);
    }
  }

  const message =
    settings.lastBackupAt === undefined
      ? t('backupReminder.never')
      : t('backupReminder.since', {
          date: new Date(settings.lastBackupAt).toLocaleDateString(i18n.language, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        });

  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-2xl border border-turmeric-400/40 bg-turmeric-50 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <HardDriveDownload size={20} className="mt-0.5 shrink-0 text-turmeric-600" />
        <div className="text-sm">
          <p className="font-semibold text-ink/80">{message}</p>
          <p className="text-ink/60">
            {failed ? t('export.backupError') : t('backupReminder.why')}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          variant="ghost"
          onClick={() =>
            void updateSettings({ backupReminderSnoozedUntil: snoozeUntil(Date.now()) })
          }
        >
          {t('backupReminder.later')}
        </Button>
        <Button onClick={() => void handleBackup()}>{t('backupReminder.backUp')}</Button>
      </div>
    </div>
  );
}
