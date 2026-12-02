import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useAppStore } from '@/app/store';
import { monthKeyOf } from '@/core/analytics';
import { CategoriesPage } from './CategoriesPage';
import type { Category, Expense, Settings } from '@/core/types';

const SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

function cat(id: string, name: string, extra: Partial<Category> = {}): Category {
  return { id, name, icon: 'tag', color: '#0d9488', createdAt: 0, updatedAt: 0, ...extra };
}

function expense(
  categoryId: string,
  amountMinor: number,
  extra: Partial<Expense> = {},
): Expense {
  return {
    id: Math.random().toString(36).slice(2),
    categoryId,
    amountMinor,
    currency: 'INR',
    note: '',
    date: Date.now(),
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  };
}

function setup({
  categories = [] as Category[],
  expenses = [] as Expense[],
  settings = {} as Partial<Settings>,
} = {}) {
  const addCategory = vi.fn(async (c: object) => ({ ...c, id: 'new', createdAt: 0, updatedAt: 0 }));
  const updateCategory = vi.fn(async () => {});
  const deleteCategory = vi.fn(async () => {});
  useAppStore.setState({
    ready: true,
    settings: { ...SETTINGS, ...settings },
    categories,
    expenses,
    addCategory: addCategory as never,
    updateCategory,
    deleteCategory,
  });
  render(<CategoriesPage />);
  return { addCategory, updateCategory, deleteCategory };
}

/** The card for a category, found via its edit button. */
function card(name: string): HTMLElement {
  return screen.getByRole('button', { name: `Edit ${name}` }).closest('.card') as HTMLElement;
}

