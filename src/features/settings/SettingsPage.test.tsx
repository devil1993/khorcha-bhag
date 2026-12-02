import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAppStore } from '@/app/store';
import { DataProviderProvider } from '@/data/DataProviderContext';
import type { DataProvider } from '@/data/repositories';
import type { Settings } from '@/core/types';
import { SettingsPage } from './SettingsPage';

const SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

function setup(settings: Partial<Settings> = {}) {
  const updateSettings = vi.fn(async () => {});
  useAppStore.setState({
    ready: true,
    settings: { ...SETTINGS, ...settings },
    categories: [],
    expenses: [],
    bhags: [],
    groupExpenses: [],
    settlements: [],
    updateSettings,
  });
  render(
    <DataProviderProvider provider={{} as DataProvider}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </DataProviderProvider>,
  );
  return { updateSettings };
}

describe('SettingsPage — opening balance', () => {
  it('saves an amount and date as minor units at local midnight', async () => {
    const { updateSettings } = setup();

    expect(screen.queryByRole('button', { name: /^clear$/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/savings amount/i), {
      target: { value: '250000.50' },
    });
    fireEvent.change(screen.getByLabelText(/as of/i), {
      target: { value: '2026-07-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() =>
      expect(updateSettings).toHaveBeenCalledWith({
        openingBalance: {
          amountMinor: 25_000_050,
          date: new Date('2026-07-01T00:00:00').getTime(),
        },
      }),
    );
    expect(await screen.findByText(/opening balance saved/i)).toBeInTheDocument();
  });

  it('rejects an empty amount', async () => {
    const { updateSettings } = setup();
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    expect(await screen.findByText(/enter an amount/i)).toBeInTheDocument();
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it('shows a saved balance and clears it', async () => {
    const { updateSettings } = setup({
      openingBalance: {
        amountMinor: 100_000,
        date: new Date('2026-07-01T00:00:00').getTime(),
      },
    });
    expect(screen.getByLabelText(/savings amount/i)).toHaveValue(1000);
    expect(screen.getByLabelText(/as of/i)).toHaveValue('2026-07-01');

    fireEvent.click(screen.getByRole('button', { name: /^clear$/i }));
    await waitFor(() =>
      expect(updateSettings).toHaveBeenCalledWith({ openingBalance: undefined }),
    );
  });
});
