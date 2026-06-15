import { beforeEach, describe, expect, it } from 'vitest';
import { KhorchaBhagDB } from '../db';
import { DexieDataProvider } from './DexieDataProvider';
import { newId } from '@/core/id';
import type { Category, Expense } from '@/core/types';

function makeCategory(over: Partial<Category> = {}): Category {
  const now = Date.now();
  return {
    id: newId(),
    name: 'Food',
    icon: 'utensils',
    color: '#fff',
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

function makeExpense(categoryId: string, over: Partial<Expense> = {}): Expense {
  const now = Date.now();
  return {
    id: newId(),
    categoryId,
    amountMinor: 1000,
    currency: 'INR',
    note: '',
    date: now,
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

describe('DexieDataProvider', () => {
  let provider: DexieDataProvider;
  let db: KhorchaBhagDB;

  beforeEach(async () => {
    // Fresh, isolated database per test (fake-indexeddb backs this in setup).
    db = new KhorchaBhagDB(`test-${newId()}`);
    provider = new DexieDataProvider(db);
  });

  it('round-trips a category through put/get/list', async () => {
    const cat = makeCategory();
    await provider.categories.put(cat);
    expect(await provider.categories.get(cat.id)).toEqual(cat);
    expect(await provider.categories.list()).toHaveLength(1);
  });

  it('updates on put with the same id (upsert)', async () => {
    const cat = makeCategory({ name: 'Food' });
    await provider.categories.put(cat);
    await provider.categories.put({ ...cat, name: 'Dining' });
    const list = await provider.categories.list();
    expect(list).toHaveLength(1);
    expect(list[0]!.name).toBe('Dining');
  });

  it('removes entities', async () => {
    const cat = makeCategory();
    await provider.categories.put(cat);
    await provider.categories.remove(cat.id);
    expect(await provider.categories.get(cat.id)).toBeUndefined();
  });

  it('queries expenses by category', async () => {
    const food = makeCategory({ name: 'Food' });
    const travel = makeCategory({ name: 'Travel' });
    await provider.categories.put(food);
    await provider.categories.put(travel);
    await provider.expenses.put(makeExpense(food.id));
    await provider.expenses.put(makeExpense(food.id));
    await provider.expenses.put(makeExpense(travel.id));

    expect(await provider.expenses.listByCategory(food.id)).toHaveLength(2);
    expect(await provider.expenses.listByCategory(travel.id)).toHaveLength(1);
  });

  it('returns default settings when none saved', async () => {
    const settings = await provider.settings.get();
    expect(settings.mode).toBe('offline');
    expect(settings.defaultCurrency).toBe('INR');
  });

  it('exports and re-imports a full snapshot', async () => {
    const cat = makeCategory();
    await provider.categories.put(cat);
    await provider.expenses.put(makeExpense(cat.id, { amountMinor: 4200 }));

    const backup = await provider.exportAll();
    expect(backup.categories).toHaveLength(1);
    expect(backup.expenses).toHaveLength(1);

    // Wipe and restore into a clean database.
    const db2 = new KhorchaBhagDB(`test-${newId()}`);
    const provider2 = new DexieDataProvider(db2);
    await provider2.importAll(backup);

    expect(await provider2.categories.list()).toHaveLength(1);
    const [exp] = await provider2.expenses.list();
    expect(exp!.amountMinor).toBe(4200);
  });
});
