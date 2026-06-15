/** Default settings and the starter categories seeded on first run. */
import { newId } from '@/core/id';
import type { Category, Settings } from '@/core/types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

/** A friendly starter set so the dashboards aren't empty on day one. */
export function starterCategories(now = Date.now()): Category[] {
  const base = [
    { name: 'Food & Drink', icon: 'utensils', color: '#ef5a48' },
    { name: 'Groceries', icon: 'shopping-basket', color: '#0d9488' },
    { name: 'Transport', icon: 'bus', color: '#f59e0b' },
    { name: 'Rent & Bills', icon: 'house', color: '#6366f1' },
    { name: 'Shopping', icon: 'shopping-bag', color: '#ec4899' },
    { name: 'Health', icon: 'heart-pulse', color: '#14b8a6' },
    { name: 'Entertainment', icon: 'clapperboard', color: '#8b5cf6' },
    { name: 'Other', icon: 'circle-dollar-sign', color: '#64748b' },
  ];
  return base.map((c) => ({
    id: newId(),
    name: c.name,
    icon: c.icon,
    color: c.color,
    createdAt: now,
    updatedAt: now,
  }));
}
