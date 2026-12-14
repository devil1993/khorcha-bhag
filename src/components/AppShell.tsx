/**
 * Layout chrome for the authenticated/offline app area: a sidebar on desktop
 * and a bottom tab bar on mobile. The landing page renders outside this shell.
 */
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageCircleQuestion,
  ReceiptText,
  Tags,
  Users,
  Settings as SettingsIcon,
  Wallet,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useState, type ReactNode } from 'react';
import { AboutModal } from '@/components/AboutModal';
import { APP_VERSION_LABEL } from '@/lib/appInfo';

interface NavItem {
  to: string;
  /** Key into the `common:nav` namespace. */
  labelKey: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

const NAV: Omit<NavItem, 'label'>[] = [
  { to: '/khorcha', labelKey: 'nav.dashboard', icon: <LayoutDashboard size={20} />, end: true },
  { to: '/khorcha/ask', labelKey: 'nav.ask', icon: <MessageCircleQuestion size={20} /> },
  { to: '/khorcha/expenses', labelKey: 'nav.expenses', icon: <ReceiptText size={20} /> },
  { to: '/khorcha/categories', labelKey: 'nav.categories', icon: <Tags size={20} /> },
  { to: '/bhag', labelKey: 'nav.bhags', icon: <Users size={20} /> },
  { to: '/settings', labelKey: 'nav.settings', icon: <SettingsIcon size={20} /> },
];

export function AppShell() {
  const { t } = useTranslation('common');
  const [aboutOpen, setAboutOpen] = useState(false);
  const items: NavItem[] = NAV.map((item) => ({ ...item, label: t(item.labelKey) }));
  return (
    <div className="min-h-screen md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-black/5 bg-white/70 p-5 md:flex">
        <NavLink to="/" className="mb-8 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white">
            <Wallet size={18} />
          </span>
          <span className="font-display text-xl font-bold text-brand-800">
            Khorcha-Bhag
          </span>
        </NavLink>
        <nav className="flex flex-col gap-1">
          {items.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>
        <div className="mt-auto space-y-2 pt-6">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="text-xs font-semibold text-ink/50 transition hover:text-brand-700"
          >
            {t('about:open')} · {APP_VERSION_LABEL}
          </button>
          <p className="text-xs text-ink/40">{t('shell.offlineNote')}</p>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1 pb-24 md:pb-8">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-black/5 bg-white/95 backdrop-blur md:hidden">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              clsx(
                'flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold',
                isActive ? 'text-brand-700' : 'text-ink/50',
              )
            }
          >
            {item.icon}
            {item.label}
          </NavLink>
        ))}
      </nav>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

function NavItem({ to, label, icon, end }: NavItem) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        clsx(
          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
          isActive
            ? 'bg-brand-50 text-brand-800'
            : 'text-ink/60 hover:bg-black/5',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}
