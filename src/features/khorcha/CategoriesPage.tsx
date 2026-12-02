/**
 * Khorcha categories — manage the buckets spending falls into.
 *
 * Each card shows the category's icon (in its colour), lifetime total, and — if
 * a monthly budget is set — a progress bar (with the percentage of budget used
 * for the current calendar month, turning terracotta once over budget). The
 * editor handles name, icon, colour, and an optional budget (entered in major
 * units, stored as minor via {@link toMinor}).
 */
import { useMemo, useState } from 'react';
import { format, startOfMonth, subMonths } from 'date-fns';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useTranslation, Trans } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { isIncome, windowBudgetMinor, windowMonthKeys } from '@/core/analytics';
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
import { clsx } from 'clsx';
import {
  CategoryIcon,
  COLOR_CHOICES,
  ICON_CHOICES,
} from './categoryIcons';
import type { Category, CategoryKind } from '@/core/types';

/** Category kinds offered in the editor, in display order. */
const CATEGORY_KINDS: readonly CategoryKind[] = [
  'spend',
  'earning',
  'investment',
  'tax',
  'transfer',
];

interface DraftState {
  name: string;
  icon: string;
  color: string;
  /** Which flow this category belongs to (ADR 0017). */
  kind: CategoryKind;
  /** Budget in major units as a raw input string; '' means no budget. */
  budget: string;
  /**
   * Per-month budget overrides as raw major-unit input strings, keyed by
   * "YYYY-MM". Only edited when Po - Switch is on; '' / absent means "use the
   * flat monthly budget for that month". See ADR 0015.
   */
  monthlyBudgets: Record<string, string>;
}

/** Friendly label for a "YYYY-MM" key, e.g. "Mar 2026". */
function formatMonthKey(key: string): string {
  const parts = key.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return key;
  return format(new Date(year, month - 1, 1), 'MMM yyyy');
}

/**
 * How many calendar months (including the current one) a budget card sums
 * spend over. Comparing against `monthlyBudget × months` shows whether spend
 * averages back to budget across a longer window — a single month may run
 * over or under, but the trend should settle near the budget.
 */
type BudgetPeriod = 1 | 3 | 6 | 12;
const BUDGET_PERIODS: readonly BudgetPeriod[] = [1, 3, 6, 12];

const FALLBACK_COLOR = COLOR_CHOICES[0] ?? '#0d9488';
const FALLBACK_ICON = ICON_CHOICES[0] ?? 'tag';

/**
 * `terracotta-600` — the palette's "alert" tone. Reused (instead of the
 * category's own colour) once spend crosses its monthly budget, so an
 * over-budget bar reads as a warning while staying on-theme.
 */
const OVER_BUDGET_COLOR = '#dc4332';

function emptyDraft(): DraftState {
  return {
    name: '',
    icon: FALLBACK_ICON,
    color: FALLBACK_COLOR,
    kind: 'spend',
    budget: '',
    monthlyBudgets: {},
  };
}

