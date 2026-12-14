/**
 * "Ask" — answer plain-language questions about the user's own money
 * (ADR 0026). Pure: no DOM, no model. A language model (or the simple rule
 * fallback here) turns the question into an {@link AskQuery}; an embedding
 * model scores entries by meaning; this module does the dates, matching
 * threshold and totals, so the numbers never come from a model.
 */
import {
  categoryKind,
  earningsTotalMinor,
  investmentFlowsMinor,
  spendTotalMinor,
  taxTotalMinor,
  type DateWindow,
} from './analytics';
import type { Category, Expense } from './types';

export type AskFlow = 'spend' | 'earning' | 'investment' | 'tax' | 'any';

const FLOWS: readonly AskFlow[] = ['spend', 'earning', 'investment', 'tax', 'any'];

/** What a question asks for. `period` is one of {@link FIXED_PERIODS}, `last_N_days` or `YYYY-MM`. */
export interface AskQuery {
  flow: AskFlow;
  /** What the money was about ("cricket", "stocks"); empty = everything. */
  about: string;
  period: string;
}

export const FIXED_PERIODS = [
  'today',
  'yesterday',
  'this_week',
  'last_week',
  'this_month',
  'last_month',
  'this_quarter',
  'last_quarter',
  'this_year',
  'last_year',
  'all',
] as const;

const DAY_MS = 86_400_000;

function startOfDay(t: number): number {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function windowOf(start: number, end: number): DateWindow {
  return { start, end, days: Math.max(1, Math.ceil((end - start) / DAY_MS)) };
}

/** Local midnight of the Monday of the week containing `t`. */
function startOfWeek(t: number): number {
  const d = new Date(startOfDay(t));
  const sinceMonday = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - sinceMonday).getTime();
}

/** [start, end) of calendar month `m` (may over/underflow) in year `y`. */
function monthRange(y: number, m: number, months = 1): [number, number] {
  return [new Date(y, m, 1).getTime(), new Date(y, m + months, 1).getTime()];
}

/**
 * The inclusive window a period means at `now` (local time). Weeks run Monday
 * to Sunday; quarters are calendar quarters. Current periods end at `now`.
 * Returns null for an unknown period.
 */
export function periodWindow(period: string, now: number): DateWindow | null {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = d.getMonth();
  const q = Math.floor(m / 3) * 3;
  const upTo = (start: number) => windowOf(start, now);
  const whole = ([start, endExcl]: [number, number]) => windowOf(start, endExcl - 1);

  const lastDays = /^last_(\d{1,4})_days$/.exec(period);
  if (lastDays) {
    const n = Math.max(1, Number(lastDays[1]));
    return upTo(startOfDay(now) - (n - 1) * DAY_MS);
  }
  const month = /^(\d{4})-(\d{2})$/.exec(period);
  if (month) {
    const mm = Number(month[2]) - 1;
    if (mm < 0 || mm > 11) return null;
    const [start, endExcl] = monthRange(Number(month[1]), mm);
    if (start > now) return null;
    return windowOf(start, Math.min(endExcl - 1, now));
  }

  switch (period) {
    case 'today':
      return upTo(startOfDay(now));
    case 'yesterday': {
      const today = startOfDay(now);
      const start = startOfDay(today - DAY_MS / 2);
      return windowOf(start, today - 1);
    }
    case 'this_week':
      return upTo(startOfWeek(now));
    case 'last_week': {
      const thisWeek = startOfWeek(now);
      const start = startOfWeek(thisWeek - DAY_MS / 2);
      return windowOf(start, thisWeek - 1);
    }
    case 'this_month':
      return upTo(monthRange(y, m)[0]);
    case 'last_month':
      return whole(monthRange(y, m - 1));
    case 'this_quarter':
      return upTo(monthRange(y, q)[0]);
    case 'last_quarter':
      return whole(monthRange(y, q - 3, 3));
    case 'this_year':
      return upTo(new Date(y, 0, 1).getTime());
    case 'last_year':
      return whole([new Date(y - 1, 0, 1).getTime(), new Date(y, 0, 1).getTime()]);
    case 'all':
      return windowOf(0, now);
    default:
      return null;
  }
}

function isPeriod(p: string): boolean {
  return (
    (FIXED_PERIODS as readonly string[]).includes(p) ||
    /^last_\d{1,4}_days$/.test(p) ||
    /^\d{4}-\d{2}$/.test(p)
  );
}

/** Validate and tidy a model's answer. Unknown parts fall back to safe defaults. */
export function normalizeQuery(raw: unknown): AskQuery | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const flowIn = typeof r.flow === 'string' ? r.flow.trim().toLowerCase() : '';
  const flow = (FLOWS as readonly string[]).includes(flowIn) ? (flowIn as AskFlow) : 'any';
  const about = typeof r.about === 'string' ? r.about.trim().slice(0, 80) : '';
  const periodIn =
    typeof r.period === 'string' ? r.period.trim().toLowerCase().replace(/\s+/g, '_') : '';
  const period = isPeriod(periodIn) ? periodIn : 'this_month';
  return { flow, about: /^(none|null|all|everything|any)$/i.test(about) ? '' : about, period };
}

