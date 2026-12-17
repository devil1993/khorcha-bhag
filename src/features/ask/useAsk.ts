/**
 * Runs one question end to end (ADR 0026): question → AskQuery (language
 * model, or keyword rules when it isn't downloaded) → date window → entries
 * scored by meaning (embedding model, or literal words) → totals in code.
 */
import {
  LOOSE_MATCH_THRESHOLD,
  MATCH_THRESHOLD,
  askTotals,
  buildQueryMessages,
  headlineFlow,
  parseQueryJson,
  periodWindow,
  ruleQuery,
  scoreEntries,
  textsToEmbed,
  type AskFlow,
  type AskQuery,
  type AskTotals,
  type ScoredEntry,
} from '@/core/ask';
import { categoryKind, filterByDateRange, type DateWindow } from '@/core/analytics';
import type { Category, Expense } from '@/core/types';
import type { AiProvider } from '@/ai/AiProvider';

export interface AskResult {
  question: string;
  query: AskQuery;
  /** How the question was read. */
  readBy: 'model' | 'rules';
  /** Whether entries were matched by meaning or only literally. */
  matchedBy: 'meaning' | 'words';
  window: DateWindow;
  headline: Exclude<AskFlow, 'any'>;
  /** All scored entries in the window (best first), before the threshold. */
  scored: ScoredEntry[];
}

export interface AskView {
  totals: AskTotals;
  /** Matched entries of the headline kind, best first. */
  entries: ScoredEntry[];
}

export async function runAsk(
  question: string,
  ai: AiProvider,
  expenses: Expense[],
  categories: Category[],
  now: number,
): Promise<AskResult> {
  let query: AskQuery | null = null;
  let readBy: AskResult['readBy'] = 'rules';
  if (ai.isLoaded('llm')) {
    try {
      query = parseQueryJson(await ai.generate(buildQueryMessages(question, now)));
      if (query) readBy = 'model';
    } catch {
      query = null;
    }
  }
  query ??= ruleQuery(question, now);

  const window = periodWindow(query.period, now) ?? periodWindow('this_month', now)!;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const inWindow = filterByDateRange(expenses, window.start, window.end).filter(
    (e) => categoryKind(catMap.get(e.categoryId)) !== 'transfer',
  );

  let matchedBy: AskResult['matchedBy'] = 'words';
  let aboutVector: number[] | null = null;
  const vectors = new Map<string, number[]>();
  if (query.about && ai.isLoaded('embedder')) {
    const texts = textsToEmbed(inWindow, categories);
    const [about, ...rest] = await ai.embed([query.about, ...texts]);
    aboutVector = about ?? null;
    texts.forEach((t, i) => {
      const v = rest[i];
      if (v) vectors.set(t, v);
    });
    matchedBy = 'meaning';
  }

  const scored = scoreEntries(inWindow, categories, query.about, aboutVector, (t) => vectors.get(t));
  const strict = scored.filter((s) => s.score >= MATCH_THRESHOLD).map((s) => s.expense);
  return {
    question,
    query,
    readBy,
    matchedBy,
    window,
    headline: headlineFlow(query, strict, categories),
    scored,
  };
}

/** Totals and listed entries for a result at the chosen strictness. */
export function viewOf(result: AskResult, categories: Category[], loose: boolean): AskView {
  const threshold = loose ? LOOSE_MATCH_THRESHOLD : MATCH_THRESHOLD;
  const matched = result.scored.filter((s) => s.score >= threshold);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return {
    totals: askTotals(
      matched.map((s) => s.expense),
      categories,
    ),
    entries: matched.filter(
      (s) => categoryKind(catMap.get(s.expense.categoryId)) === result.headline,
    ),
  };
}
