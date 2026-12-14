/**
 * Khorcha dashboard — an at-a-glance view of personal spending.
 *
 * Pulls raw expenses/categories from the store and leans on the pure analytics
 * helpers for every aggregate, so this file stays presentational. A time-range
 * selector scopes all of the figures and charts.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { format, startOfMonth, subMonths } from 'date-fns';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Banknote,
  PiggyBank,
  EyeOff,
  Layers,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { formatMoney, toMajor } from '@/core/money';
import {
  budgetSummary,
  categoryKind,
  earningsTotalMinor,
  excludeCategories,
  filterByDateRange,
  investmentFlowsMinor,
  investmentNetMinor,
  isIncome,
  leftOverMinor,
  savingsMinor,
  monthKeyOf,
  monthWindow,
  percentChange,
  previousComparableWindow,
  shiftMonthKey,
  taxTotalMinor,
  spendByCategory,
  spendByMonth,
  spendTotalMinor,
} from '@/core/analytics';
import { Button, Card, EmptyState } from '@/components/ui';
import { BackupReminder } from '@/components/BackupReminder';
import { CategoryIcon } from './categoryIcons';
import type { BudgetSummary, DateWindow } from '@/core/analytics';
import type { Category, Expense } from '@/core/types';

/** The dashboard's period: one calendar month, the last 3 months, or all time. */
type Range = { kind: 'month'; key: string } | { kind: '3months' } | { kind: 'all' };

/** Inclusive [start, end] epoch-ms window for a range, plus its day span. */
function rangeWindow(range: Range): DateWindow {
  const now = Date.now();
  if (range.kind === 'month') return monthWindow(range.key, now);
  if (range.kind === 'all') {
    // A very early start so filterByDateRange keeps everything.
    return { start: 0, end: now, days: 1 };
  }
  const start = startOfMonth(subMonths(new Date(), 2)).getTime();
  return { start, end: now, days: Math.max(1, Math.ceil((now - start) / 86_400_000)) };
}

/** Short, localised month label, e.g. "Nov 2026". */
function monthLabel(key: string, lang: string): string {
  return new Date(`${key}-01T00:00:00`).toLocaleDateString(lang, {
    month: 'short',
    year: 'numeric',
  });
}

