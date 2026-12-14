/**
 * IndexedDB schema (via Dexie). IndexedDB is chosen over localStorage because
 * the data is structured & relational (expenses → categories, expenses → bhags)
 * and can grow unbounded; localStorage is a synchronous ~5MB string store.
 * See docs/decisions/0003-storage-indexeddb-dexie.md.
 */
import Dexie, { type Table } from 'dexie';
import type {
  Bhag,
  Category,
  Expense,
  GroupExpense,
  Settings,
  Settlement,
} from '@/core/types';

export class KhorchaBhagDB extends Dexie {
  categories!: Table<Category, string>;
  expenses!: Table<Expense, string>;
  bhags!: Table<Bhag, string>;
  groupExpenses!: Table<GroupExpense, string>;
  settlements!: Table<Settlement, string>;
  settings!: Table<Settings, string>;

  constructor(name = 'khorcha-bhag') {
    super(name);
    this.version(1).stores({
      // `&` = unique primary key; remaining entries are secondary indexes.
      categories: '&id, name, createdAt',
      expenses: '&id, categoryId, date, createdAt',
      bhags: '&id, name, createdAt',
      groupExpenses: '&id, bhagId, date, paidBy, createdAt',
      settlements: '&id, bhagId, fromMemberId, toMemberId, date',
      settings: '&id',
    });
  }
}

// PR previews share the real app's origin, so they use their own database and
// never touch real data (ADR 0025).
export const db = new KhorchaBhagDB(
  __PREVIEW_LABEL__ ? 'khorcha-bhag-preview' : 'khorcha-bhag',
);
