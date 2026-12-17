import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n/config';
import { useDataProvider } from '@/data/DataProviderContext';
import { useAppStore } from '@/app/store';
import { AppShell } from '@/components/AppShell';
import { LandingPage } from '@/features/landing/LandingPage';
import { DashboardPage } from '@/features/khorcha/DashboardPage';
import { ExpensesPage } from '@/features/khorcha/ExpensesPage';
import { CategoriesPage } from '@/features/khorcha/CategoriesPage';
import { BhagListPage } from '@/features/bhag/BhagListPage';
import { BhagDetailPage } from '@/features/bhag/BhagDetailPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { GuidePage } from '@/features/settings/GuidePage';
import { AskPage } from '@/features/ask/AskPage';
import { Wallet } from 'lucide-react';
import { requestPersistentStorage } from '@/lib/storage';
import { PREVIEW_LABEL } from '@/lib/appInfo';

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-parchment">
      <div className="flex flex-col items-center gap-3 text-brand-700">
        <span className="grid h-14 w-14 animate-pulse place-items-center rounded-2xl bg-brand-700 text-white">
          <Wallet size={26} />
        </span>
        <p className="font-display text-lg font-semibold">Khorcha-Bhag</p>
      </div>
    </div>
  );
}

export function App() {
  const provider = useDataProvider();
  const { t } = useTranslation('common');
  const bootstrap = useAppStore((s) => s.bootstrap);
  const ready = useAppStore((s) => s.ready);
  const language = useAppStore((s) => s.settings.language);
  const hasEntries = useAppStore(
    (s) => s.expenses.length > 0 || s.groupExpenses.length > 0,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    bootstrap(provider).catch((e) => setError(String(e)));
  }, [bootstrap, provider]);

  // Ask the browser to keep our IndexedDB data once there is something worth
  // keeping (ADR 0024). Waiting for data avoids a Firefox prompt on first visit.
  useEffect(() => {
    if (ready && hasEntries) void requestPersistentStorage();
  }, [ready, hasEntries]);

  // The browser supplies the first guess; once a preference is loaded (or the
  // user changes it in Settings) it becomes authoritative. See ADR 0012.
  useEffect(() => {
    if (language && i18n.language !== language) {
      void i18n.changeLanguage(language);
    }
  }, [language]);

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <h1 className="text-xl font-bold text-terracotta-600">
            {t('app.somethingWentWrong')}
          </h1>
          <p className="mt-2 text-sm text-ink/60">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) return <Splash />;

  return (
    <>
      {PREVIEW_LABEL && (
        <div
          role="note"
          className="bg-turmeric-400 px-4 py-1.5 text-center text-xs font-semibold text-ink"
        >
          {t('app.previewBanner', { label: PREVIEW_LABEL })}
        </div>
      )}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<AppShell />}>
          <Route path="/khorcha" element={<DashboardPage />} />
          <Route path="/khorcha/expenses" element={<ExpensesPage />} />
          <Route path="/khorcha/categories" element={<CategoriesPage />} />
          <Route path="/khorcha/ask" element={<AskPage />} />
          <Route path="/bhag" element={<BhagListPage />} />
          <Route path="/bhag/:bhagId" element={<BhagDetailPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/guide" element={<GuidePage />} />
        </Route>
      </Routes>
    </>
  );
}
