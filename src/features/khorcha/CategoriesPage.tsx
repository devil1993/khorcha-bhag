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
import { startOfMonth } from 'date-fns';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useTranslation, Trans } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { formatMoney, toMajor, toMinor } from '@/core/money';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  TextInput,
} from '@/components/ui';
import { clsx } from 'clsx';
import {
  CategoryIcon,
  COLOR_CHOICES,
  ICON_CHOICES,
} from './categoryIcons';
import type { Category } from '@/core/types';

interface DraftState {
  name: string;
  icon: string;
  color: string;
  /** Budget in major units as a raw input string; '' means no budget. */
  budget: string;
}

const FALLBACK_COLOR = COLOR_CHOICES[0] ?? '#0d9488';
const FALLBACK_ICON = ICON_CHOICES[0] ?? 'tag';

/**
 * `terracotta-600` — the palette's "alert" tone. Reused (instead of the
 * category's own colour) once spend crosses its monthly budget, so an
 * over-budget bar reads as a warning while staying on-theme.
 */
const OVER_BUDGET_COLOR = '#dc4332';

function emptyDraft(): DraftState {
  return { name: '', icon: FALLBACK_ICON, color: FALLBACK_COLOR, budget: '' };
}

export function CategoriesPage() {
  const { t } = useTranslation('khorcha');

  const categories = useAppStore((s) => s.categories);
  const expenses = useAppStore((s) => s.expenses);
  const currency = useAppStore((s) => s.settings.defaultCurrency);
  const addCategory = useAppStore((s) => s.addCategory);
  const updateCategory = useAppStore((s) => s.updateCategory);
  const deleteCategory = useAppStore((s) => s.deleteCategory);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);

  const monthStart = useMemo(() => startOfMonth(new Date()).getTime(), []);

  // Per-category lifetime total, count, and current-month spend in one pass.
  const stats = useMemo(() => {
    const map = new Map<
      string,
      { total: number; count: number; month: number }
    >();
    for (const e of expenses) {
      const cur = map.get(e.categoryId) ?? { total: 0, count: 0, month: 0 };
      cur.total += e.amountMinor;
      cur.count += 1;
      if (e.date >= monthStart) cur.month += e.amountMinor;
      map.set(e.categoryId, cur);
    }
    return map;
  }, [expenses, monthStart]);

  function openAdd() {
    setEditingId(null);
    setDraft(emptyDraft());
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(c: Category) {
    setEditingId(c.id);
    setDraft({
      name: c.name,
      icon: c.icon,
      color: c.color,
      budget: c.budgetMinor != null ? String(toMajor(c.budgetMinor)) : '',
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
    const trimmedBudget = draft.budget.trim();
    const budgetMinor =
      trimmedBudget === '' ? undefined : toMinor(trimmedBudget);
    if (budgetMinor != null && budgetMinor < 0) {
      setError(t('categories.errors.budgetNegative'));
      return;
    }
    const patch = {
      name,
      icon: draft.icon,
      color: draft.color,
      budgetMinor,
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
            const total = s?.total ?? 0;
            const monthSpend = s?.month ?? 0;
            const budget = c.budgetMinor ?? null;
            // `rawPct` can exceed 100 (used for the label); `barPct` is clamped
            // so the fill never overflows its track.
            const rawPct =
              budget != null && budget > 0
                ? Math.round((monthSpend / budget) * 100)
                : null;
            const barPct = rawPct != null ? Math.min(100, rawPct) : null;
            const over = budget != null && monthSpend > budget;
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
                    <p className="truncate font-semibold text-ink">{c.name}</p>
                    <p className="text-xs text-ink/50">
                      {t('categories.card.totalLabel', {
                        amount: formatMoney(total, currency),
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
                      <span className="text-ink/50">{t('common:labels.thisMonth')}</span>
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
                      {formatMoney(monthSpend, currency)} /{' '}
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