/** Pull the first JSON object out of model output and normalise it. */
export function parseQueryJson(text: string): AskQuery | null {
  const start = text.indexOf('{');
  const end = text.indexOf('}', start);
  if (start < 0 || end < 0) return null;
  try {
    return normalizeQuery(JSON.parse(text.slice(start, end + 1)));
  } catch {
    return null;
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const EXAMPLES: [string, AskQuery][] = [
  ['how much did I spend on cricket last week', { flow: 'spend', about: 'cricket', period: 'last_week' }],
  ['how much did I invest in stocks last month', { flow: 'investment', about: 'stocks', period: 'last_month' }],
  ['dividends earned last quarter?', { flow: 'earning', about: 'dividends', period: 'last_quarter' }],
  ['total spending this month', { flow: 'spend', about: '', period: 'this_month' }],
  ['what did I pay for petrol in the last 10 days', { flow: 'spend', about: 'petrol', period: 'last_10_days' }],
  ['salary in 2026-11', { flow: 'earning', about: 'salary', period: '2026-11' }],
  ['how much tax this year', { flow: 'tax', about: '', period: 'this_year' }],
];

/**
 * Few-shot chat prompt asking a small model to turn a question into an
 * {@link AskQuery} JSON object. The model only classifies; dates and sums are
 * computed in code.
 */
export function buildQueryMessages(question: string, now: number): ChatMessage[] {
  const today = new Date(now);
  const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const system = [
    'You turn a question about personal finances into JSON. Reply with JSON only.',
    'Keys:',
    '"flow": "spend" (spent, paid, bought), "earning" (earned, got, received, income, salary, dividends), "investment" (invested, SIP, stocks, mutual funds), "tax", or "any".',
    '"about": the thing the money was for, in the user\'s words, or "" for everything.',
    `"period": one of ${FIXED_PERIODS.join(', ')}, "last_N_days", or "YYYY-MM" for a named month. Use this_month if no time is given.`,
    `Today is ${ymd}.`,
  ].join('\n');
  const messages: ChatMessage[] = [{ role: 'system', content: system }];
  for (const [q, a] of EXAMPLES) {
    messages.push({ role: 'user', content: q }, { role: 'assistant', content: JSON.stringify(a) });
  }
  messages.push({ role: 'user', content: question.trim() });
  return messages;
}

// --- Rule fallback (used until a language model is downloaded) -------------

const FLOW_WORDS: [AskFlow, RegExp][] = [
  ['investment', /\b(invest\w*|sip|stocks?|shares?|mutual funds?|mf)\b/],
  ['earning', /\b(earn\w*|income|salary|dividends?|interest|received|got paid)\b/],
  ['tax', /\b(tax\w*|tds|gst)\b/],
  ['spend', /\b(spen[dt]\w*|paid|pay|bought|buy|cost|expenses?)\b/],
];

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const PERIOD_WORDS: [RegExp, (now: number, m: RegExpExecArray) => string][] = [
  [/\b(last|past|previous) (\d{1,4}) days?\b/, (_n, m) => `last_${m[2]}_days`],
  [/\btoday\b/, () => 'today'],
  [/\byesterday\b/, () => 'yesterday'],
  [/\bthis week\b/, () => 'this_week'],
  [/\b(last|previous|past) week\b/, () => 'last_week'],
  [/\bthis month\b/, () => 'this_month'],
  [/\b(last|previous|past) month'?s?\b/, () => 'last_month'],
  [/\bthis quarter\b/, () => 'this_quarter'],
  [/\b(last|previous|past) quarter\b/, () => 'last_quarter'],
  [/\bthis year\b/, () => 'this_year'],
  [/\b(last|previous|past) year\b/, () => 'last_year'],
  [/\b(ever|all time|overall|in total)\b/, () => 'all'],
  [
    new RegExp(`\\b(${MONTHS.join('|')})\\b`),
    (now, m) => {
      const idx = MONTHS.indexOf(m[1] ?? '');
      const d = new Date(now);
      const y = idx > d.getMonth() ? d.getFullYear() - 1 : d.getFullYear();
      return `${y}-${String(idx + 1).padStart(2, '0')}`;
    },
  ],
];

const FILLER =
  /\b(how|much|many|what|did|do|does|i|me|my|we|our|on|in|for|at|the|a|an|of|to|was|were|is|are|have|has|had|total|amount|money|spen[dt]\w*|paid|pay|bought|buy|cost|expenses?|earn\w*|income|received|got|invest\w*|tax|this|last|past|previous|week|month'?s?|quarter|year|today|yesterday|days?|\d+|ever|all|time|overall|so|far)\b/g;

/** Simple keyword reading of a question, for when no language model is loaded. */
export function ruleQuery(question: string, now: number): AskQuery {
  const text = question.toLowerCase().replace(/[?!.,]/g, ' ');
  const flow = FLOW_WORDS.find(([, re]) => re.test(text))?.[0] ?? 'any';
  let period = 'this_month';
  for (const [re, toPeriod] of PERIOD_WORDS) {
    const m = re.exec(text);
    if (m) {
      period = toPeriod(now, m);
      break;
    }
  }
  const monthNames = new RegExp(`\\b(${MONTHS.join('|')})\\b`, 'g');
  const about = text.replace(monthNames, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  return { flow, about, period };
}

// --- Matching by meaning -------------------------------------------------

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

/** Default similarity needed to count an entry as "about" the subject. */
export const MATCH_THRESHOLD = 0.4;
/** A looser setting the user can switch to when too little matches. */
export const LOOSE_MATCH_THRESHOLD = 0.33;
/**
 * A category name must be this similar to count in full. Below it, its score
 * is scaled by {@link CATEGORY_DISCOUNT}, so "cricket" doesn't pull in every
 * "Sports" entry unless looser matches are on. (Tuned with all-MiniLM-L6-v2:
 * related words score about 0.45 to 0.85, unrelated ones up to about 0.39.)
 */
export const CATEGORY_FULL_MATCH = 0.7;
export const CATEGORY_DISCOUNT = 0.6;

export interface ScoredEntry {
  expense: Expense;
  /** 0..1; 1 = the words appear literally. */
  score: number;
}

/** Texts whose embeddings {@link scoreEntries} needs for `entries`. */
export function textsToEmbed(entries: Expense[], categories: Category[]): string[] {
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const texts = new Set<string>();
  for (const e of entries) {
    const name = catName.get(e.categoryId);
    if (name) texts.add(name);
    if (e.note.trim()) texts.add(e.note.trim());
  }
  return [...texts];
}

/**
 * Score each entry against `about`: the best of its note and (discounted
 * unless close) category name, by embedding similarity, or 1 when the words
 * appear literally. With no
 * `about`, every entry scores 1. Sorted best first.
 */
export function scoreEntries(
  entries: Expense[],
  categories: Category[],
  about: string,
  aboutVector: readonly number[] | null,
  vectorOf: (text: string) => readonly number[] | undefined,
): ScoredEntry[] {
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const needle = about.trim().toLowerCase();
  const scored = entries.map((expense) => {
    if (!needle) return { expense, score: 1 };
    const category = catName.get(expense.categoryId) ?? '';
    const note = expense.note.trim();
    if ((category && literalMatch(category, needle)) || (note && literalMatch(note, needle))) {
      return { expense, score: 1 };
    }
    let score = 0;
    const similarity = (text: string) => {
      const v = aboutVector && text ? vectorOf(text) : undefined;
      return v && aboutVector ? cosineSimilarity(aboutVector, v) : 0;
    };
    if (note) score = similarity(note);
    const cat = similarity(category);
    score = Math.max(score, cat >= CATEGORY_FULL_MATCH ? cat : cat * CATEGORY_DISCOUNT);
    return { expense, score };
  });
  return scored.sort((a, b) => b.score - a.score || b.expense.date - a.expense.date);
}

/** Whole-word, plural-tolerant containment ("stock" matches "Stocks"). */
function literalMatch(text: string, needle: string): boolean {
  const hay = text.toLowerCase();
  if (hay.includes(needle)) return true;
  const stem = needle.replace(/(es|s)$/, '');
  return stem.length >= 3 && new RegExp(`\\b${escapeRe(stem)}`).test(hay);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface AskTotals {
  count: number;
  spentMinor: number;
  earnedMinor: number;
  investedMinor: number;
  withdrawnMinor: number;
  taxMinor: number;
}

/** Totals by flow over the matched entries, via the kind-aware helpers. */
export function askTotals(matched: Expense[], categories: Category[]): AskTotals {
  const inv = investmentFlowsMinor(matched, categories);
  return {
    count: matched.length,
    spentMinor: spendTotalMinor(matched, categories),
    earnedMinor: earningsTotalMinor(matched, categories),
    investedMinor: inv.contributedMinor,
    withdrawnMinor: inv.withdrawnMinor,
    taxMinor: taxTotalMinor(matched, categories),
  };
}

/**
 * The flow to headline. The asked flow when it has matches; otherwise the
 * kind most matched entries belong to (so "dividends" asked as "spend" still
 * shows earnings). Transfers never headline.
 */
export function headlineFlow(
  query: AskQuery,
  matched: Expense[],
  categories: Category[],
): Exclude<AskFlow, 'any'> {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const counts = new Map<string, number>();
  for (const e of matched) {
    const k = categoryKind(catMap.get(e.categoryId));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  if (query.flow !== 'any' && (counts.get(query.flow) ?? 0) > 0) return query.flow;
  let best: Exclude<AskFlow, 'any'> = query.flow === 'any' ? 'spend' : query.flow;
  let bestCount = 0;
  for (const k of ['spend', 'earning', 'investment', 'tax'] as const) {
    const c = counts.get(k) ?? 0;
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}
