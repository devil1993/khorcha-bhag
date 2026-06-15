import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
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
import { Wallet } from 'lucide-react';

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
  const bootstrap = useAppStore((s) => s.bootstrap);
  const ready = useAppStore((s) => s.ready);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    bootstrap(provider).catch((e) => setError(String(e)));
  }, [bootstrap, provider]);

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <h1 className="text-xl font-bold text-terracotta-600">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-ink/60">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) return <Splash />;

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<AppShell />}>
        <Route path="/khorcha" element={<DashboardPage />} />
        <Route path="/khorcha/expenses" element={<ExpensesPage />} />
        <Route path="/khorcha/categories" element={<CategoriesPage />} />
        <Route path="/bhag" element={<BhagListPage />} />
        <Route path="/bhag/:bhagId" element={<BhagDetailPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
