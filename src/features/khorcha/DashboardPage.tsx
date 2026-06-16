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
  CalendarDays,
  Layers,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { formatMoney, toMajor } from '@/core/money';
import {
  averagePerDay,
  filterByDateRange,
  spendByCategory,
  spendByMonth,
  totalSpent,
} from '@/core/analytics';
import { Button, Card, EmptyState } from '@/components/ui';
import { CategoryIcon } from './categoryIcons';
import type { Expense } from '@/core/types';

type RangeKey = 'month' | '3months' | 'all';

/** Inclusive [start, end] epoch-ms window for a range, plus its day span. */
function rangeWindow(range: RangeKey): { start: number; end: number; days: number } {
  const end = Date.now();
  if (range === 'all') {
    // A very early start so filterByDateRange keeps everything.
    return { start: 0, end, days: 1 };
  }
  const start =
    range === 'month'
      ? startOfMonth(new Date()).getTime()
      : startOfMonth(subMonths(new Date(), 2)).getTime();
  const days = Math.max(1, Math.ceil((end - start) / 86_400_000));
  return { start, end, days };
}

export function DashboardPage() {
  const { t } = useTranslation('khorcha');

  const expenses = useAppStore((s) => s.expenses);
  const categories = useAppStore((s) => s.categories);
  const currency = useAppStore((s) => s.settings.defaultCurrency);

  const [range, setRange] = useState<RangeKey>('month');

  const scoped = useMemo(() => {
    const { start, end, days } = rangeWindow(range);
    // "All time" spans from the oldest expense, for a meaningful daily average.
    const effectiveDays =
      range === 'all' && expenses.length > 0
        ? Math.max(
            1,
            Math.ceil(
              (end - Math.min(...expenses.map((e) => e.date))) / 86_400_000,
            ),
          )
        : days;
    const filtered = filterByDateRange(expenses, start, end);
    return { filtered, days: effectiveDays };
  }, [expenses, range]);

  const slices = useMemo(
    () => spendByCategory(scoped.filtered, categories),
    [scoped.filtered, categories],
  );
  const monthly = useMemo(
    () => spendByMonth(scoped.filtered),
    [scoped.filtered],
  );

  const total = totalSpent(scoped.filtered);
  const avgPerDay = averagePerDay(scoped.filtered, scoped.days);
  const topSlice = slices[0];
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

      {/* Summary stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={<Wallet size={18} />}
          label={t('dashboard.stats.totalSpent')}
          value={formatMoney(total, currency)}
          tone="brand"
        />
        <StatCard
          icon={<CalendarDays size={18} />}
          label={t('dashboard.stats.averagePerDay')}
          value={formatMoney(avgPerDay, currency)}
          tone="turmeric"
        />
        <StatCard
          icon={<TrendingUp size={18} />}
          label={t('dashboard.stats.topCategory')}
          value={topSlice ? topSlice.name : '—'}
          sub={topSlice ? formatMoney(topSlice.totalMinor, currency) : undefined}
          tone="terracotta"
        />
        <StatCard
          icon={<Receipt size={18} />}
          label={t('dashboard.stats.expenses')}
          value={String(scoped.filtered.length)}
          tone="ink"
        />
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
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={slices}
                      dataKey="totalMinor"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {slices.map((s) => (
                        <Cell key={s.categoryId} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v) => formatMoney(Number(v), currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="w-full space-y-2">
                {slices.slice(0, 6).map((s) => (
                  <li
                    key={s.categoryId}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="text-ink/80">{s.name}</span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {Math.round(s.fraction * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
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
  range: RangeKey;
  onRange: (r: RangeKey) => void;
}) {
  const { t } = useTranslation('khorcha');

  const RANGE_LABELS: Record<RangeKey, string> = {
    month: t('dashboard.range.month'),
    '3months': t('dashboard.range.3months'),
    all: t('dashboard.range.all'),
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl">{t('dashboard.title')}</h1>
        <p className="text-sm text-ink/60">{t('dashboard.subtitle')}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(RANGE_LABELS) as RangeKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onRange(key)}
            className={
              range === key
                ? 'btn-primary px-3 py-1.5 text-xs'
                : 'btn-secondary px-3 py-1.5 text-xs'
            }
          >
            {RANGE_LABELS[key]}
          </button>
        ))}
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
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone: keyof typeof TONE_CLASS;
}) {
  return (
    <Card className="p-4">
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
    </Card>
  );
}

function RecentRow({
  expense,
  category,
  currency,
}: {
  expense: Expense;
  category: { name: string; icon: string; color: string } | undefined;
  currency: string;
}) {
  const { t } = useTranslation('khorcha');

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
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        {formatMoney(expense.amountMinor, currency)}
      </span>
    </li>
  );
}
