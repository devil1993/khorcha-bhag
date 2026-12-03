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
import { Banknote, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { clsx } from 'clsx';
import { useAppStore } from '@/app/store';
import { categoryKind, isIncome } from '@/core/analytics';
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
import { PaycheckModal } from './PaycheckModal';
import type { CategoryKind, Expense, TransactionDirection } from '@/core/types';

/** The natural default direction when logging into a category of this kind. */
function defaultDirectionFor(kind: CategoryKind): TransactionDirection {
  return kind === 'earning' ? 'income' : 'expense';
}

/** Kind-aware labels for the two direction choices (ADR 0017). */
function directionLabels(
  kind: CategoryKind,
  t: (key: string) => string,
): { expense: string; income: string } {
  if (kind === 'investment') {
    return {
      expense: t('expenses.direction.contribute'),
      income: t('expenses.direction.liquidate'),
    };
  }
  if (kind === 'earning') {
    return {
      expense: t('expenses.direction.expense'),
      income: t('expenses.direction.income'),
    };
  }
  if (kind === 'tax') {
    return {
      expense: t('expenses.direction.taxPaid'),
      income: t('expenses.direction.taxRefund'),
    };
  }
  if (kind === 'transfer') {
    return {
      expense: t('expenses.direction.moneyOut'),
      income: t('expenses.direction.moneyIn'),
    };
  }
  return {
    expense: t('expenses.direction.expense'),
    income: t('expenses.direction.refund'),
  };
}

type FlowFilter = 'all' | CategoryKind;
const FLOW_FILTERS: readonly FlowFilter[] = [
  'all',
  'spend',
  'earning',
  'investment',
  'tax',
  'transfer',
];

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
  direction: TransactionDirection;
  note: string;
  date: string;
}

function emptyDraft(
  defaultCategoryId: string,
  direction: TransactionDirection = 'expense',
): DraftState {
  return {
    amount: '',
    categoryId: defaultCategoryId,
    direction,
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
  const [flow, setFlow] = useState<FlowFilter>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState>(() =>
    emptyDraft(categories[0]?.id ?? ''),
  );
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [paycheckOpen, setPaycheckOpen] = useState(false);

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const kindOf = (categoryId: string): CategoryKind =>
    categoryKind(catById.get(categoryId));

  // Filter by flow (category kind) and category, then bucket by calendar day,
  // newest day first.
  const grouped = useMemo(() => {
    const filtered = expenses.filter(
      (e) =>
        (filter === 'all' || e.categoryId === filter) &&
        (flow === 'all' || categoryKind(catById.get(e.categoryId)) === flow),
    );
    const sorted = [...filtered].sort((a, b) => b.date - a.date);
    const buckets = new Map<string, Expense[]>();
    for (const e of sorted) {
      const key = toDateInput(e.date);
      const list = buckets.get(key);
      if (list) list.push(e);
      else buckets.set(key, [e]);
    }
    return [...buckets.entries()];
  }, [expenses, filter, flow, catById]);

  function openAdd() {
    const firstId = categories[0]?.id ?? '';
    setEditingId(null);
    setDraft(emptyDraft(firstId, defaultDirectionFor(kindOf(firstId))));
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(e: Expense) {
    setEditingId(e.id);
    setDraft({
      amount: String(toMajor(e.amountMinor)),
      categoryId: e.categoryId,
      direction: e.direction ?? 'expense',
      note: e.note,
      date: toDateInput(e.date),
    });
    setError(null);
    setEditorOpen(true);
  }

  // Switching category re-defaults the direction to that kind's natural one
  // (so picking a Salary category flips to income, an investment to contribute).
  function selectCategory(categoryId: string) {
    setDraft((d) => ({
      ...d,
      categoryId,
      direction: defaultDirectionFor(kindOf(categoryId)),
    }));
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
      direction: draft.direction,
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
    <div className="mx-auto max-w-3xl space-y-6 px-4 pb-16 pt-8 md:pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl">{t('expenses.title')}</h1>
          <p className="text-sm text-ink/60">{t('expenses.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => setPaycheckOpen(true)}
            disabled={categories.length === 0}
          >
            <Banknote size={18} /> {t('paycheck.openButton')}
          </Button>
          {/* Mobile: a thumb-reachable floating button above the bottom tab
              bar (and the iOS home indicator). md+: back inline in the header. */}
          <Button
            onClick={openAdd}
            disabled={categories.length === 0}
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 rounded-full px-5 py-3.5 shadow-lg md:static md:z-auto md:rounded-xl md:px-4 md:py-2.5 md:shadow-soft"
          >
            <Plus size={18} /> {t('expenses.addButton')}
          </Button>
        </div>
      </div>

      {/* Flow + category filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t('expenses.filterFlowAria')}
        >
          {FLOW_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFlow(f)}
              aria-pressed={flow === f}
              className={
                flow === f
                  ? 'btn-primary px-3 py-1.5 text-xs'
                  : 'btn-secondary px-3 py-1.5 text-xs'
              }
            >
              {f === 'all' ? t('expenses.flow.all') : t(`expenses.flow.${f}`)}
            </button>
          ))}
        </div>
        <div className="w-full sm:max-w-xs">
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
                  const income = isIncome(e);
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
                      <span
                        className={clsx(
                          'shrink-0 text-sm font-semibold tabular-nums',
                          income ? 'text-brand-700' : 'text-ink',
                        )}
                      >
                        {income ? '+ ' : ''}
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
              onChange={(e) => selectCategory(e.target.value)}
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

          {(() => {
            const labels = directionLabels(kindOf(draft.categoryId), t);
            const options: TransactionDirection[] = ['expense', 'income'];
            return (
              <Field label={t('expenses.editor.directionLabel')}>
                <div className="flex gap-2" role="group">
                  {options.map((dir) => {
                    const active = draft.direction === dir;
                    return (
                      <button
                        key={dir}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDraft((d) => ({ ...d, direction: dir }))
                        }
                        className={clsx(
                          'flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition',
                          active
                            ? dir === 'income'
                              ? 'border-transparent bg-brand-600 text-white'
                              : 'border-transparent bg-ink text-white'
                            : 'border-black/10 text-ink/70 hover:bg-black/5',
                        )}
                      >
                        {labels[dir]}
                      </button>
                    );
                  })}
                </div>
              </Field>
            );
          })()}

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

      <PaycheckModal
        open={paycheckOpen}
        onClose={() => setPaycheckOpen(false)}
      />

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
