/**
 * Repository abstraction — the seam between the app and its storage backend.
 *
 * The whole app talks only to these interfaces, never to Dexie or Firebase
 * directly. The offline backend (Dexie/IndexedDB) ships today; an online
 * backend (Firebase) can be dropped in later by implementing `DataProvider`
 * without touching feature code. See
 * docs/decisions/0002-repository-abstraction.md.
 */
import type {
  Bhag,
  Category,
  Expense,
  GroupExpense,
  ID,
  Settings,
  Settlement,
} from '@/core/types';

/** Generic CRUD contract shared by every entity repository. */
export interface Repository<T extends { id: ID }> {
  list(): Promise<T[]>;
  get(id: ID): Promise<T | undefined>;
  /** Insert or replace by id. Returns the persisted entity. */
  put(entity: T): Promise<T>;
  remove(id: ID): Promise<void>;
}

export type CategoryRepository = Repository<Category>;
export interface ExpenseRepository extends Repository<Expense> {
  listByCategory(categoryId: ID): Promise<Expense[]>;
}
export type BhagRepository = Repository<Bhag>;
export interface GroupExpenseRepository extends Repository<GroupExpense> {
  listByBhag(bhagId: ID): Promise<GroupExpense[]>;
}
export interface SettlementRepository extends Repository<Settlement> {
  listByBhag(bhagId: ID): Promise<Settlement[]>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  save(settings: Settings): Promise<Settings>;
}

/** A full snapshot of user data — the shape of JSON export/import. */
export interface Backup {
  version: 1;
  exportedAt: number;
  categories: Category[];
  expenses: Expense[];
  bhags: Bhag[];
  groupExpenses: GroupExpense[];
  settlements: Settlement[];
  settings: Settings;
}

/**
 * The single entry point a backend must provide. Bundles all repositories plus
 * whole-database backup/restore (used by export & by future online sync).
 */
export interface DataProvider {
  readonly kind: 'offline' | 'online';
  categories: CategoryRepository;
  expenses: ExpenseRepository;
  bhags: BhagRepository;
  groupExpenses: GroupExpenseRepository;
  settlements: SettlementRepository;
  settings: SettingsRepository;
  /** Serialize everything for export. */
  exportAll(): Promise<Backup>;
  /** Replace everything from a backup (import / restore). */
  importAll(backup: Backup): Promise<void>;
}
