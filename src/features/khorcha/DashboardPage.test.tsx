import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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
  {
    id: 'salary',
    name: 'Salary',
    icon: 'banknote',
    color: '#10b981',
    kind: 'earning',
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'tax',
    name: 'Income tax',
    icon: 'tag',
    color: '#dc4332',
    kind: 'tax',
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'loan',
    name: 'Loans',
    icon: 'tag',
    color: '#64748b',
    kind: 'transfer',
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'funds',
    name: 'Funds',
    icon: 'piggy-bank',
    color: '#6366f1',
    kind: 'investment',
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
function seed(expenses: Expense[], settings: Partial<Settings> = {}) {
  useAppStore.setState({
    ready: true,
    settings: { ...SETTINGS, ...settings },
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

    // The "Spent" stat card label renders…
    expect(await screen.findByText(/^spent$/i)).toBeInTheDocument();
    // …and the formatted total (250 + 150 = 400) appears somewhere on screen.
    expect(screen.getAllByText(/400\.00/).length).toBeGreaterThan(0);
  });

  it('leaves hidden categories out of the spend figures and says so', async () => {
    seed(
      [
        expense({ categoryId: 'food', amountMinor: 25_000, note: 'Lunch' }),
        expense({ categoryId: 'travel', amountMinor: 90_000, note: 'Flight' }),
      ],
      { hiddenChartCategoryIds: ['travel'] },
    );
    renderDashboard();

    // Spent is only the visible food spend (250)…
    const totalCard = (await screen.findByText(/^spent$/i)).parentElement!;
    expect(totalCard).toHaveTextContent('₹250.00');
    expect(totalCard).not.toHaveTextContent('₹1,150.00');
    // …with a note for the hidden 900.
    expect(
      screen.getByText(/excludes ₹900\.00 in hidden categories/i),
    ).toBeInTheDocument();
    // Top category is the top *visible* one.
    expect(screen.getAllByText('Food & Drink').length).toBeGreaterThan(0);
  });

  it('shows Left over as earned − spent − invested', async () => {
    seed([
      expense({ categoryId: 'salary', amountMinor: 100_000, direction: 'income' }),
      expense({ categoryId: 'food', amountMinor: 30_000 }),
      expense({ categoryId: 'funds', amountMinor: 50_000 }),
    ]);
    renderDashboard();

    expect(await screen.findByText(/left over/i)).toBeInTheDocument();
    // 1000 − 300 − 500 = 200
    expect(screen.getByText('₹200.00')).toBeInTheDocument();
    expect(screen.queryByText(/^net$/i)).not.toBeInTheDocument();
  });

  it('marks money coming in with a + in the recent list', async () => {
    seed([
      expense({ categoryId: 'food', amountMinor: 1_234, note: 'Refund', direction: 'income' }),
      expense({ categoryId: 'food', amountMinor: 5_678, note: 'Dinner' }),
    ]);
    renderDashboard();

    expect(await screen.findByText('+₹12.34')).toBeInTheDocument();
    expect(screen.queryByText('+₹56.78')).not.toBeInTheDocument();
  });

  it('takes tax off Earned and keeps tax and transfers out of spend', async () => {
    seed([
      expense({ categoryId: 'salary', amountMinor: 400_000, direction: 'income' }),
      expense({ categoryId: 'tax', amountMinor: 80_000 }),
      expense({ categoryId: 'food', amountMinor: 30_000 }),
      expense({ categoryId: 'loan', amountMinor: 100_000, direction: 'income' }),
    ]);
    renderDashboard();

    const earnedCard = (await screen.findByText(/^take-home$/i)).parentElement!;
    expect(earnedCard).toHaveTextContent('₹3,200.00');
    expect(earnedCard).toHaveTextContent(/after ₹800\.00 tax/i);

    const totalCard = screen.getByText(/^spent$/i).parentElement!;
    expect(totalCard).toHaveTextContent('₹300.00');

    // Left over = 3200 − 300 − 0; the borrowed 1000 is ignored.
    const leftCard = screen.getByText(/left over/i).parentElement!;
    expect(leftCard).toHaveTextContent('₹2,900.00');
  });

  it('shows overall budget progress on the Spent card', async () => {
    useAppStore.setState({
      ready: true,
      settings: SETTINGS,
      categories: CATEGORIES.map((c) =>
        c.id === 'food' ? { ...c, budgetMinor: 100_000 } : c,
      ),
      expenses: [
        expense({ categoryId: 'food', amountMinor: 25_000 }),
        expense({ categoryId: 'travel', amountMinor: 90_000 }), // unbudgeted
      ],
    });
    renderDashboard();

    const bar = await screen.findByRole('progressbar', { name: /budget used/i });
    expect(bar).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText(/25% of ₹1,000\.00 budget/i)).toBeInTheDocument();
  });

  it('flags spending over budget', async () => {
    useAppStore.setState({
      ready: true,
      settings: SETTINGS,
      categories: CATEGORIES.map((c) =>
        c.id === 'food' ? { ...c, budgetMinor: 10_000 } : c,
      ),
      expenses: [expense({ categoryId: 'food', amountMinor: 25_000 })],
    });
    renderDashboard();

    expect(
      await screen.findByText(/₹150\.00 over the ₹100\.00 budget/i),
    ).toBeInTheDocument();
  });

  it('shows Invested with money put in and taken out, and explains a negative Left over', async () => {
    seed([
      expense({ categoryId: 'salary', amountMinor: 100_000, direction: 'income' }),
      expense({ categoryId: 'funds', amountMinor: 150_000 }),
      expense({ categoryId: 'funds', amountMinor: 20_000, direction: 'income' }),
    ]);
    renderDashboard();

    const investedCard = (await screen.findByText(/^invested$/i)).parentElement!;
    expect(investedCard).toHaveTextContent('₹1,300.00');
    expect(investedCard).toHaveTextContent('₹1,500.00 put in · ₹200.00 taken out');

    const leftCard = screen.getByText(/left over/i).parentElement!;
    expect(leftCard).toHaveTextContent('-₹300.00');
    expect(leftCard).toHaveTextContent(/savings you already had/i);
  });

  it('with an opening balance, shows savings drawn on and what remains', async () => {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    seed(
      [
        expense({ categoryId: 'salary', amountMinor: 100_000, direction: 'income' }),
        expense({ categoryId: 'funds', amountMinor: 130_000 }),
        // Before the opening date: already part of the opening amount.
        expense({ categoryId: 'food', amountMinor: 50_000, date: start.getTime() - 86_400_000 }),
      ],
      { openingBalance: { amountMinor: 1_000_000, date: start.getTime() } },
    );
    renderDashboard();

    const leftCard = (await screen.findByText(/left over/i)).parentElement!;
    expect(leftCard).toHaveTextContent('-₹300.00');
    expect(leftCard).toHaveTextContent('Drew ₹300.00 from your savings.');
    expect(leftCard).toHaveTextContent('Savings: ₹9,700.00');
    expect(leftCard).toHaveTextContent(/started with ₹10,000.00/);
    expect(leftCard).not.toHaveTextContent(/savings you already had/i);
  });

  it('shows no savings line without an opening balance', async () => {
    seed([expense({ categoryId: 'salary', amountMinor: 100_000, direction: 'income' })]);
    renderDashboard();
    const leftCard = (await screen.findByText(/left over/i)).parentElement!;
    expect(leftCard).not.toHaveTextContent(/savings:/i);
  });

  describe('month picker and comparison', () => {
    afterEach(() => vi.useRealTimers());

    function at(iso: string) {
      return new Date(iso).getTime();
    }

    it('compares this month with the same point last month', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(at('2026-12-15T12:00:00'));
      seed([
        expense({ categoryId: 'food', amountMinor: 30_000, date: at('2026-12-10T10:00:00') }),
        expense({ categoryId: 'food', amountMinor: 20_000, date: at('2026-11-10T10:00:00') }),
        // After the 15th last month: outside the like-for-like window.
        expense({ categoryId: 'food', amountMinor: 99_000, date: at('2026-11-20T10:00:00') }),
      ]);
      renderDashboard();

      expect(
        await screen.findByText(/50% more than by this day in Nov 2026/i),
      ).toBeInTheDocument();
    });

    it('steps back to last month and compares the whole months', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(at('2026-12-15T12:00:00'));
      seed([
        expense({ categoryId: 'food', amountMinor: 30_000, date: at('2026-11-20T10:00:00') }),
        expense({ categoryId: 'food', amountMinor: 60_000, date: at('2026-10-05T10:00:00') }),
      ]);
      renderDashboard();

      fireEvent.click(await screen.findByRole('button', { name: /previous month/i }));
      expect(screen.getByRole('button', { name: /last month/i })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      const spentCard = screen.getByText(/^spent$/i).parentElement!;
      expect(spentCard).toHaveTextContent('₹300.00');
      expect(spentCard).toHaveTextContent(/50% less than Oct 2026/i);
      expect(screen.getByRole('button', { name: /next month/i })).toBeEnabled();
    });

    it('cannot step past the current month', async () => {
      seed([expense({ categoryId: 'food', amountMinor: 1_000 })]);
      renderDashboard();
      expect(await screen.findByRole('button', { name: /next month/i })).toBeDisabled();
    });
  });
});
