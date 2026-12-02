/**
 * Paycheck entry (ADR 0021): enter one payslip — gross pay, deductions and an
 * optional employer contribution — and save it as linked transactions. The
 * maths lives in `core/paycheck.ts`; this file only collects input.
 *
 * The form opens pre-filled from the last saved paycheck
 * (`Settings.paycheckTemplate`), so a monthly salary is a date check and Save.
 */
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { clsx } from 'clsx';
import { useAppStore } from '@/app/store';
import { categoryKind } from '@/core/analytics';
import { newId } from '@/core/id';
import { formatMoney, toMajor, toMinor } from '@/core/money';
import {
  buildPaycheckEntries,
  paycheckTakeHomeMinor,
  validatePaycheck,
} from '@/core/paycheck';
import { Button, Field, Modal, Select, TextInput } from '@/components/ui';
import type { Category, PaycheckTemplate } from '@/core/types';

interface DeductionDraft {
  key: string;
  categoryId: string;
  amount: string;
  note: string;
}

interface PaycheckDraft {
  date: string;
  earningCategoryId: string;
  gross: string;
  note: string;
  deductions: DeductionDraft[];
  employerAmount: string;
  employerCategoryId: string;
  credited: string;
}

function amountString(minor: number): string {
  return String(toMajor(minor));
}

function draftFrom(
  template: PaycheckTemplate | undefined,
  categories: Category[],
): PaycheckDraft {
  const firstOf = (kind: ReturnType<typeof categoryKind>) =>
    categories.find((c) => categoryKind(c) === kind)?.id ?? '';
  return {
    date: format(new Date(), 'yyyy-MM-dd'),
    earningCategoryId: template?.earningCategoryId ?? firstOf('earning'),
    gross: template ? amountString(template.grossMinor) : '',
    note: template?.note ?? '',
    deductions: (template?.deductions ?? []).map((d) => ({
      key: newId(),
      categoryId: d.categoryId,
      amount: amountString(d.amountMinor),
      note: d.note,
    })),
    employerAmount: template?.employer
      ? amountString(template.employer.amountMinor)
      : '',
    employerCategoryId:
      template?.employer?.investmentCategoryId ?? firstOf('investment'),
    credited: '',
  };
}

function toTemplate(d: PaycheckDraft): PaycheckTemplate {
  const employerMinor = d.employerAmount.trim() ? toMinor(d.employerAmount) : 0;
  return {
    earningCategoryId: d.earningCategoryId,
    grossMinor: toMinor(d.gross),
    note: d.note.trim(),
    deductions: d.deductions.map((x) => ({
      categoryId: x.categoryId,
      amountMinor: toMinor(x.amount),
      note: x.note.trim(),
    })),
    employer:
      employerMinor > 0
        ? { amountMinor: employerMinor, investmentCategoryId: d.employerCategoryId }
        : undefined,
  };
}

