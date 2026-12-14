/**
 * "Keep your data safe" (ADR 0024): whether the browser has agreed to keep the
 * app's data, a button to ask, and when the last full backup was taken.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { useAppStore } from '@/app/store';
import { Button, Card } from '@/components/ui';
import {
  getPersistenceState,
  requestPersistentStorage,
  type PersistenceState,
} from '@/lib/storage';

export function DataSafetyCard() {
  const { t, i18n } = useTranslation('settings');
  const lastBackupAt = useAppStore((s) => s.settings.lastBackupAt);
  const [state, setState] = useState<PersistenceState | null>(null);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    let alive = true;
    void getPersistenceState().then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function handleProtect() {
    setState(await requestPersistentStorage());
    setAsked(true);
  }

  const lastBackup =
    lastBackupAt === undefined
      ? t('safety.lastBackupNever')
      : t('safety.lastBackup', {
          date: new Date(lastBackupAt).toLocaleDateString(i18n.language, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        });

  return (
    <Card className="space-y-3" data-testid="data-safety">
      <div>
        <h2 className="text-lg">{t('safety.title')}</h2>
        <p className="mt-0.5 text-sm text-ink/60">{t('safety.description')}</p>
      </div>

      {state && (
        <div className="flex flex-col gap-2 rounded-xl border border-black/5 bg-parchment/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2 text-sm">
            {state === 'persisted' ? (
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-600" />
            ) : state === 'not-persisted' ? (
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-terracotta-600" />
            ) : (
              <ShieldQuestion size={18} className="mt-0.5 shrink-0 text-ink/50" />
            )}
            <div>
              <p className="font-semibold text-ink/80">
                {t(`safety.storage.${state}`)}
              </p>
              {state === 'not-persisted' && (
                <p className="text-ink/60">
                  {asked ? t('safety.storage.denied') : t('safety.storage.hint')}
                </p>
              )}
              {state === 'unsupported' && (
                <p className="text-ink/60">{t('safety.storage.unsupportedHint')}</p>
              )}
            </div>
          </div>
          {state === 'not-persisted' && (
            <Button
              variant="secondary"
              className="shrink-0"
              onClick={() => void handleProtect()}
            >
              {t('safety.storage.protect')}
            </Button>
          )}
        </div>
      )}

      <p className="text-sm text-ink/70">{lastBackup}</p>
    </Card>
  );
}
