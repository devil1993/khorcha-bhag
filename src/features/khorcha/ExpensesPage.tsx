/**
 * Khorcha expenses — the full ledger.
 *
 * Lists every expense grouped by day (newest first) with quick edit/delete, a
 * category filter, and an add/edit modal. Amounts cross the major↔minor
 * boundary here via {@link toMinor} / {@link toMajor}; everything stored is
 * integer minor units.
 */
import { useCallback, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Banknote,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { clsx } from 'clsx';
import { useAppStore } from '@/app/store';
import { categoryKind, isIncome } from '@/core/analytics';
import { formatMoney, toMajor, toMinor } from '@/core/money';
import {
  DEFAULT_EXPENSE_QUERY,
  activeQueryCount,
  hasQueryFilters,
  queryExpenses,
} from '@/core/expenseQuery';
import type { ExpenseQuery, ExpenseSortKey } from '@/core/expenseQuery';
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

/** Parse an optional amount bound typed in major units; blank/invalid = none. */
function boundFromInput(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return toMinor(n);
}

const SORT_KEYS: readonly ExpenseSortKey[] = ['date', 'amount', 'description'];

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
  const { t, i18n } = useTranslation('khorcha');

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
  // "Filter & sort" panel: collapsed by default; empty = the default list.
  const [refineOpen, setRefineOpen] = useState(false);
  const [minInput, setMinInput] = useState('');
  const [maxInput, setMaxInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [sortKey, setSortKey] = useState<ExpenseSortKey>(
    DEFAULT_EXPENSE_QUERY.sortKey,
  );
  const [sortDirection, setSortDirection] = useState(
    DEFAULT_EXPENSE_QUERY.sortDirection,
  );

  const query: ExpenseQuery = {
    minMinor: boundFromInput(minInput),
    maxMinor: boundFromInput(maxInput),
    text: textInput,
    sortKey,
    sortDirection,
  };
  const activeCount = activeQueryCount(query);

  function resetRefine() {
    setMinInput('');
    setMaxInput('');
    setTextInput('');
    setSortKey(DEFAULT_EXPENSE_QUERY.sortKey);
    setSortDirection(DEFAULT_EXPENSE_QUERY.sortDirection);
  }

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const kindOf = (categoryId: string): CategoryKind =>
    categoryKind(catById.get(categoryId));

  // The text a row shows as its description: the note, else the category.
  const describe = useCallback(
    (e: Expense): string =>
      e.note || catById.get(e.categoryId)?.name || t('expenses.row.fallback'),
    [catById, t],
  );

  // Filter by flow (category kind), category and the panel's refinements, then
  // sort. A date sort keeps the day groups (newest or oldest day first); amount
  // and description sorts read as one flat list, each row showing its date.
  const { minMinor, maxMinor } = query;
  const listed = useMemo(() => {
    const filtered = expenses.filter(
      (e) =>
        (filter === 'all' || e.categoryId === filter) &&
        (flow === 'all' || categoryKind(catById.get(e.categoryId)) === flow),
    );
    return queryExpenses(
      filtered,
      { minMinor, maxMinor, text: textInput, sortKey, sortDirection },
      describe,
      i18n.language,
    );
  }, [
    expenses,
    filter,
    flow,
    catById,
    minMinor,
    maxMinor,
    textInput,
    sortKey,
    sortDirection,
    describe,
    i18n.language,
  ]);

  const groupByDay = sortKey === 'date';
  const grouped = useMemo(() => {
    const buckets = new Map<string, Expense[]>();
    for (const e of listed) {
      const key = toDateInput(e.date);
      const list = buckets.get(key);
      if (list) list.push(e);
      else buckets.set(key, [e]);
    }
    return [...buckets.entries()];
  }, [listed]);

  function renderRow(e: Expense, showDate: boolean) {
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
            {describe(e)}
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
          {showDate && (
            <span className="mt-0.5 block text-xs text-ink/50">
              {format(new Date(e.date), 'd MMM yyyy')}
            </span>
          )}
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
  }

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

      {/* Filter & sort panel: collapsed by default so the list looks as it
          always has until someone asks for more. */}
      <div className="card p-0">
        <button
          type="button"
          aria-expanded={refineOpen}
          aria-controls="expenses-refine"
          onClick={() => setRefineOpen((o) => !o)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-ink"
        >
          <SlidersHorizontal size={16} className="text-ink/60" />
          <span className="flex-1">{t('expenses.refine.toggle')}</span>
          {activeCount > 0 && (
            <span
              className="chip bg-brand-600/10 text-brand-700"
              aria-label={t('expenses.refine.activeAria', { count: activeCount })}
            >
              {activeCount}
            </span>
          )}
          {refineOpen ? (
            <ChevronUp size={16} className="text-ink/50" />
          ) : (
            <ChevronDown size={16} className="text-ink/50" />
          )}
        </button>
        {refineOpen && (
          <div
            id="expenses-refine"
            className="space-y-4 border-t border-black/5 px-4 pb-4 pt-3"
          >
            <Field label={t('expenses.refine.searchLabel')} htmlFor="refine-text">
              <TextInput
                id="refine-text"
                type="search"
                placeholder={t('expenses.refine.searchPlaceholder')}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('expenses.refine.minLabel')} htmlFor="refine-min">
                <TextInput
                  id="refine-min"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder={t('expenses.refine.anyAmount')}
                  value={minInput}
                  onChange={(e) => setMinInput(e.target.value)}
                />
              </Field>
              <Field label={t('expenses.refine.maxLabel')} htmlFor="refine-max">
                <TextInput
                  id="refine-max"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder={t('expenses.refine.anyAmount')}
                  value={maxInput}
                  onChange={(e) => setMaxInput(e.target.value)}
                />
              </Field>
            </div>
            <Field label={t('expenses.refine.sortLabel')} htmlFor="refine-sort">
              <div className="flex gap-2">
                <Select
                  id="refine-sort"
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as ExpenseSortKey)}
                >
                  {SORT_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {t(`expenses.refine.sortBy.${k}`)}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() =>
                    setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
                  }
                  className="btn-secondary shrink-0 px-3 py-2 text-xs"
                >
                  {sortDirection === 'asc' ? (
                    <ArrowUpNarrowWide size={16} />
                  ) : (
                    <ArrowDownWideNarrow size={16} />
                  )}
                  {t(`expenses.refine.order.${sortKey}.${sortDirection}`)}
                </button>
              </div>
            </Field>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-ink/60" aria-live="polite">
                {t('expenses.refine.resultCount', { count: listed.length })}
              </p>
              <Button
                type="button"
                variant="ghost"
                className="px-3 py-1.5 text-xs"
                onClick={resetRefine}
                disabled={activeCount === 0}
              >
                {t('expenses.refine.reset')}
              </Button>
            </div>
          </div>
        )}
      </div>

      {listed.length === 0 ? (
        <EmptyState
          title={
            filter !== 'all'
              ? t('expenses.empty.titleFiltered')
              : hasQueryFilters(query)
                ? t('expenses.empty.titleRefined')
                : t('expenses.empty.titleAll')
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
      ) : !groupByDay ? (
        <Card className="divide-y divide-black/5 p-0">
          {listed.map((e) => renderRow(e, true))}
        </Card>
      ) : (
        <div className="space-y-5">
          {grouped.map(([day, items]) => (
            <section key={day}>
              <h2 className="mb-2 text-sm font-semibold text-ink/50">
                {format(new Date(`${day}T00:00:00`), 'EEEE, d MMM yyyy')}
              </h2>
              <Card className="divide-y divide-black/5 p-0">
                {items.map((e) => renderRow(e, false))}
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
