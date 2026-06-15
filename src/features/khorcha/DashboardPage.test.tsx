import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAppStore } from '@/app/store';
import { DashboardPage } from './DashboardPage';
import type { Category, Expense, Settings } from '@/core/types';

const SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

const CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'Food & Drink',
    icon: 'utensils',
    color: '#ef5a48',
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'travel',
    name: 'Transport',
    icon: 'bus',
    color: '#f59e0b',
    createdAt: 0,
    updatedAt: 0,
  },
];

function expense(partial: Partial<Expense> & Pick<Expense, 'amountMinor'>): Expense {
  return {
    id: Math.random().toString(36).slice(2),
    categoryId: 'food',
    currency: 'INR',
    note: '',
    // Default to "now" so it lands inside the default "This month" range.
    date: Date.now(),
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

/** Seed store state directly — pages only read slices, never bootstrap here. */
function seed(expenses: Expense[]) {
  useAppStore.setState({
    ready: true,
    settings: SETTINGS,
    categories: CATEGORIES,
    expenses,
  });
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );
}

describe('DashboardPage', () => {
  it('shows the empty state when there are no expenses', async () => {
    seed([]);
    renderDashboard();
    expect(await screen.findByText(/no khorcha yet/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /add your first expense/i }),
    ).toBeInTheDocument();
  });

  it('renders a summary total when expenses exist', async () => {
    seed([
      expense({ categoryId: 'food', amountMinor: 25_000, note: 'Lunch' }),
      expense({ categoryId: 'travel', amountMinor: 15_000, note: 'Cab' }),
    ]);
    renderDashboard();

    // The "Total spent" stat card label renders…
    expect(await screen.findByText(/total spent/i)).toBeInTheDocument();
    // …and the formatted total (250 + 150 = 400) appears somewhere on screen.
    expect(screen.getAllByText(/400\.00/).length).toBeGreaterThan(0);
  });
});
