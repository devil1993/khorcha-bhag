/**
 * Layout chrome for the authenticated/offline app area: a sidebar on desktop
 * and a bottom tab bar on mobile. The landing page renders outside this shell.
 */
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ReceiptText,
  Tags,
  Users,
  Settings as SettingsIcon,
  Wallet,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/khorcha', label: 'Dashboard', icon: <LayoutDashboard size={20} />, end: true },
  { to: '/khorcha/expenses', label: 'Expenses', icon: <ReceiptText size={20} /> },
  { to: '/khorcha/categories', label: 'Categories', icon: <Tags size={20} /> },
  { to: '/bhag', label: 'Bhags', icon: <Users size={20} /> },
  { to: '/settings', label: 'Settings', icon: <SettingsIcon size={20} /> },
];

export function AppShell() {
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
          {NAV.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>
        <p className="mt-auto pt-6 text-xs text-ink/40">
          Offline mode · data stays on this device
        </p>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1 pb-24 md:pb-8">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-black/5 bg-white/95 backdrop-blur md:hidden">
        {NAV.map((item) => (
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
