/**
 * Application store (Zustand). Holds all loaded entities and exposes async
 * actions that persist through the active {@link DataProvider} and then update
 * in-memory state. Components subscribe to slices of this store.
 *
 * Reads go through the provider too (not Dexie directly), so when the online
 * backend lands it can populate / push updates into this same store.
 */
import { create } from 'zustand';
import type { DataProvider, Backup } from '@/data/repositories';
import { newId } from '@/core/id';
import { starterCategories } from '@/data/defaults';
import type {
  Bhag,
  Category,
  Expense,
  GroupExpense,
  ID,
  Member,
  Settings,
  Settlement,
} from '@/core/types';

type NewEntity<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>;

interface AppState {
  provider: DataProvider | null;
  ready: boolean;

  categories: Category[];
  expenses: Expense[];
  bhags: Bhag[];
  groupExpenses: GroupExpense[];
  settlements: Settlement[];
  settings: Settings;

  bootstrap: (provider: DataProvider) => Promise<void>;

  addCategory: (input: NewEntity<Category>) => Promise<Category>;
  updateCategory: (id: ID, patch: Partial<Category>) => Promise<void>;
  deleteCategory: (id: ID) => Promise<void>;

  addExpense: (input: NewEntity<Expense>) => Promise<Expense>;
  updateExpense: (id: ID, patch: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: ID) => Promise<void>;

  addBhag: (
    input: Omit<NewEntity<Bhag>, 'members'> & { members: Member[] },
  ) => Promise<Bhag>;
  updateBhag: (id: ID, patch: Partial<Bhag>) => Promise<void>;
  deleteBhag: (id: ID) => Promise<void>;

  addGroupExpense: (input: NewEntity<GroupExpense>) => Promise<GroupExpense>;
  updateGroupExpense: (id: ID, patch: Partial<GroupExpense>) => Promise<void>;
  deleteGroupExpense: (id: ID) => Promise<void>;

  addSettlement: (input: NewEntity<Settlement>) => Promise<Settlement>;
  deleteSettlement: (id: ID) => Promise<void>;

  updateSettings: (patch: Partial<Settings>) => Promise<void>;

  importBackup: (backup: Backup) => Promise<void>;
}

function requireProvider(provider: DataProvider | null): DataProvider {
  if (!provider) throw new Error('Store not bootstrapped with a DataProvider.');
  return provider;
}

function stamp<T extends NewEntity<unknown>>(input: T) {
  const now = Date.now();
  return { id: newId(), createdAt: now, updatedAt: now, ...input };
}

