import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useAppStore } from '@/app/store';
import { ExpensesPage } from './ExpensesPage';
import type { Category, Expense, Settings } from '@/core/types';

const SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

function cat(id: string, name: string, kind?: Category['kind']): Category {
  return { id, name, icon: 'tag', color: '#0d9488', kind, createdAt: 0, updatedAt: 0 };
}

const CATEGORIES = [
  cat('food', 'Food'),
  cat('salary', 'Salary', 'earning'),
  cat('funds', 'Funds', 'investment'),
  cat('tax', 'Income tax', 'tax'),
  cat('loan', 'Loans', 'transfer'),
];

const at = (iso: string) => new Date(iso).getTime();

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
    date: at('2026-11-10T10:00:00'),
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  };
}

function setup({
  categories = CATEGORIES,
  expenses = [] as Expense[],
}: { categories?: Category[]; expenses?: Expense[] } = {}) {
  const addExpense = vi.fn(async (e: object) => ({ ...e, id: 'x', createdAt: 0, updatedAt: 0 }));
  const updateExpense = vi.fn(async () => {});
  const deleteExpense = vi.fn(async () => {});
  useAppStore.setState({
    ready: true,
    settings: SETTINGS,
    categories,
    expenses,
    addExpense: addExpense as never,
    updateExpense,
    deleteExpense,
  });
  render(<ExpensesPage />);
  return { addExpense, updateExpense, deleteExpense };
}

function openAdd() {
  fireEvent.click(screen.getAllByRole('button', { name: /^add expense$/i })[0]!);
  return screen.getByRole('dialog', { name: /add expense/i });
}

function direction(dialog: HTMLElement, label: string) {
  return within(dialog).getByRole('button', { name: label });
}

