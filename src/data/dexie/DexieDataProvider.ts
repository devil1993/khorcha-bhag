/**
 * Offline backend: every repository backed by Dexie/IndexedDB.
 */
import { db as defaultDb } from '../db';
import type { KhorchaBhagDB } from '../db';
import type {
  Backup,
  BhagRepository,
  CategoryRepository,
  DataProvider,
  ExpenseRepository,
  GroupExpenseRepository,
  SettingsRepository,
  SettlementRepository,
} from '../repositories';
import { DEFAULT_SETTINGS } from '../defaults';
import type { ID, Settings } from '@/core/types';
import type { Table } from 'dexie';

/** Small helper that turns a Dexie table into a CRUD repository. */
function crud<T extends { id: ID }>(table: Table<T, string>) {
  return {
    list: () => table.toArray(),
    get: (id: ID) => table.get(id),
    put: async (entity: T) => {
      await table.put(entity);
      return entity;
    },
    remove: (id: ID) => table.delete(id),
  };
}

export class DexieDataProvider implements DataProvider {
  readonly kind = 'offline' as const;

  categories: CategoryRepository;
  expenses: ExpenseRepository;
  bhags: BhagRepository;
  groupExpenses: GroupExpenseRepository;
  settlements: SettlementRepository;
  settings: SettingsRepository;

  constructor(private db: KhorchaBhagDB = defaultDb) {
    this.categories = crud(db.categories);
    this.bhags = crud(db.bhags);

    this.expenses = {
      ...crud(db.expenses),
      listByCategory: (categoryId) =>
        db.expenses.where('categoryId').equals(categoryId).toArray(),
    };

    this.groupExpenses = {
      ...crud(db.groupExpenses),
      listByBhag: (bhagId) =>
        db.groupExpenses.where('bhagId').equals(bhagId).toArray(),
    };

    this.settlements = {
      ...crud(db.settlements),
      listByBhag: (bhagId) =>
        db.settlements.where('bhagId').equals(bhagId).toArray(),
    };

    this.settings = {
      get: async () => {
        const found = await db.settings.get('singleton');
        return found ?? DEFAULT_SETTINGS;
      },
      save: async (settings: Settings) => {
        await db.settings.put(settings);
        return settings;
      },
    };
  }

  async exportAll(): Promise<Backup> {
    const [categories, expenses, bhags, groupExpenses, settlements, settings] =
      await Promise.all([
        this.db.categories.toArray(),
        this.db.expenses.toArray(),
        this.db.bhags.toArray(),
        this.db.groupExpenses.toArray(),
        this.db.settlements.toArray(),
        this.settings.get(),
      ]);
    return {
      version: 1,
      exportedAt: Date.now(),
      categories,
      expenses,
      bhags,
      groupExpenses,
      settlements,
      settings,
    };
  }

  async importAll(backup: Backup): Promise<void> {
    await this.db.transaction(
      'rw',
      [
        this.db.categories,
        this.db.expenses,
        this.db.bhags,
        this.db.groupExpenses,
        this.db.settlements,
        this.db.settings,
      ],
      async () => {
        await Promise.all([
          this.db.categories.clear(),
          this.db.expenses.clear(),
          this.db.bhags.clear(),
          this.db.groupExpenses.clear(),
          this.db.settlements.clear(),
        ]);
        await Promise.all([
          this.db.categories.bulkPut(backup.categories),
          this.db.expenses.bulkPut(backup.expenses),
          this.db.bhags.bulkPut(backup.bhags),
          this.db.groupExpenses.bulkPut(backup.groupExpenses),
          this.db.settlements.bulkPut(backup.settlements),
          this.db.settings.put(backup.settings),
        ]);
      },
    );
  }
}