export function DashboardPage() {
  const { t, i18n } = useTranslation('khorcha');

  const expenses = useAppStore((s) => s.expenses);
  const categories = useAppStore((s) => s.categories);
  const currency = useAppStore((s) => s.settings.defaultCurrency);
  const hiddenChartCategoryIds = useAppStore(
    (s) => s.settings.hiddenChartCategoryIds,
  );
  const updateSettings = useAppStore((s) => s.updateSettings);
  const poSwitchEnabled = useAppStore(
    (s) => s.settings.poSwitchEnabled ?? false,
  );
  const openingBalance = useAppStore((s) => s.settings.openingBalance);

  const [range, setRange] = useState<Range>(() => ({
    kind: 'month',
    key: monthKeyOf(Date.now()),
  }));

  const scoped = useMemo(() => {
    const { start, end, days } = rangeWindow(range);
    // "All time" spans from the oldest expense, for a meaningful daily average.
    const effectiveDays =
      range.kind === 'all' && expenses.length > 0
        ? Math.max(
            1,
            Math.ceil(
              (end - Math.min(...expenses.map((e) => e.date))) / 86_400_000,
            ),
          )
        : days;
    const filtered = filterByDateRange(expenses, start, end);
    return { filtered, days: effectiveDays, end };
  }, [expenses, range]);

  const slices = useMemo(
    () => spendByCategory(scoped.filtered, categories),
    [scoped.filtered, categories],
  );

  // Categories the user has hidden. The pie, its percentages and every spend
  // figure (total, average, top category, trend) use only the *visible*
  // categories, so removing a dominant one (e.g. tax) lets the rest read
  // clearly. "Left over" still counts everything (ADR 0018).
  const hidden = useMemo(
    () => new Set(hiddenChartCategoryIds ?? []),
    [hiddenChartCategoryIds],
  );
  const visibleSlices = useMemo(
    () => slices.filter((s) => !hidden.has(s.categoryId)),
    [slices, hidden],
  );
  const visibleExpenses = useMemo(
    () => excludeCategories(scoped.filtered, hidden),
    [scoped.filtered, hidden],
  );
  const visibleTotal = useMemo(
    () => visibleSlices.reduce((sum, s) => sum + s.totalMinor, 0),
    [visibleSlices],
  );

  function toggleSlice(categoryId: string) {
    const next = new Set(hidden);
    if (next.has(categoryId)) next.delete(categoryId);
    else next.add(categoryId);
    void updateSettings({ hiddenChartCategoryIds: [...next] });
  }

  const monthly = useMemo(
    () => spendByMonth(visibleExpenses, categories),
    [visibleExpenses, categories],
  );

  const total = spendTotalMinor(visibleExpenses, categories);
  const hiddenSpend = spendTotalMinor(scoped.filtered, categories) - total;
  // Earned is shown as take-home: earnings minus net tax (ADR 0019).
  const tax = taxTotalMinor(scoped.filtered, categories);
  const earned = earningsTotalMinor(scoped.filtered, categories) - tax;
  const invested = investmentNetMinor(scoped.filtered, categories);
  const flows = investmentFlowsMinor(scoped.filtered, categories);
  const leftOver = leftOverMinor(scoped.filtered, categories);
  // Savings at the end of the chosen period, when an opening balance is set
  // (ADR 0023). Uses every entry since the opening date, like Left over.
  const savings = savingsMinor(expenses, categories, openingBalance, scoped.end);
  const avgPerDay = scoped.days > 0 ? Math.round(total / scoped.days) : 0;
  // Budget progress over the visible spend categories. "All time" has no
  // natural budget window, so it shows none.
  const budget =
    range.kind === 'all'
      ? null
      : budgetSummary(
          visibleExpenses,
          categories.filter((c) => !hidden.has(c.id)),
          range.kind === 'month' ? 1 : 3,
          poSwitchEnabled,
          range.kind === 'month' ? monthWindow(range.key).start : Date.now(),
        );

  // Month view: compare visible spend with the previous month — up to the same
  // day when this month is still in progress (ADR 0022).
  const comparison = useMemo(() => {
    if (range.kind !== 'month') return null;
    const prev = previousComparableWindow(range.key);
    const prevSpend = spendTotalMinor(
      excludeCategories(filterByDateRange(expenses, prev.start, prev.end), hidden),
      categories,
    );
    const pct = percentChange(total, prevSpend);
    if (pct == null) return null;
    const month = monthLabel(shiftMonthKey(range.key, -1), i18n.language);
    const partial = range.key === monthKeyOf(Date.now());
    const key =
      pct === 0
        ? 'same'
        : pct > 0
          ? partial ? 'moreSoFar' : 'more'
          : partial ? 'lessSoFar' : 'less';
    return { pct, text: t(`dashboard.compare.${key}`, { pct: Math.abs(pct), month }) };
  }, [range, expenses, hidden, categories, total, t, i18n.language]);
  const recent = useMemo(
    () => [...scoped.filtered].sort((a, b) => b.date - a.date).slice(0, 8),
    [scoped.filtered],
  );

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Friendly month labels for the trend chart's X axis.
  const trendData = useMemo(
    () =>
      monthly.map((p) => ({
        label: format(new Date(`${p.month}-01T00:00:00`), 'MMM'),
        amount: toMajor(p.totalMinor),
      })),
    [monthly],
  );

  if (expenses.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Header range={range} onRange={setRange} />

      <BackupReminder />
        <EmptyState
          icon={<Wallet size={36} />}
          title={t('dashboard.empty.title')}
          description={t('dashboard.empty.description')}
          action={
            <Link to="/khorcha/expenses">
              <Button>{t('dashboard.empty.action')}</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <Header range={range} onRange={setRange} />

      {/* Headline numbers (ADR 0020): Spent with budget progress, Take-home,
          Left over. Everything else lives in the sections below. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          className="col-span-2 lg:col-span-1"
          icon={<Wallet size={18} />}
          label={t('dashboard.stats.spent')}
          value={formatMoney(total, currency)}
          sub={t('dashboard.stats.perDay', {
            amount: formatMoney(avgPerDay, currency),
          })}
          tone="brand"
        >
          {comparison && (
            <p
              className={clsx(
                'text-xs font-medium',
                comparison.pct > 0 ? 'text-terracotta-600' : 'text-brand-700',
              )}
            >
              {comparison.pct > 0 ? '▲ ' : comparison.pct < 0 ? '▼ ' : ''}
              {comparison.text}
            </p>
          )}
          {hiddenSpend !== 0 && (
            <p className="text-xs text-ink/50">
              {t('dashboard.stats.hiddenExcluded', {
                amount: formatMoney(hiddenSpend, currency),
              })}
            </p>
          )}
          {budget && <BudgetBar summary={budget} currency={currency} />}
        </StatCard>
        <StatCard
          icon={<Banknote size={18} />}
          label={t('dashboard.stats.takeHome')}
          value={formatMoney(earned, currency)}
          sub={
            tax !== 0
              ? t('dashboard.stats.afterTax', {
                  amount: formatMoney(tax, currency),
                })
              : undefined
          }
          tone="turmeric"
        />
        <StatCard
          icon={<PiggyBank size={18} />}
          label={t('dashboard.stats.invested')}
          value={formatMoney(invested, currency)}
          sub={t('dashboard.stats.investedFlows', {
            contributed: formatMoney(flows.contributedMinor, currency),
            withdrawn: formatMoney(flows.withdrawnMinor, currency),
          })}
          tone="ink"
        />
        <StatCard
          className="col-span-2 lg:col-span-1"
          icon={<ArrowUpDown size={18} />}
          label={t('dashboard.stats.leftOver')}
          value={formatMoney(leftOver, currency)}
          sub={t('dashboard.stats.leftOverHint')}
          tone={leftOver >= 0 ? 'brand' : 'terracotta'}
        >
          {leftOver < 0 && (
            <p className="text-xs text-terracotta-600">
              {savings == null
                ? t('dashboard.stats.leftOverNegative')
                : t('dashboard.stats.drewFromSavings', {
                    amount: formatMoney(-leftOver, currency),
                  })}
            </p>
          )}
          {savings != null && openingBalance && (
            <p className="text-xs text-ink/60">
              <span className="font-medium text-ink/80">
                {t('dashboard.stats.savings', {
                  amount: formatMoney(savings, currency),
                })}
              </span>{' '}
              {t('dashboard.stats.savingsSince', {
                amount: formatMoney(openingBalance.amountMinor, currency),
                date: new Date(openingBalance.date).toLocaleDateString(
                  i18n.language,
                  { day: 'numeric', month: 'short', year: 'numeric' },
                ),
              })}
            </p>
          )}
        </StatCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Spend by category donut */}
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Layers size={18} className="text-brand-700" />
            <h2 className="text-lg">{t('dashboard.byCategory.heading')}</h2>
          </div>
          {slices.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink/50">
              {t('dashboard.byCategory.empty')}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="grid h-44 w-44 shrink-0 place-items-center">
                {visibleSlices.length === 0 ? (
                  <p className="px-4 text-center text-xs text-ink/40">
                    {t('dashboard.byCategory.allHidden')}
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={visibleSlices}
                        dataKey="totalMinor"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {visibleSlices.map((s) => (
                          <Cell key={s.categoryId} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => formatMoney(Number(v), currency)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="w-full">
                <ul className="space-y-1">
                  {slices.map((s) => {
                    const isHidden = hidden.has(s.categoryId);
                    const pct =
                      !isHidden && visibleTotal > 0
                        ? Math.round((s.totalMinor / visibleTotal) * 100)
                        : 0;
                    return (
                      <li key={s.categoryId}>
                        <button
                          type="button"
                          onClick={() => toggleSlice(s.categoryId)}
                          aria-pressed={!isHidden}
                          aria-label={t(
                            isHidden
                              ? 'dashboard.byCategory.toggleShow'
                              : 'dashboard.byCategory.toggleHide',
                            { name: s.name },
                          )}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left text-sm transition hover:bg-black/5"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={clsx(
                                'inline-block h-3 w-3 shrink-0 rounded-full',
                                isHidden && 'opacity-30',
                              )}
                              style={{ backgroundColor: s.color }}
                            />
                            <span
                              className={clsx(
                                'truncate',
                                isHidden
                                  ? 'text-ink/40 line-through'
                                  : 'text-ink/80',
                              )}
                            >
                              {s.name}
                            </span>
                          </span>
                          {isHidden ? (
                            <EyeOff size={14} className="shrink-0 text-ink/40" />
                          ) : (
                            <span className="shrink-0 font-semibold tabular-nums">
                              {pct}%
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 px-1.5 text-xs text-ink/40">
                  {t('dashboard.byCategory.hint')}
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* Monthly trend */}
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-turmeric-600" />
            <h2 className="text-lg">{t('dashboard.monthlyTrend.heading')}</h2>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendData}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="khorchaTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d9488" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <YAxis hide />
                <Tooltip
                  formatter={(v) => formatMoney(Math.round(Number(v) * 100), currency)}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#0f766e"
                  strokeWidth={2}
                  fill="url(#khorchaTrend)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent expenses */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg">{t('dashboard.recentExpenses.heading')}</h2>
          <Link
            to="/khorcha/expenses"
            className="text-sm font-semibold text-brand-700 hover:text-brand-800"
          >
            {t('dashboard.recentExpenses.viewAll')}
          </Link>
        </div>
        <ul className="divide-y divide-black/5">
          {recent.map((e) => (
            <RecentRow
              key={e.id}
              expense={e}
              category={catById.get(e.categoryId)}
              currency={currency}
            />
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Header({
  range,
  onRange,
}: {
  range: Range;
  onRange: (r: Range) => void;
}) {
  const { t, i18n } = useTranslation('khorcha');
  const thisMonth = monthKeyOf(Date.now());
  const monthKey = range.kind === 'month' ? range.key : thisMonth;
  const isMonth = range.kind === 'month';
  const chip = (active: boolean) =>
    active ? 'btn-primary px-3 py-1.5 text-xs' : 'btn-secondary px-3 py-1.5 text-xs';

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl">{t('dashboard.title')}</h1>
        <p className="text-sm text-ink/60">{t('dashboard.subtitle')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Month stepper: ‹ Nov 2026 › */}
        <div className="flex items-center gap-0.5" role="group" aria-label={t('dashboard.range.monthGroup')}>
          <button
            type="button"
            aria-label={t('dashboard.range.prevMonth')}
            className={clsx(chip(false), 'px-2')}
            onClick={() => onRange({ kind: 'month', key: shiftMonthKey(monthKey, -1) })}
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            aria-pressed={isMonth}
            className={chip(isMonth)}
            onClick={() => onRange({ kind: 'month', key: monthKey })}
          >
            {monthKey === thisMonth
              ? t('dashboard.range.month')
              : monthKey === shiftMonthKey(thisMonth, -1)
                ? t('dashboard.range.lastMonth')
                : monthLabel(monthKey, i18n.language)}
          </button>
          <button
            type="button"
            aria-label={t('dashboard.range.nextMonth')}
            className={clsx(chip(false), 'px-2 disabled:opacity-40')}
            disabled={monthKey >= thisMonth}
            onClick={() => onRange({ kind: 'month', key: shiftMonthKey(monthKey, 1) })}
          >
            <ChevronRight size={14} />
          </button>
        </div>
        <button
          type="button"
          aria-pressed={range.kind === '3months'}
          className={chip(range.kind === '3months')}
          onClick={() => onRange({ kind: '3months' })}
        >
          {t('dashboard.range.3months')}
        </button>
        <button
          type="button"
          aria-pressed={range.kind === 'all'}
          className={chip(range.kind === 'all')}
          onClick={() => onRange({ kind: 'all' })}
        >
          {t('dashboard.range.all')}
        </button>
      </div>
    </div>
  );
}

const TONE_CLASS: Record<string, string> = {
  brand: 'bg-brand-50 text-brand-700',
  turmeric: 'bg-turmeric-50 text-turmeric-600',
  terracotta: 'bg-terracotta-400/10 text-terracotta-600',
  ink: 'bg-black/5 text-ink/70',
};

function StatCard({
  icon,
  label,
  value,
  sub,
  tone,
  className,
  children,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone: keyof typeof TONE_CLASS;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Card className={clsx('space-y-0.5 p-4', className)}>
      <div
        className={`mb-2 inline-flex h-9 w-9 items-center justify-center rounded-xl ${TONE_CLASS[tone]}`}
      >
        {icon}
      </div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">
        {label}
      </p>
      <p className="mt-0.5 truncate text-lg font-bold text-ink">{value}</p>
      {sub && <p className="text-xs text-ink/50">{sub}</p>}
      {children}
    </Card>
  );
}

/** Overall spend-vs-budget bar for the Spent card (issue #5). */
function BudgetBar({
  summary,
  currency,
}: {
  summary: BudgetSummary;
  currency: string;
}) {
  const { t } = useTranslation('khorcha');
  const { budgetMinor, spentMinor } = summary;
  const pct = budgetMinor > 0 ? Math.round((spentMinor / budgetMinor) * 100) : 0;
  const over = spentMinor > budgetMinor;
  return (
    <div className="pt-2">
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-black/5"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.max(0, pct))}
        aria-label={t('dashboard.budget.aria')}
      >
        <div
          className={clsx(
            'h-full rounded-full transition-all',
            over ? 'bg-terracotta-500' : 'bg-brand-600',
          )}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
      <p
        className={clsx(
          'mt-1 text-xs tabular-nums',
          over ? 'font-semibold text-terracotta-600' : 'text-ink/50',
        )}
      >
        {over
          ? t('dashboard.budget.over', {
              amount: formatMoney(spentMinor - budgetMinor, currency),
              budget: formatMoney(budgetMinor, currency),
            })
          : t('dashboard.budget.used', {
              pct,
              budget: formatMoney(budgetMinor, currency),
            })}
      </p>
    </div>
  );
}

function RecentRow({
  expense,
  category,
  currency,
}: {
  expense: Expense;
  category: Category | undefined;
  currency: string;
}) {
  const { t } = useTranslation('khorcha');
  // Money coming in (refunds, earnings, liquidations) is shown with a "+" in
  // the brand green; investment contributions and money sent out as a
  // transfer are muted, since they are moved, not spent. Amounts stay positive in the domain (ADR 0017).
  const incoming = isIncome(expense);
  const kind = categoryKind(category);
  const investing =
    !incoming && (kind === 'investment' || kind === 'transfer');

  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${category?.color ?? '#94a3b8'}1a` }}
      >
        <CategoryIcon
          name={category?.icon ?? 'tag'}
          color={category?.color ?? '#94a3b8'}
          size={18}
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">
          {expense.note || category?.name || t('dashboard.fallback.expense')}
        </p>
        <p className="text-xs text-ink/50">
          {category?.name ?? t('dashboard.fallback.uncategorised')} ·{' '}
          {format(new Date(expense.date), 'd MMM yyyy')}
        </p>
      </div>
      <span
        className={clsx(
          'shrink-0 text-sm font-semibold tabular-nums',
          incoming && 'text-brand-700',
          investing && 'text-ink/50',
        )}
      >
        {incoming ? '+' : ''}
        {formatMoney(expense.amountMinor, currency)}
      </span>
    </li>
  );
}