export function CategoriesPage() {
  const { t } = useTranslation('khorcha');

  const categories = useAppStore((s) => s.categories);
  const expenses = useAppStore((s) => s.expenses);
  const currency = useAppStore((s) => s.settings.defaultCurrency);
  const poSwitchEnabled = useAppStore((s) => s.settings.poSwitchEnabled ?? false);
  const addCategory = useAppStore((s) => s.addCategory);
  const updateCategory = useAppStore((s) => s.updateCategory);
  const deleteCategory = useAppStore((s) => s.deleteCategory);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [period, setPeriod] = useState<BudgetPeriod>(1);

  // Start of the window covering the last `period` calendar months, inclusive
  // of the current one (e.g. period 3 → this month + the two before it).
  const windowStart = useMemo(
    () => startOfMonth(subMonths(new Date(), period - 1)).getTime(),
    [period],
  );

  // The "YYYY-MM" months of the current window, editable in the Po - Switch
  // per-month budget grid.
  const editorMonths = useMemo(() => windowMonthKeys(period), [period]);

  // The budget controls only make sense once some category has a budget of
  // either kind, so the period selector stays hidden until then.
  const hasAnyBudget = categories.some(
    (c) =>
      c.budgetMinor != null ||
      (c.monthlyBudgets != null && Object.keys(c.monthlyBudgets).length > 0),
  );

  // Per-category money-in / money-out (lifetime and in-window) plus a txn count,
  // in one pass. Kept direction-aware so a card can show the right net figure
  // for its kind (spent, earned, or net invested — ADR 0017).
  const stats = useMemo(() => {
    const map = new Map<
      string,
      {
        inMinor: number;
        outMinor: number;
        count: number;
        windowInMinor: number;
        windowOutMinor: number;
      }
    >();
    for (const e of expenses) {
      const cur = map.get(e.categoryId) ?? {
        inMinor: 0,
        outMinor: 0,
        count: 0,
        windowInMinor: 0,
        windowOutMinor: 0,
      };
      const income = isIncome(e);
      const inWindow = e.date >= windowStart;
      if (income) {
        cur.inMinor += e.amountMinor;
        if (inWindow) cur.windowInMinor += e.amountMinor;
      } else {
        cur.outMinor += e.amountMinor;
        if (inWindow) cur.windowOutMinor += e.amountMinor;
      }
      cur.count += 1;
      map.set(e.categoryId, cur);
    }
    return map;
  }, [expenses, windowStart]);

  function openAdd() {
    setEditingId(null);
    setDraft(emptyDraft());
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(c: Category) {
    setEditingId(c.id);
    const monthlyBudgets: Record<string, string> = {};
    for (const [month, minor] of Object.entries(c.monthlyBudgets ?? {})) {
      monthlyBudgets[month] = String(toMajor(minor));
    }
    setDraft({
      name: c.name,
      icon: c.icon,
      color: c.color,
      kind: c.kind ?? 'spend',
      budget: c.budgetMinor != null ? String(toMajor(c.budgetMinor)) : '',
      monthlyBudgets,
    });
    setError(null);
    setEditorOpen(true);
  }

  async function handleSave() {
    const name = draft.name.trim();
    if (!name) {
      setError(t('categories.errors.nameRequired'));
      return;
    }
    // Budgets are a spend-only concept; earning/investment categories carry none.
    const isSpend = draft.kind === 'spend';
    const trimmedBudget = draft.budget.trim();
    const budgetMinor =
      !isSpend || trimmedBudget === '' ? undefined : toMinor(trimmedBudget);
    if (budgetMinor != null && budgetMinor < 0) {
      setError(t('categories.errors.budgetNegative'));
      return;
    }
    // Parse the per-month overrides, dropping blanks. Keys outside the current
    // window are preserved (they were loaded into the draft on open).
    const monthlyBudgets: Record<string, number> = {};
    if (isSpend) {
      for (const [month, raw] of Object.entries(draft.monthlyBudgets)) {
        const trimmed = raw.trim();
        if (trimmed === '') continue;
        const minor = toMinor(trimmed);
        if (minor < 0) {
          setError(t('categories.errors.budgetNegative'));
          return;
        }
        monthlyBudgets[month] = minor;
      }
    }
    const patch = {
      name,
      icon: draft.icon,
      color: draft.color,
      kind: draft.kind,
      budgetMinor,
      monthlyBudgets:
        isSpend && Object.keys(monthlyBudgets).length > 0
          ? monthlyBudgets
          : undefined,
    };
    if (editingId) {
      await updateCategory(editingId, patch);
    } else {
      await addCategory(patch);
    }
    setEditorOpen(false);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    await deleteCategory(pendingDelete.id);
    setPendingDelete(null);
  }

  const deleteCount = pendingDelete
    ? (stats.get(pendingDelete.id)?.count ?? 0)
    : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl">{t('categories.title')}</h1>
          <p className="text-sm text-ink/60">{t('categories.subtitle')}</p>
        </div>
        <Button onClick={openAdd}>
          <Plus size={18} /> {t('categories.newButton')}
        </Button>
      </div>

      {hasAnyBudget && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-ink/40">
            {t('categories.period.label')}
          </span>
          {BUDGET_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              aria-pressed={period === p}
              className={
                period === p
                  ? 'btn-primary px-3 py-1.5 text-xs'
                  : 'btn-secondary px-3 py-1.5 text-xs'
              }
            >
              {t(`categories.period.m${p}`)}
            </button>
          ))}
        </div>
      )}

      {categories.length === 0 ? (
        <EmptyState
          title={t('categories.empty.title')}
          description={t('categories.empty.description')}
          action={
            <Button onClick={openAdd}>
              <Plus size={18} /> {t('categories.newButton')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => {
            const s = stats.get(c.id);
            const kind = c.kind ?? 'spend';
            const inMinor = s?.inMinor ?? 0;
            const outMinor = s?.outMinor ?? 0;
            // Lifetime figure shown on the card, framed for the kind:
            //  spend → net spent, earning → net earned, investment → net
            //  deployed, tax → net paid, transfer → net out / net in.
            const signedNet =
              kind === 'earning' ? inMinor - outMinor : outMinor - inMinor;
            const netAmount =
              kind === 'transfer' ? Math.abs(signedNet) : signedNet;
            const amountLabelKey =
              kind === 'earning'
                ? 'categories.card.earnedLabel'
                : kind === 'investment'
                  ? 'categories.card.investedLabel'
                  : kind === 'tax'
                    ? 'categories.card.taxLabel'
                    : kind === 'transfer'
                      ? signedNet >= 0
                        ? 'categories.card.transferOutLabel'
                        : 'categories.card.transferInLabel'
                      : 'categories.card.totalLabel';
            const windowSpend =
              (s?.windowOutMinor ?? 0) - (s?.windowInMinor ?? 0);
            // Budgets are spend-only. Flat `budgetMinor × period`, or — when
            // Po - Switch is on — the sum of the window's per-month budgets.
            const budget =
              kind === 'spend'
                ? windowBudgetMinor(
                    {
                      budgetMinor: c.budgetMinor,
                      monthlyBudgets: c.monthlyBudgets,
                    },
                    period,
                    poSwitchEnabled,
                  )
                : null;
            // `rawPct` can exceed 100 (used for the label); `barPct` is clamped
            // so the fill never overflows its track.
            const rawPct =
              budget != null && budget > 0
                ? Math.round((windowSpend / budget) * 100)
                : null;
            const barPct = rawPct != null ? Math.min(100, rawPct) : null;
            const over = budget != null && windowSpend > budget;
            const windowLabel =
              period === 1
                ? t('common:labels.thisMonth')
                : t('categories.period.windowLast', { months: period });
            return (
              <Card key={c.id} className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${c.color}1a` }}
                  >
                    <CategoryIcon name={c.icon} color={c.color} size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-semibold text-ink">{c.name}</p>
                      {kind !== 'spend' && (
                        <span
                          className="chip shrink-0 text-[10px]"
                          style={{
                            backgroundColor: `${c.color}1a`,
                            color: c.color,
                          }}
                        >
                          {t(`categories.kind.${kind}`)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink/50">
                      {t(amountLabelKey, {
                        amount: formatMoney(netAmount, currency),
                      })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={t('categories.card.editAria', { name: c.name })}
                      className="rounded-full p-1.5 text-ink/50 hover:bg-black/5"
                      onClick={() => openEdit(c)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={t('categories.card.deleteAria', { name: c.name })}
                      className="rounded-full p-1.5 text-terracotta-500 hover:bg-terracotta-400/10"
                      onClick={() => setPendingDelete(c)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {rawPct != null && budget != null && (
                  <div>
                    <div className="mb-1 flex items-baseline justify-between text-xs">
                      <span className="text-ink/50">{windowLabel}</span>
                      <span
                        className={clsx(
                          'font-semibold tabular-nums',
                          over ? 'text-terracotta-600' : 'text-ink/70',
                        )}
                      >
                        {rawPct}%{over && ` ${t('categories.budget.overBudget')}`}
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-black/5"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={barPct ?? 0}
                      aria-label={t('categories.budget.progressAria', { name: c.name })}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: over ? OVER_BUDGET_COLOR : c.color,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs tabular-nums text-ink/50">
                      {formatMoney(windowSpend, currency)} /{' '}
                      {formatMoney(budget, currency)}
                    </p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / edit modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? t('categories.editor.titleEdit') : t('categories.editor.titleAdd')}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
        >
          <Field label={t('common:fields.name')} htmlFor="cat-name">
            <TextInput
              id="cat-name"
              type="text"
              placeholder={t('categories.editor.namePlaceholder')}
              autoFocus
              value={draft.name}
              onChange={(e) =>
                setDraft((d) => ({ ...d, name: e.target.value }))
              }
            />
          </Field>

          <Field
            label={t('categories.editor.kindLabel')}
            htmlFor="cat-kind"
            hint={t('categories.editor.kindHint')}
          >
            <Select
              id="cat-kind"
              value={draft.kind}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  kind: e.target.value as CategoryKind,
                }))
              }
            >
              {CATEGORY_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`categories.kind.${k}`)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t('categories.editor.iconLabel')}>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
              {ICON_CHOICES.map((name) => {
                const active = draft.icon === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    aria-pressed={active}
                    onClick={() => setDraft((d) => ({ ...d, icon: name }))}
                    className={clsx(
                      'flex aspect-square items-center justify-center rounded-xl border transition',
                      active
                        ? 'border-transparent ring-2 ring-brand-500'
                        : 'border-black/10 hover:bg-black/5',
                    )}
                    style={
                      active ? { backgroundColor: `${draft.color}1a` } : undefined
                    }
                  >
                    <CategoryIcon
                      name={name}
                      color={active ? draft.color : '#57534e'}
                      size={20}
                    />
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label={t('categories.editor.colourLabel')}>
            <div className="flex flex-wrap gap-2">
              {COLOR_CHOICES.map((color) => {
                const active = draft.color === color;
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Colour ${color}`}
                    aria-pressed={active}
                    onClick={() => setDraft((d) => ({ ...d, color }))}
                    className={clsx(
                      'h-8 w-8 rounded-full transition',
                      active
                        ? 'ring-2 ring-offset-2 ring-ink/40'
                        : 'hover:scale-110',
                    )}
                    style={{ backgroundColor: color }}
                  />
                );
              })}
            </div>
          </Field>

          {draft.kind === 'spend' && (
            <Field
              label={t('categories.editor.monthlyBudgetLabel')}
              htmlFor="cat-budget"
              hint={t('categories.editor.monthlyBudgetHint')}
            >
              <TextInput
                id="cat-budget"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="e.g. 5000"
                value={draft.budget}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, budget: e.target.value }))
                }
              />
            </Field>
          )}

          {draft.kind === 'spend' && poSwitchEnabled && (
            <Field
              label={t('categories.editor.monthlyBudgetsLabel')}
              hint={t('categories.editor.monthlyBudgetsHint')}
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {editorMonths.map((month) => (
                  <label key={month} className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-ink/50">
                      {formatMonthKey(month)}
                    </span>
                    <TextInput
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      aria-label={formatMonthKey(month)}
                      placeholder={draft.budget || '0'}
                      value={draft.monthlyBudgets[month] ?? ''}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          monthlyBudgets: {
                            ...d.monthlyBudgets,
                            [month]: e.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </Field>
          )}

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
              {editingId
                ? t('common:actions.saveChanges')
                : t('categories.editor.createButton')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={t('categories.delete.modalTitle')}
      >
        <p className="text-sm text-ink/70">
          {deleteCount > 0 ? (
            <Trans
              t={t}
              i18nKey="categories.delete.bodyWithExpenses"
              values={{
                name: pendingDelete?.name ?? '',
                n: deleteCount,
                expenseWord:
                  deleteCount === 1
                    ? t('categories.delete.expenseSingular')
                    : t('categories.delete.expensePlural'),
              }}
              components={{ strong: <strong /> }}
            />
          ) : (
            <Trans
              t={t}
              i18nKey="categories.delete.bodyNoExpenses"
              values={{ name: pendingDelete?.name ?? '' }}
              components={{ strong: <strong /> }}
            />
          )}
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
