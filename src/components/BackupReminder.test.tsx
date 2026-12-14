import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAppStore } from '@/app/store';
import { BackupReminder } from './BackupReminder';
import type { DataProvider } from '@/data/repositories';
import type { Expense, Settings } from '@/core/types';

vi.mock('@/lib/download', () => ({
  downloadFile: vi.fn(),
  dateStamp: () => '2026-12-14',
}));

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 14, 12);

const SETTINGS: Settings = {
  id: 'singleton',
  defaultCurrency: 'INR',
  displayName: 'You',
  mode: 'offline',
};

const EXPENSE: Expense = {
  id: 'e1',
  categoryId: 'food',
  amountMinor: 10_000,
  currency: 'INR',
  note: 'lunch',
  date: NOW,
  createdAt: NOW,
  updatedAt: NOW,
};

function seed(settings: Partial<Settings>, expenses: Expense[] = [EXPENSE]) {
  const save = vi.fn(async (s: Settings) => s);
  const exportAll = vi.fn(async () => ({}));
  const provider = { settings: { save }, exportAll } as unknown as DataProvider;
  useAppStore.setState({
    provider,
    expenses,
    groupExpenses: [],
    settings: { ...SETTINGS, ...settings },
  });
  return { save, exportAll };
}

afterEach(() => {
  cleanup();
  useAppStore.setState({ provider: null, expenses: [], settings: SETTINGS });
});

describe('BackupReminder', () => {
  it('stays hidden with no entries', () => {
    seed({}, []);
    render(<BackupReminder now={NOW} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('asks for a first backup when there has never been one', () => {
    seed({});
    render(<BackupReminder now={NOW} />);
    expect(screen.getByText('You have not backed up your data yet.')).toBeInTheDocument();
  });

  it('stays hidden after a recent backup', () => {
    seed({ lastBackupAt: NOW - 2 * DAY });
    render(<BackupReminder now={NOW} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('reappears when the last backup is old', () => {
    seed({ lastBackupAt: NOW - 30 * DAY });
    render(<BackupReminder now={NOW} />);
    expect(screen.getByText(/Your last backup was on/)).toBeInTheDocument();
  });

  it('stays hidden while snoozed', () => {
    seed({ backupReminderSnoozedUntil: NOW + DAY });
    render(<BackupReminder now={NOW} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('"Remind me later" saves a snooze', async () => {
    const { save } = seed({});
    render(<BackupReminder now={NOW} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remind me later' }));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(save.mock.calls[0]?.[0].backupReminderSnoozedUntil).toBeGreaterThan(Date.now());
  });

  it('"Back up now" downloads a backup and records the date', async () => {
    const { save, exportAll } = seed({});
    render(<BackupReminder now={NOW} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back up now' }));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(exportAll).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[0].lastBackupAt).toEqual(expect.any(Number));
  });
});
