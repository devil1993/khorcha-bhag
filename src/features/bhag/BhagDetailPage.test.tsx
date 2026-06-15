import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAppStore } from '@/app/store';
import { makeEqualParticipants } from '@/core/split';
import type { Bhag, GroupExpense } from '@/core/types';
import { BhagDetailPage } from './BhagDetailPage';

const BHAG_ID = 'bhag-1';

function seedStore() {
  const bhag: Bhag = {
    id: BHAG_ID,
    name: 'Goa Trip',
    description: 'Beach house weekend',
    currency: 'INR',
    members: [
      { id: 'm-you', name: 'You' },
      { id: 'm-asha', name: 'Asha' },
      { id: 'm-rahul', name: 'Rahul' },
    ],
    createdAt: 1,
    updatedAt: 1,
  };

  // You paid 900, split equally among all three -> Asha & Rahul each owe You 300.
  const expense: GroupExpense = {
    id: 'exp-1',
    bhagId: BHAG_ID,
    description: 'Dinner',
    amountMinor: 90000,
    currency: 'INR',
    paidBy: 'm-you',
    date: 1000,
    splitType: 'equal',
    participants: makeEqualParticipants(['m-you', 'm-asha', 'm-rahul']),
    createdAt: 1,
    updatedAt: 1,
  };

  useAppStore.setState({
    ready: true,
    bhags: [bhag],
    groupExpenses: [expense],
    settlements: [],
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/bhag/${BHAG_ID}`]}>
      <Routes>
        <Route path="/bhag/:bhagId" element={<BhagDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('BhagDetailPage', () => {
  beforeEach(() => {
    seedStore();
  });

  it('renders the bhag name', () => {
    renderPage();
    expect(
      screen.getByRole('heading', { name: /goa trip/i }),
    ).toBeInTheDocument();
  });

  it('shows a settle-up suggestion for who pays whom', () => {
    renderPage();
    // Default tab is Balances, which renders the simplified debts.
    const paysNodes = screen.getAllByText(/pays/i);
    expect(paysNodes.length).toBeGreaterThan(0);
    // A debtor (Asha or Rahul) should appear in the settle-up list.
    expect(screen.getAllByText(/asha|rahul/i).length).toBeGreaterThan(0);
  });

  it('shows a not-found state for an unknown bhag', () => {
    render(
      <MemoryRouter initialEntries={['/bhag/does-not-exist']}>
        <Routes>
          <Route path="/bhag/:bhagId" element={<BhagDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/not found/i)).toBeInTheDocument();
  });
});
