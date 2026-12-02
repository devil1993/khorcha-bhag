import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAppStore } from '@/app/store';
import { PaycheckModal } from './PaycheckModal';
import type { Category, PaycheckTemplate, Settings } from '@/core/types';

const SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

function cat(id: string, name: string, kind: Category['kind']): Category {
  return { id, name, icon: 'tag', color: '#000', kind, createdAt: 0, updatedAt: 0 };
}
const CATEGORIES = [
  cat('salary', 'Salary', 'earning'),
  cat('tax', 'Income tax', 'tax'),
  cat('pf', 'PF', 'investment'),
];

function setup(template?: PaycheckTemplate) {
  const addExpense = vi.fn(async (e: object) => ({ ...e, id: 'x', createdAt: 0, updatedAt: 0 }));
  const updateSettings = vi.fn(async () => {});
  const onClose = vi.fn();
  useAppStore.setState({
    ready: true,
    settings: { ...SETTINGS, paycheckTemplate: template },
    categories: CATEGORIES,
    expenses: [],
    addExpense: addExpense as never,
    updateSettings,
  });
  render(<PaycheckModal open onClose={onClose} />);
  return { addExpense, updateSettings, onClose };
}

describe('PaycheckModal', () => {
  it('saves gross, deductions and employer legs, and remembers the template', async () => {
    const { addExpense, updateSettings, onClose } = setup();

    fireEvent.change(screen.getByLabelText(/gross pay/i), { target: { value: '4000' } });
    fireEvent.click(screen.getByRole('button', { name: /add deduction/i }));
    fireEvent.change(screen.getByLabelText('Deduction 1 amount'), { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText(/employer contribution amount/i), {
      target: { value: '100' },
    });

    expect(screen.getByTestId('paycheck-take-home')).toHaveTextContent('₹3,200.00');

    fireEvent.click(screen.getByRole('button', { name: /save paycheck/i }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(addExpense).toHaveBeenCalledTimes(4);
    const rows = addExpense.mock.calls.map(([e]) => e as { categoryId: string; direction: string; amountMinor: number; groupId: string });
    expect(rows.map((r) => [r.categoryId, r.direction, r.amountMinor])).toEqual([
      ['salary', 'income', 400_000],
      ['tax', 'expense', 80_000],
      ['salary', 'income', 10_000],
      ['pf', 'expense', 10_000],
    ]);
    expect(new Set(rows.map((r) => r.groupId)).size).toBe(1);
    expect(updateSettings).toHaveBeenCalledWith({
      paycheckTemplate: expect.objectContaining({ grossMinor: 400_000 }),
    });
  });

  it('pre-fills from the last paycheck and checks against the credited amount', () => {
    setup({
      earningCategoryId: 'salary',
      grossMinor: 400_000,
      note: 'Salary',
      deductions: [{ categoryId: 'tax', amountMinor: 80_000, note: 'Tax' }],
    });
    expect(screen.getByText(/filled in from your last paycheck/i)).toBeInTheDocument();
    expect(screen.getByTestId('paycheck-take-home')).toHaveTextContent('₹3,200.00');

    fireEvent.change(screen.getByLabelText(/credited to your bank/i), { target: { value: '3156' } });
    expect(screen.getByText(/your bank got ₹44\.00 less/i)).toBeInTheDocument();
  });

  it('refuses deductions larger than the gross pay', async () => {
    const { addExpense } = setup();
    fireEvent.change(screen.getByLabelText(/gross pay/i), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /add deduction/i }));
    fireEvent.change(screen.getByLabelText('Deduction 1 amount'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: /save paycheck/i }));
    expect(await screen.findByText(/more than the gross pay/i)).toBeInTheDocument();
    expect(addExpense).not.toHaveBeenCalled();
  });
});