export function PaycheckModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('khorcha');
  const categories = useAppStore((s) => s.categories);
  const currency = useAppStore((s) => s.settings.defaultCurrency);
  const template = useAppStore((s) => s.settings.paycheckTemplate);
  const addExpense = useAppStore((s) => s.addExpense);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [draft, setDraft] = useState<PaycheckDraft>(() =>
    draftFrom(template, categories),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Re-seed from the latest template each time the form opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(draftFrom(template, categories));
      setError(null);
    }
  }

  const earningCats = categories.filter((c) => categoryKind(c) === 'earning');
  const investmentCats = categories.filter(
    (c) => categoryKind(c) === 'investment',
  );
  // Deductions can go to tax, investment or (for e.g. a canteen deduction)
  // spend categories, grouped so the right one is easy to find.
  const deductionGroups = (['tax', 'investment', 'spend'] as const)
    .map((kind) => ({
      kind,
      cats: categories.filter((c) => categoryKind(c) === kind),
    }))
    .filter((g) => g.cats.length > 0);

  const takeHome = useMemo(
    () => paycheckTakeHomeMinor(toTemplate(draft)),
    [draft],
  );
  const creditedMinor = draft.credited.trim() ? toMinor(draft.credited) : null;
  const diff = creditedMinor != null ? creditedMinor - takeHome : null;

  function patchDeduction(key: string, patch: Partial<DeductionDraft>) {
    setDraft((d) => ({
      ...d,
      deductions: d.deductions.map((x) =>
        x.key === key ? { ...x, ...patch } : x,
      ),
    }));
  }

  async function handleSave() {
    const p = toTemplate(draft);
    const problem = validatePaycheck(p, categories);
    if (problem) {
      setError(t(`paycheck.errors.${problem}`));
      return;
    }
    setSaving(true);
    try {
      const entries = buildPaycheckEntries(p, {
        date: new Date(`${draft.date}T00:00:00`).getTime() || Date.now(),
        currency,
        groupId: newId(),
        employerNote: t('paycheck.employerNote'),
      });
      for (const e of entries) await addExpense(e);
      await updateSettings({ paycheckTemplate: p });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('paycheck.title')}>
      {earningCats.length === 0 ? (
        <p className="text-sm text-ink/70">{t('paycheck.needEarning')}</p>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
        >
          {template && (
            <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
              {t('paycheck.prefilled')}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('common:fields.date')} htmlFor="pay-date">
              <TextInput
                id="pay-date"
                type="date"
                value={draft.date}
                onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
              />
            </Field>
            <Field label={t('paycheck.earningCategory')} htmlFor="pay-earning">
              <Select
                id="pay-earning"
                value={draft.earningCategoryId}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, earningCategoryId: e.target.value }))
                }
              >
                {earningCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field
            label={t('paycheck.gross')}
            htmlFor="pay-gross"
            hint={t('paycheck.grossHint')}
          >
            <TextInput
              id="pay-gross"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={draft.gross}
              onChange={(e) => setDraft((d) => ({ ...d, gross: e.target.value }))}
            />
          </Field>

          <Field
            label={t('common:fields.note')}
            htmlFor="pay-note"
            hint={t('common:labels.optional')}
          >
            <TextInput
              id="pay-note"
              type="text"
              placeholder={t('paycheck.notePlaceholder')}
              value={draft.note}
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            />
          </Field>

          <fieldset className="space-y-2">
            <legend className="label">{t('paycheck.deductions')}</legend>
            <p className="text-xs text-ink/50">{t('paycheck.deductionsHint')}</p>
            {draft.deductions.map((x, i) => (
              <div
                key={x.key}
                className="grid grid-cols-[1fr_7rem_auto] items-center gap-2"
              >
                <Select
                  aria-label={t('paycheck.deductionCategoryAria', { n: i + 1 })}
                  value={x.categoryId}
                  onChange={(e) =>
                    patchDeduction(x.key, { categoryId: e.target.value })
                  }
                >
                  <option value="" disabled>
                    {t('expenses.editor.categoryPlaceholder')}
                  </option>
                  {deductionGroups.map((g) => (
                    <optgroup key={g.kind} label={t(`categories.kind.${g.kind}`)}>
                      {g.cats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
                <TextInput
                  aria-label={t('paycheck.deductionAmountAria', { n: i + 1 })}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={x.amount}
                  onChange={(e) => patchDeduction(x.key, { amount: e.target.value })}
                />
                <button
                  type="button"
                  aria-label={t('paycheck.removeDeduction', { n: i + 1 })}
                  className="rounded-full p-1.5 text-terracotta-500 hover:bg-terracotta-400/10"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      deductions: d.deductions.filter((y) => y.key !== x.key),
                    }))
                  }
                >
                  <Trash2 size={16} />
                </button>
                <TextInput
                  aria-label={t('paycheck.deductionNoteAria', { n: i + 1 })}
                  className="col-span-2 text-sm"
                  type="text"
                  placeholder={t('paycheck.deductionNotePlaceholder')}
                  value={x.note}
                  onChange={(e) => patchDeduction(x.key, { note: e.target.value })}
                />
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setDraft((d) => ({
                  ...d,
                  deductions: [
                    ...d.deductions,
                    {
                      key: newId(),
                      categoryId: deductionGroups[0]?.cats[0]?.id ?? '',
                      amount: '',
                      note: '',
                    },
                  ],
                }))
              }
            >
              <Plus size={16} /> {t('paycheck.addDeduction')}
            </Button>
          </fieldset>

          {investmentCats.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="label">{t('paycheck.employer')}</legend>
              <p className="text-xs text-ink/50">{t('paycheck.employerHint')}</p>
              <div className="grid grid-cols-[1fr_7rem] gap-2">
                <Select
                  aria-label={t('paycheck.employerCategoryAria')}
                  value={draft.employerCategoryId}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, employerCategoryId: e.target.value }))
                  }
                >
                  {investmentCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <TextInput
                  aria-label={t('paycheck.employerAmountAria')}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={draft.employerAmount}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, employerAmount: e.target.value }))
                  }
                />
              </div>
            </fieldset>
          )}

          <div className="rounded-xl bg-black/5 p-3 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-ink/70">{t('paycheck.takeHome')}</span>
              <span
                className={clsx(
                  'font-semibold tabular-nums',
                  takeHome < 0 && 'text-terracotta-600',
                )}
                data-testid="paycheck-take-home"
              >
                {formatMoney(takeHome, currency)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-[1fr_7rem] items-center gap-2">
              <label className="text-xs text-ink/60" htmlFor="pay-credited">
                {t('paycheck.credited')}
              </label>
              <TextInput
                id="pay-credited"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder={t('common:labels.optional')}
                value={draft.credited}
                onChange={(e) => setDraft((d) => ({ ...d, credited: e.target.value }))}
              />
            </div>
            {diff != null && (
              <p
                className={clsx(
                  'mt-1 text-xs',
                  diff === 0 ? 'text-brand-700' : 'text-terracotta-600',
                )}
              >
                {diff === 0
                  ? t('paycheck.matches')
                  : t(diff > 0 ? 'paycheck.creditedMore' : 'paycheck.creditedLess', {
                      amount: formatMoney(Math.abs(diff), currency),
                    })}
              </p>
            )}
          </div>

          {error && <p className="text-sm text-terracotta-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {t('paycheck.save')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
