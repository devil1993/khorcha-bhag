/**
 * Ask (ADR 0026): type a question about your money, get the total and the
 * entries behind it. Models run on the device after a one-time, opt-in
 * download; nothing typed leaves the phone.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Download,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAppStore } from '@/app/store';
import { useAiProvider } from '@/ai/AiProviderContext';
import type { AiModel } from '@/ai/AiProvider';
import { APPROX_DOWNLOAD_MB } from '@/ai/models';
import { formatMoney } from '@/core/money';
import { Button, Card, TextInput } from '@/components/ui';
import { runAsk, viewOf, type AskResult } from './useAsk';

type ModelStatus =
  | { state: 'idle' }
  | { state: 'loading'; loaded: number; total: number }
  | { state: 'ready' }
  | { state: 'error' };

const MODELS: AiModel[] = ['embedder', 'llm'];
/** Longest list of entries shown under an answer. */
const LIST_LIMIT = 50;

function fmtDate(t: number, lang: string): string {
  return new Date(t).toLocaleDateString(lang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function AskPage({ now }: { now?: number }) {
  const { t, i18n } = useTranslation('ask');
  const ai = useAiProvider();
  const expenses = useAppStore((s) => s.expenses);
  const categories = useAppStore((s) => s.categories);
  const currency = useAppStore((s) => s.settings.defaultCurrency);
  const askModels = useAppStore((s) => s.settings.askModels);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [status, setStatus] = useState<Record<AiModel, ModelStatus>>(() => ({
    embedder: ai.isLoaded('embedder') ? { state: 'ready' } : { state: 'idle' },
    llm: ai.isLoaded('llm') ? { state: 'ready' } : { state: 'idle' },
  }));
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<AskResult | null>(null);
  const [loose, setLoose] = useState(false);

  async function loadModel(model: AiModel, remember: boolean) {
    setStatus((s) => ({
      ...s,
      [model]: { state: 'loading', loaded: 0, total: 0 },
    }));
    try {
      await ai.load(model, (p) =>
        setStatus((s) => ({ ...s, [model]: { state: 'loading', ...p } })),
      );
      setStatus((s) => ({ ...s, [model]: { state: 'ready' } }));
      if (remember) {
        const current = useAppStore.getState().settings.askModels ?? [];
        if (!current.includes(model))
          await updateSettings({ askModels: [...current, model] });
      }
    } catch {
      setStatus((s) => ({ ...s, [model]: { state: 'error' } }));
    }
  }

  // Models the user downloaded before start again from the browser cache.
  useEffect(() => {
    for (const m of askModels ?? []) {
      if (!ai.isLoaded(m)) void loadModel(m, false);
    }
    // Only on first render: later changes come from loadModel itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function ask(text: string) {
    if (!text.trim()) return;
    setBusy(true);
    setFailed(false);
    try {
      setResult(
        await runAsk(text, ai, expenses, categories, now ?? Date.now()),
      );
      setLoose(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  const view = useMemo(
    () => (result ? viewOf(result, categories, loose) : null),
    [result, categories, loose],
  );
  const catName = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const money = (minor: number) => formatMoney(minor, currency);
  const examples = t('examples', { returnObjects: true }) as string[];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-12">
      <header className="px-1">
        <h1 className="text-2xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-ink/60">{t('subtitle')}</p>
      </header>

      <Card className="space-y-3">
        <div>
          <h2 className="text-lg">{t('models.title')}</h2>
          <p className="mt-0.5 text-sm text-ink/60">
            {t('models.description')}
          </p>
        </div>
        {MODELS.map((m) => (
          <ModelRow
            key={m}
            name={t(`models.${m}.name`)}
            purpose={t(`models.${m}.purpose`)}
            sizeMb={APPROX_DOWNLOAD_MB[m]}
            status={status[m]}
            onLoad={() => void loadModel(m, true)}
          />
        ))}
      </Card>

      <Card className="space-y-3">
        <form onSubmit={onSubmit} className="flex gap-2">
          <TextInput
            aria-label={t('input.label')}
            placeholder={t('input.placeholder')}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={busy || !question.trim()}>
            {busy ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Search size={16} />
            )}
            {t('input.ask')}
          </Button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip bg-parchment text-ink/70 hover:bg-brand-50"
              onClick={() => {
                setQuestion(ex);
                void ask(ex);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
        {busy && <p className="text-sm text-ink/60">{t('thinking')}</p>}
        {failed && <p className="text-sm text-terracotta-600">{t('failed')}</p>}
      </Card>

      {result && view && (
        <Card>
          <div
            className="space-y-4"
            aria-live="polite"
            data-testid="ask-answer"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">
                {t(`headline.${result.headline}`, {
                  about: result.query.about || t('headline.everything'),
                })}
              </p>
              <p
                className="mt-1 text-3xl font-bold text-ink"
                data-testid="ask-total"
              >
                {money(
                  result.headline === 'spend'
                    ? view.totals.spentMinor
                    : result.headline === 'earning'
                      ? view.totals.earnedMinor
                      : result.headline === 'investment'
                        ? view.totals.investedMinor
                        : view.totals.taxMinor,
                )}
              </p>
              <p className="text-sm text-ink/60">
                {t('period', {
                  start: fmtDate(result.window.start, i18n.language),
                  end: fmtDate(result.window.end, i18n.language),
                  count: view.entries.length,
                })}
              </p>
            </div>

            <OtherTotals result={result} totals={view.totals} money={money} />

            <p className="flex items-start gap-1.5 text-xs text-ink/50">
              <Sparkles size={14} className="mt-0.5 shrink-0" />
              {t('understood', {
                flow: t(`flow.${result.query.flow}`),
                about: result.query.about || t('headline.everything'),
                readBy: t(`readBy.${result.readBy}`),
                matchedBy: t(`matchedBy.${result.matchedBy}`),
              })}
            </p>

            {result.query.about && (
              <label className="flex items-center gap-2 text-sm text-ink/70">
                <input
                  type="checkbox"
                  checked={loose}
                  onChange={(e) => setLoose(e.target.checked)}
                />
                {t('loose')}
              </label>
            )}

            {view.entries.length === 0 ? (
              <p className="text-sm text-ink/60">{t('noMatches')}</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {view.entries.slice(0, LIST_LIMIT).map(({ expense, score }) => (
                  <li
                    key={expense.id}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink/80">
                        {expense.note || catName.get(expense.categoryId)}
                      </p>
                      <p className="text-xs text-ink/50">
                        {catName.get(expense.categoryId)} ·{' '}
                        {fmtDate(expense.date, i18n.language)}
                        {result.query.about && score < 1 && (
                          <>
                            {' '}
                            ·{' '}
                            {t('similarity', { pct: Math.round(score * 100) })}
                          </>
                        )}
                      </p>
                    </div>
                    <span
                      className={clsx(
                        'shrink-0 font-semibold',
                        expense.direction === 'income'
                          ? 'text-brand-700'
                          : 'text-ink',
                      )}
                    >
                      {money(expense.amountMinor)}
                    </span>
                  </li>
                ))}
                {view.entries.length > LIST_LIMIT && (
                  <li className="py-2 text-xs text-ink/50">
                    {t('more', { count: view.entries.length - LIST_LIMIT })}
                  </li>
                )}
              </ul>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function OtherTotals({
  result,
  totals,
  money,
}: {
  result: AskResult;
  totals: ReturnType<typeof viewOf>['totals'];
  money: (m: number) => string;
}) {
  const { t } = useTranslation('ask');
  const rows = (
    [
      ['spend', totals.spentMinor],
      ['earning', totals.earnedMinor],
      ['investment', totals.investedMinor],
      ['tax', totals.taxMinor],
    ] as const
  ).filter(([k, v]) => k !== result.headline && v !== 0);
  if (rows.length === 0 && totals.withdrawnMinor === 0) return null;
  return (
    <ul className="space-y-0.5 text-sm text-ink/70">
      {rows.map(([k, v]) => (
        <li key={k}>{t(`also.${k}`, { amount: money(v) })}</li>
      ))}
      {totals.withdrawnMinor > 0 && (
        <li>{t('also.withdrawn', { amount: money(totals.withdrawnMinor) })}</li>
      )}
    </ul>
  );
}

function ModelRow({
  name,
  purpose,
  sizeMb,
  status,
  onLoad,
}: {
  name: string;
  purpose: string;
  sizeMb: number;
  status: ModelStatus;
  onLoad: () => void;
}) {
  const { t } = useTranslation('ask');
  const pct =
    status.state === 'loading' && status.total > 0
      ? Math.round((status.loaded / status.total) * 100)
      : null;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-black/5 bg-parchment/60 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-sm">
        <p className="font-semibold text-ink/80">{name}</p>
        <p className="text-ink/60">{purpose}</p>
      </div>
      {status.state === 'ready' ? (
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-700">
          <CheckCircle2 size={16} />
          {t('models.ready')}
        </span>
      ) : status.state === 'loading' ? (
        <span className="flex shrink-0 items-center gap-1 text-sm text-ink/60">
          <Loader2 size={16} className="animate-spin" />
          {pct === null
            ? t('models.starting')
            : t('models.downloading', { pct })}
        </span>
      ) : (
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Button variant="secondary" onClick={onLoad}>
            <Download size={16} />
            {t('models.download', { mb: sizeMb })}
          </Button>
          {status.state === 'error' && (
            <span className="text-xs text-terracotta-600">
              {t('models.error')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
