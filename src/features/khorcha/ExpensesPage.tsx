/**
 * Khorcha expenses — the full ledger.
 *
 * Lists every expense grouped by day (newest first) with quick edit/delete, a
 * category filter, and an add/edit modal. Amounts cross the major↔minor
 * boundary here via {@link toMinor} / {@link toMajor}; everything stored is
 * integer minor units.
 */
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { formatMoney, toMajor, toMinor } from '@/core/money';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  Select,
  TextInput,
} from '@/components/ui';
import { CategoryIcon } from './categoryIcons';
import type { Expense } from '@/core/types';

/** Local epoch → "yyyy-MM-dd" for grouping and for `<input type="date">`. */
function toDateInput(epoch: number): string {
  return format(new Date(epoch), 'yyyy-MM-dd');
}

/** Parse a date-input value back to local-midnight epoch ms. */
function fromDateInput(value: string): number {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
}

interface DraftState {
  amount: string;
  categoryId: string;
  note: string;
  date: string;
}

function emptyDraft(defaultCategoryId: string): DraftState {
  return {
    amount: '',
    categoryId: defaultCategoryId,
    note: '',
    date: toDateInput(Date.now()),
  };
}

export function ExpensesPage() {
  const { t } = useTranslation('khorcha');

  const expenses = useAppStore((s) => s.expenses);
  const categories = useAppStore((s) => s.categories);
  const currency = useAppStore((s) => s.settings.defaultCurrency);
  const addExpense = useAppStore((s) => s.addExpense);
  const updateExpense = useAppStore((s) => s.updateExpense);
  const deleteExpense = useAppStore((s) => s.deleteExpense);

  const [filter, setFilter] = useState<string>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState>(() =>
    emptyDraft(categories[0]?.id ?? ''),
  );
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Filter, then bucket by calendar day, newest day first.
  const grouped = useMemo(() => {
    const filtered =
      filter === 'all'
        ? expenses
        : expenses.filter((e) => e.categoryId === filter);
    const sorted = [...filtered].sort((a, b) => b.date - a.date);
    const buckets = new Map<string, Expense[]>();
    for (const e of sorted) {
      const key = toDateInput(e.date);
      const list = buckets.get(key);
      if (list) list.push(e);
      else buckets.set(key, [e]);
    }
    return [...buckets.entries()];
  }, [expenses, filter]);

  function openAdd() {
    setEditingId(null);
    setDraft(emptyDraft(categories[0]?.id ?? ''));
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(e: Expense) {
    setEditingId(e.id);
    setDraft({
      amount: String(toMajor(e.amountMinor)),
      categoryId: e.categoryId,
      note: e.note,
      date: toDateInput(e.date),
    });
    setError(null);
    setEditorOpen(true);
  }

  async function handleSave() {
    const amountMinor = toMinor(draft.amount);
    if (amountMinor <= 0) {
      setError(t('expenses.errors.amountRequired'));
      return;
    }
    if (!draft.categoryId) {
      setError(t('expenses.errors.categoryRequired'));
      return;
    }
    const patch = {
      categoryId: draft.categoryId,
      amountMinor,
      currency,
      note: draft.note.trim(),
      date: fromDateInput(draft.date),
    };
    if (editingId) {
      await updateExpense(editingId, patch);
    } else {
      await addExpense(patch);
    }
    setEditorOpen(false);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    await deleteExpense(pendingDelete.id);
    setPendingDelete(null);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl">{t('expenses.title')}</h1>
          <p className="text-sm text-ink/60">{t('expenses.subtitle')}</p>
        </div>
        <Button onClick={openAdd} disabled={categories.length === 0}>
          <Plus size={18} /> {t('expenses.addButton')}
        </Button>
      </div>

      {/* Category filter */}
      <div className="max-w-xs">
        <Select
          aria-label={t('expenses.filterAriaLabel')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">{t('expenses.allCategories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {grouped.length === 0 ? (
        <EmptyState
          title={
            filter === 'all'
              ? t('expenses.empty.titleAll')
              : t('expenses.empty.titleFiltered')
          }
          description={
            categories.length === 0
              ? t('expenses.empty.descriptionNoCategories')
              : t('expenses.empty.descriptionHasCategories')
          }
          action={
            categories.length > 0 ? (
              <Button onClick={openAdd}>
                <Plus size={18} /> {t('expenses.addButton')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {grouped.map(([day, items]) => (
            <section key={day}>
              <h2 className="mb-2 text-sm font-semibold text-ink/50">
                {format(new Date(`${day}T00:00:00`), 'EEEE, d MMM yyyy')}
              </h2>
              <Card className="divide-y divide-black/5 p-0">
                {items.map((e) => {
                  const cat = catById.get(e.categoryId);
                  return (
                    <div
                      key={e.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${cat?.color ?? '#94a3b8'}1a`,
                        }}
                      >
                        <CategoryIcon
                          name={cat?.icon ?? 'tag'}
                          color={cat?.color ?? '#94a3b8'}
                          size={20}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {e.note || cat?.name || t('expenses.row.fallback')}
                        </p>
                        <span
                          className="chip mt-0.5"
                          style={{
                            backgroundColor: `${cat?.color ?? '#94a3b8'}1a`,
                            color: cat?.color ?? '#64748b',
                          }}
                        >
                          {cat?.name ?? t('expenses.row.uncategorised')}
                        </span>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {formatMoney(e.amountMinor, currency)}
                      </span>
                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          aria-label={t('expenses.row.editAria')}
                          className="rounded-full p-1.5 text-ink/50 hover:bg-black/5"
                          onClick={() => openEdit(e)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          aria-label={t('expenses.row.deleteAria')}
                          className="rounded-full p-1.5 text-terracotta-500 hover:bg-terracotta-400/10"
                          onClick={() => setPendingDelete(e)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}

      {/* Add / edit modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? t('expenses.editor.titleEdit') : t('expenses.editor.titleAdd')}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
        >
          <Field label={t('common:fields.amount')} htmlFor="exp-amount">
            <TextInput
              id="exp-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              autoFocus
              value={draft.amount}
              onChange={(e) =>
                setDraft((d) => ({ ...d, amount: e.target.value }))
              }
            />
          </Field>

          <Field label={t('common:fields.category')} htmlFor="exp-category">
            <Select
              id="exp-category"
              value={draft.categoryId}
              onChange={(e) =>
                setDraft((d) => ({ ...d, categoryId: e.target.value }))
              }
            >
              <option value="" disabled>
                {t('expenses.editor.categoryPlaceholder')}
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={t('common:fields.note')}
            htmlFor="exp-note"
            hint={t('common:labels.optional')}
          >
            <TextInput
              id="exp-note"
              type="text"
              placeholder={t('expenses.editor.notePlaceholder')}
              value={draft.note}
              onChange={(e) =>
                setDraft((d) => ({ ...d, note: e.target.value }))
              }
            />
          </Field>

          <Field label={t('common:fields.date')} htmlFor="exp-date">
            <TextInput
              id="exp-date"
              type="date"
              value={draft.date}
              onChange={(e) =>
                setDraft((d) => ({ ...d, date: e.target.value }))
              }
            />
          </Field>

          {error && <p className="text-sm text-terracotta-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditorOpen(false)}
            >
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit">
              {editingId ? t('common:actions.saveChanges') : t('expenses.editor.titleAdd')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={t('expenses.delete.modalTitle')}
      >
        <p className="text-sm text-ink/70">
          {t('expenses.delete.bodyPrefix')}{' '}
          <span className="font-semibold">
            {pendingDelete
              ? formatMoney(pendingDelete.amountMinor, currency)
              : ''}
          </span>
          {pendingDelete?.note
            ? ` — "${pendingDelete.note}"`
            : ''}
          {'. '}{t('expenses.delete.bodySuffix')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="danger" onClick={() => void confirmDelete()}>
            {t('common:actions.delete')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
