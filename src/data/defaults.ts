/** Default settings and the starter categories seeded on first run. */
import { newId } from '@/core/id';
import type { Category, Settings } from '@/core/types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

/**
 * A friendly starter set so the dashboards aren't empty on day one. Includes a
 * couple of non-spend buckets — an earning ("Aye") and an investment — so the
 * income/investment flows (ADR 0017) are discoverable from first run.
 */
export function starterCategories(now = Date.now()): Category[] {
  const base: Array<{
    name: string;
    icon: string;
    color: string;
    kind: NonNullable<Category['kind']>;
  }> = [
    { name: 'Food & Drink', icon: 'utensils', color: '#ef5a48', kind: 'spend' },
    { name: 'Groceries', icon: 'shopping-basket', color: '#0d9488', kind: 'spend' },
    { name: 'Transport', icon: 'bus', color: '#f59e0b', kind: 'spend' },
    { name: 'Rent & Bills', icon: 'house', color: '#6366f1', kind: 'spend' },
    { name: 'Shopping', icon: 'shopping-bag', color: '#ec4899', kind: 'spend' },
    { name: 'Health', icon: 'heart-pulse', color: '#14b8a6', kind: 'spend' },
    { name: 'Entertainment', icon: 'clapperboard', color: '#8b5cf6', kind: 'spend' },
    { name: 'Other', icon: 'circle-dollar-sign', color: '#64748b', kind: 'spend' },
    { name: 'Salary', icon: 'circle-dollar-sign', color: '#0f766e', kind: 'earning' },
    { name: 'Investments', icon: 'piggy-bank', color: '#0ea5e9', kind: 'investment' },
  ];
  return base.map((c) => ({
    id: newId(),
    name: c.name,
    icon: c.icon,
    color: c.color,
    kind: c.kind,
    createdAt: now,
    updatedAt: now,
  }));
}