describe('CategoriesPage', () => {
  it('shows the empty state with no categories', () => {
    setup();
    expect(screen.getByText(/no categories yet/i)).toBeInTheDocument();
  });

  it('frames each card total by its kind and nets money in and out', () => {
    setup({
      categories: [
        cat('food', 'Food'),
        cat('salary', 'Salary', { kind: 'earning' }),
        cat('funds', 'Funds', { kind: 'investment' }),
        cat('tax', 'Income tax', { kind: 'tax' }),
        cat('loan', 'Loans', { kind: 'transfer' }),
      ],
      expenses: [
        expense('food', 50_000),
        expense('food', 10_000, { direction: 'income' }), // refund
        expense('salary', 400_000, { direction: 'income' }),
        expense('funds', 100_000),
        expense('funds', 30_000, { direction: 'income' }),
        expense('tax', 60_000),
        expense('loan', 20_000, { direction: 'income' }),
      ],
    });

    expect(card('Food')).toHaveTextContent('₹400.00 total');
    expect(card('Salary')).toHaveTextContent('₹4,000.00 earned');
    expect(card('Funds')).toHaveTextContent('₹700.00 net invested');
    expect(card('Income tax')).toHaveTextContent('₹600.00 tax paid');
    expect(card('Loans')).toHaveTextContent('₹200.00 net in');
    // Non-spend kinds get a chip; spend does not.
    expect(within(card('Salary')).getByText('Earnings')).toBeInTheDocument();
    expect(within(card('Food')).queryByText('Spend')).not.toBeInTheDocument();
  });

  it('shows budget progress and flags a category over budget', () => {
    setup({
      categories: [
        cat('food', 'Food', { budgetMinor: 100_000 }),
        cat('fun', 'Fun', { budgetMinor: 100_000 }),
      ],
      expenses: [expense('food', 50_000), expense('fun', 150_000)],
    });

    expect(screen.getByRole('progressbar', { name: /food budget used/i })).toHaveAttribute(
      'aria-valuenow',
      '50',
    );
    expect(card('Food')).toHaveTextContent('50%');
    expect(card('Food')).not.toHaveTextContent(/over budget/i);
    expect(screen.getByRole('progressbar', { name: /fun budget used/i })).toHaveAttribute(
      'aria-valuenow',
      '100',
    );
    expect(card('Fun')).toHaveTextContent(/150% · over budget/);
  });

  it('scales the budget with the chosen window', () => {
    setup({
      categories: [cat('food', 'Food', { budgetMinor: 100_000 })],
      expenses: [expense('food', 150_000)],
    });
    fireEvent.click(screen.getByRole('button', { name: '3 months' }));
    expect(card('Food')).toHaveTextContent('₹1,500.00 / ₹3,000.00');
    expect(card('Food')).toHaveTextContent('Last 3 months');
  });

  it('hides the budget window picker until a budget exists', () => {
    setup({ categories: [cat('food', 'Food')] });
    expect(screen.queryByText(/budget window/i)).not.toBeInTheDocument();
  });

  it('creates a category with a kind and budget in minor units', async () => {
    const { addCategory } = setup();
    fireEvent.click(screen.getAllByRole('button', { name: /new category/i })[0]!);
    const dialog = screen.getByRole('dialog', { name: /new category/i });

    fireEvent.change(within(dialog).getByLabelText(/^name$/i), {
      target: { value: '  Groceries  ' },
    });
    fireEvent.change(within(dialog).getByLabelText(/monthly budget/i), {
      target: { value: '5000.50' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /create category/i }));

    await waitFor(() =>
      expect(addCategory).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Groceries', kind: 'spend', budgetMinor: 500_050 }),
      ),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('requires a name', () => {
    const { addCategory } = setup();
    fireEvent.click(screen.getAllByRole('button', { name: /new category/i })[0]!);
    fireEvent.click(screen.getByRole('button', { name: /create category/i }));
    expect(screen.getByText(/give the category a name/i)).toBeInTheDocument();
    expect(addCategory).not.toHaveBeenCalled();
  });

  it('rejects a negative budget', () => {
    const { addCategory } = setup();
    fireEvent.click(screen.getAllByRole('button', { name: /new category/i })[0]!);
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: 'Food' } });
    fireEvent.change(screen.getByLabelText(/monthly budget/i), { target: { value: '-5' } });
    // Submit the form directly: the browser's min="0" check would block a click.
    fireEvent.submit(screen.getByRole('button', { name: /create category/i }).closest('form')!);
    expect(screen.getByText(/budget cannot be negative/i)).toBeInTheDocument();
    expect(addCategory).not.toHaveBeenCalled();
  });

  it('drops the budget when a category becomes a non-spend kind', async () => {
    const { updateCategory } = setup({
      categories: [cat('misc', 'Misc', { budgetMinor: 10_000 })],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Misc' }));
    expect(screen.getByLabelText(/monthly budget/i)).toHaveValue(100);

    fireEvent.change(screen.getByLabelText(/^type$/i), { target: { value: 'tax' } });
    expect(screen.queryByLabelText(/monthly budget/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(updateCategory).toHaveBeenCalledWith(
        'misc',
        expect.objectContaining({ kind: 'tax', budgetMinor: undefined, monthlyBudgets: undefined }),
      ),
    );
  });

  it('edits per-month budgets only when Po - Switch is on', async () => {
    const month = monthKeyOf(Date.now());
    const { updateCategory } = setup({
      categories: [cat('food', 'Food', { budgetMinor: 100_000 })],
      settings: { poSwitchEnabled: true },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Food' }));
    expect(screen.getByText(/per-month budgets/i)).toBeInTheDocument();

    const [monthInput] = within(screen.getByRole('dialog')).getAllByPlaceholderText('1000');
    fireEvent.change(monthInput!, { target: { value: '1200' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(updateCategory).toHaveBeenCalledWith(
        'food',
        expect.objectContaining({ monthlyBudgets: { [month]: 120_000 } }),
      ),
    );
  });

  it('hides per-month budgets when Po - Switch is off', () => {
    setup({ categories: [cat('food', 'Food', { budgetMinor: 100_000 })] });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Food' }));
    expect(screen.queryByText(/per-month budgets/i)).not.toBeInTheDocument();
  });

  it('warns how many expenses a delete leaves uncategorised, then deletes', async () => {
    const { deleteCategory } = setup({
      categories: [cat('food', 'Food')],
      expenses: [expense('food', 100), expense('food', 200)],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Food' }));
    const dialog = screen.getByRole('dialog', { name: /delete category/i });
    expect(dialog).toHaveTextContent(/2 expenses/);
    expect(dialog).toHaveTextContent(/uncategorised/);

    fireEvent.click(within(dialog).getByRole('button', { name: /^delete$/i }));
    await waitFor(() => expect(deleteCategory).toHaveBeenCalledWith('food'));
  });
});