describe('ExpensesPage', () => {
  it('asks for a category first when there are none', () => {
    setup({ categories: [] });
    expect(screen.getByText(/add a category first/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^add expense$/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /add paycheck/i })).toBeDisabled();
  });

  it('groups entries by day, newest first, and marks money in with +', () => {
    setup({
      expenses: [
        expense('food', 25_000, { note: 'Lunch', date: at('2026-11-09T12:00:00') }),
        expense('salary', 400_000, {
          note: 'Pay',
          direction: 'income',
          date: at('2026-11-30T09:00:00'),
        }),
      ],
    });

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Monday, 30 Nov 2026', 'Monday, 9 Nov 2026']);
    expect(screen.getByText('Pay').closest('div.flex')).toHaveTextContent('+ ₹4,000.00');
    expect(screen.getByText('Lunch').closest('div.flex')).not.toHaveTextContent('+');
  });

  it('filters by flow and by category', () => {
    setup({
      expenses: [
        expense('food', 100, { note: 'Snack' }),
        expense('salary', 200, { note: 'Pay', direction: 'income' }),
        expense('loan', 300, { note: 'Lent' }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Transfers' }));
    expect(screen.getByText('Lent')).toBeInTheDocument();
    expect(screen.queryByText('Snack')).not.toBeInTheDocument();
    expect(screen.queryByText('Pay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.change(screen.getByLabelText(/filter by category/i), {
      target: { value: 'salary' },
    });
    expect(screen.getByText('Pay')).toBeInTheDocument();
    expect(screen.queryByText('Lent')).not.toBeInTheDocument();
  });

  it('shows the filtered empty state when nothing matches', () => {
    setup({ expenses: [expense('food', 100)] });
    fireEvent.click(screen.getByRole('button', { name: 'Tax' }));
    expect(screen.getByText(/no expenses yet/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/filter by category/i), {
      target: { value: 'tax' },
    });
    expect(screen.getByText(/nothing in this category/i)).toBeInTheDocument();
  });

  it('keeps filter & sort collapsed by default', () => {
    setup({ expenses: [expense('food', 100, { note: 'Snack' })] });
    const toggle = screen.getByRole('button', { name: /filter & sort/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText(/description contains/i)).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText(/description contains/i)).toBeInTheDocument();
  });

  it('filters by amount range and description, and resets', () => {
    setup({
      expenses: [
        expense('food', 5_000, { note: 'Tea' }),
        expense('food', 50_000, { note: 'Cricket turf' }),
        expense('food', 200_000, { note: 'Cricket bat' }),
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: /filter & sort/i }));

    fireEvent.change(screen.getByLabelText(/amount at least/i), { target: { value: '100' } });
    expect(screen.queryByText('Tea')).not.toBeInTheDocument();
    expect(screen.getByText('Cricket turf')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/amount at most/i), { target: { value: '1000' } });
    expect(screen.queryByText('Cricket bat')).not.toBeInTheDocument();
    expect(screen.getByText('1 entry')).toBeInTheDocument();
    expect(screen.getByLabelText('2 options in use')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/description contains/i), { target: { value: 'tea' } });
    expect(screen.getByText(/nothing matches these filters/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^reset$/i }));
    expect(screen.getByText('Tea')).toBeInTheDocument();
    expect(screen.getByText('Cricket bat')).toBeInTheDocument();
    expect(screen.getByText('3 entries')).toBeInTheDocument();
  });

  it('sorts by amount as a flat list and by date oldest first', () => {
    setup({
      expenses: [
        expense('food', 5_000, { note: 'Tea', date: at('2026-11-09T12:00:00') }),
        expense('food', 90_000, { note: 'Shoes', date: at('2026-11-08T12:00:00') }),
        expense('food', 30_000, { note: 'Dinner', date: at('2026-11-10T12:00:00') }),
      ],
    });
    const notes = () =>
      ['Tea', 'Shoes', 'Dinner'].sort(
        (a, b) =>
          screen.getByText(a).compareDocumentPosition(screen.getByText(b)) &
          Node.DOCUMENT_POSITION_FOLLOWING
            ? -1
            : 1,
      );
    expect(notes()).toEqual(['Dinner', 'Tea', 'Shoes']);

    fireEvent.click(screen.getByRole('button', { name: /filter & sort/i }));
    fireEvent.change(screen.getByLabelText(/sort by/i), { target: { value: 'amount' } });
    expect(notes()).toEqual(['Shoes', 'Dinner', 'Tea']);
    // Flat list: no day headings, each row carries its date.
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
    expect(screen.getByText('8 Nov 2026')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /highest first/i }));
    expect(notes()).toEqual(['Tea', 'Dinner', 'Shoes']);

    fireEvent.change(screen.getByLabelText(/sort by/i), { target: { value: 'date' } });
    expect(notes()).toEqual(['Shoes', 'Tea', 'Dinner']);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
  });

  it('adds an expense as positive minor units at local midnight', async () => {
    const { addExpense } = setup();
    const dialog = openAdd();

    fireEvent.change(within(dialog).getByLabelText(/amount/i), { target: { value: '199.99' } });
    fireEvent.change(within(dialog).getByLabelText(/note/i), { target: { value: '  Dinner ' } });
    fireEvent.change(within(dialog).getByLabelText(/date/i), { target: { value: '2026-11-15' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^add expense$/i }));

    await waitFor(() =>
      expect(addExpense).toHaveBeenCalledWith({
        categoryId: 'food',
        amountMinor: 19_999,
        direction: 'expense',
        currency: 'INR',
        note: 'Dinner',
        date: at('2026-11-15T00:00:00'),
      }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('rejects a zero amount', () => {
    const { addExpense } = setup();
    const dialog = openAdd();
    fireEvent.click(within(dialog).getByRole('button', { name: /^add expense$/i }));
    expect(within(dialog).getByText(/greater than zero/i)).toBeInTheDocument();
    expect(addExpense).not.toHaveBeenCalled();
  });

  it('labels and defaults the direction by category kind', async () => {
    const { addExpense } = setup();
    const dialog = openAdd();
    const category = within(dialog).getByLabelText(/category/i);

    // Spend: Expense / Refund, Expense selected.
    expect(direction(dialog, 'Expense')).toHaveAttribute('aria-pressed', 'true');
    expect(direction(dialog, 'Refund')).toBeInTheDocument();

    // Earnings default to Income.
    fireEvent.change(category, { target: { value: 'salary' } });
    expect(direction(dialog, 'Income')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(category, { target: { value: 'funds' } });
    expect(direction(dialog, 'Contribute')).toHaveAttribute('aria-pressed', 'true');
    expect(direction(dialog, 'Liquidate')).toBeInTheDocument();

    fireEvent.change(category, { target: { value: 'tax' } });
    expect(direction(dialog, 'Tax paid')).toHaveAttribute('aria-pressed', 'true');
    expect(direction(dialog, 'Tax refund')).toBeInTheDocument();

    fireEvent.change(category, { target: { value: 'loan' } });
    fireEvent.click(direction(dialog, 'Money in'));
    expect(direction(dialog, 'Money in')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(within(dialog).getByLabelText(/amount/i), { target: { value: '500' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^add expense$/i }));
    await waitFor(() =>
      expect(addExpense).toHaveBeenCalledWith(
        expect.objectContaining({ categoryId: 'loan', direction: 'income', amountMinor: 50_000 }),
      ),
    );
  });

  it('edits an existing entry, keeping its values', async () => {
    const { updateExpense } = setup({
      expenses: [
        expense('food', 12_345, { id: 'e1', note: 'Cab', direction: 'income' }),
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: /edit expense/i }));
    const dialog = screen.getByRole('dialog', { name: /edit expense/i });
    expect(within(dialog).getByLabelText(/amount/i)).toHaveValue(123.45);
    expect(direction(dialog, 'Refund')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(within(dialog).getByLabelText(/amount/i), { target: { value: '150' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() =>
      expect(updateExpense).toHaveBeenCalledWith(
        'e1',
        expect.objectContaining({
          amountMinor: 15_000,
          direction: 'income',
          note: 'Cab',
          date: at('2026-11-10T00:00:00'),
        }),
      ),
    );
  });

  it('confirms before deleting', async () => {
    const { deleteExpense } = setup({
      expenses: [expense('food', 5_000, { id: 'e1', note: 'Tea' })],
    });
    fireEvent.click(screen.getByRole('button', { name: /delete expense/i }));
    const dialog = screen.getByRole('dialog', { name: /delete expense/i });
    expect(dialog).toHaveTextContent('₹50.00 — "Tea"');

    fireEvent.click(within(dialog).getByRole('button', { name: /^delete$/i }));
    await waitFor(() => expect(deleteExpense).toHaveBeenCalledWith('e1'));
  });

  it('opens the paycheck form', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /add paycheck/i }));
    const dialog = screen.getByRole('dialog', { name: /add paycheck/i });
    expect(within(dialog).getByLabelText(/gross pay/i)).toBeInTheDocument();
  });
});