export const useAppStore = create<AppState>((set, get) => ({
  provider: null,
  ready: false,
  categories: [],
  expenses: [],
  bhags: [],
  groupExpenses: [],
  settlements: [],
  settings: {
    id: 'singleton',
    defaultCurrency: 'INR',
    displayName: 'You',
    mode: 'offline',
  },

  bootstrap: async (provider) => {
    const settings = await provider.settings.get();

    let categories = await provider.categories.list();
    // First run — seed starter categories so dashboards have shape.
    if (categories.length === 0 && !settings.onboardedAt) {
      const seeded = starterCategories();
      await Promise.all(seeded.map((c) => provider.categories.put(c)));
      await provider.settings.save({ ...settings, onboardedAt: Date.now() });
      categories = seeded;
    }

    const [expenses, bhags, groupExpenses, settlements] = await Promise.all([
      provider.expenses.list(),
      provider.bhags.list(),
      provider.groupExpenses.list(),
      provider.settlements.list(),
    ]);

    set({
      provider,
      settings: await provider.settings.get(),
      categories,
      expenses,
      bhags,
      groupExpenses,
      settlements,
      ready: true,
    });
  },

  addCategory: async (input) => {
    const provider = requireProvider(get().provider);
    const entity = stamp(input) as Category;
    await provider.categories.put(entity);
    set((s) => ({ categories: [...s.categories, entity] }));
    return entity;
  },
  updateCategory: async (id, patch) => {
    const provider = requireProvider(get().provider);
    const existing = get().categories.find((c) => c.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch, updatedAt: Date.now() };
    await provider.categories.put(updated);
    set((s) => ({
      categories: s.categories.map((c) => (c.id === id ? updated : c)),
    }));
  },
  deleteCategory: async (id) => {
    const provider = requireProvider(get().provider);
    await provider.categories.remove(id);
    set((s) => ({ categories: s.categories.filter((c) => c.id !== id) }));
  },

  addExpense: async (input) => {
    const provider = requireProvider(get().provider);
    const entity = stamp(input) as Expense;
    await provider.expenses.put(entity);
    set((s) => ({ expenses: [...s.expenses, entity] }));
    return entity;
  },
  updateExpense: async (id, patch) => {
    const provider = requireProvider(get().provider);
    const existing = get().expenses.find((e) => e.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch, updatedAt: Date.now() };
    await provider.expenses.put(updated);
    set((s) => ({
      expenses: s.expenses.map((e) => (e.id === id ? updated : e)),
    }));
  },
  deleteExpense: async (id) => {
    const provider = requireProvider(get().provider);
    await provider.expenses.remove(id);
    set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) }));
  },

  addBhag: async (input) => {
    const provider = requireProvider(get().provider);
    const entity = stamp(input) as Bhag;
    await provider.bhags.put(entity);
    set((s) => ({ bhags: [...s.bhags, entity] }));
    return entity;
  },
  updateBhag: async (id, patch) => {
    const provider = requireProvider(get().provider);
    const existing = get().bhags.find((b) => b.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch, updatedAt: Date.now() };
    await provider.bhags.put(updated);
    set((s) => ({ bhags: s.bhags.map((b) => (b.id === id ? updated : b)) }));
  },
  deleteBhag: async (id) => {
    const provider = requireProvider(get().provider);
    await provider.bhags.remove(id);
    // Cascade: drop the group's expenses & settlements too.
    const ge = get().groupExpenses.filter((e) => e.bhagId === id);
    const st = get().settlements.filter((e) => e.bhagId === id);
    await Promise.all([
      ...ge.map((e) => provider.groupExpenses.remove(e.id)),
      ...st.map((e) => provider.settlements.remove(e.id)),
    ]);
    set((s) => ({
      bhags: s.bhags.filter((b) => b.id !== id),
      groupExpenses: s.groupExpenses.filter((e) => e.bhagId !== id),
      settlements: s.settlements.filter((e) => e.bhagId !== id),
    }));
  },

  addGroupExpense: async (input) => {
    const provider = requireProvider(get().provider);
    const entity = stamp(input) as GroupExpense;
    await provider.groupExpenses.put(entity);
    set((s) => ({ groupExpenses: [...s.groupExpenses, entity] }));
    return entity;
  },
  updateGroupExpense: async (id, patch) => {
    const provider = requireProvider(get().provider);
    const existing = get().groupExpenses.find((e) => e.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch, updatedAt: Date.now() };
    await provider.groupExpenses.put(updated);
    set((s) => ({
      groupExpenses: s.groupExpenses.map((e) => (e.id === id ? updated : e)),
    }));
  },
  deleteGroupExpense: async (id) => {
    const provider = requireProvider(get().provider);
    await provider.groupExpenses.remove(id);
    set((s) => ({
      groupExpenses: s.groupExpenses.filter((e) => e.id !== id),
    }));
  },

  addSettlement: async (input) => {
    const provider = requireProvider(get().provider);
    const entity = stamp(input) as Settlement;
    await provider.settlements.put(entity);
    set((s) => ({ settlements: [...s.settlements, entity] }));
    return entity;
  },
  deleteSettlement: async (id) => {
    const provider = requireProvider(get().provider);
    await provider.settlements.remove(id);
    set((s) => ({ settlements: s.settlements.filter((e) => e.id !== id) }));
  },

  updateSettings: async (patch) => {
    const provider = requireProvider(get().provider);
    const updated = { ...get().settings, ...patch };
    await provider.settings.save(updated);
    set({ settings: updated });
  },

  importBackup: async (backup) => {
    const provider = requireProvider(get().provider);
    await provider.importAll(backup);
    set({
      categories: backup.categories,
      expenses: backup.expenses,
      bhags: backup.bhags,
      groupExpenses: backup.groupExpenses,
      settlements: backup.settlements,
      settings: backup.settings,
    });
  },
}));
