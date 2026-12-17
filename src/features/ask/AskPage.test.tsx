import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAppStore } from '@/app/store';
import { AiProviderProvider } from '@/ai/AiProviderContext';
import type { AiModel, AiProvider } from '@/ai/AiProvider';
import type { Category, Expense, Settings } from '@/core/types';
import { AskPage } from './AskPage';

const NOW = new Date(2026, 11, 17, 15).getTime();

const SETTINGS: Settings = { id: 'singleton', defaultCurrency: 'INR', displayName: 'You', mode: 'offline' };

const CATS: Category[] = [
  { id: 'sport', name: 'Sports', icon: 'tag', color: '#000', createdAt: 0, updatedAt: 0 },
  { id: 'food', name: 'Food', icon: 'tag', color: '#000', createdAt: 0, updatedAt: 0 },
];

const day = (d: number) => new Date(2026, 11, d, 12).getTime();
function entry(id: string, categoryId: string, amountMinor: number, note: string, date: number): Expense {
  return { id, categoryId, amountMinor, currency: 'INR', note, date, createdAt: 0, updatedAt: 0 };
}

const EXPENSES = [
  entry('turf', 'sport', 120_000, 'Turf booking', day(9)),
  entry('lunch', 'food', 30_000, 'Lunch', day(10)),
  entry('old', 'sport', 99_900, 'Turf booking', day(1)),
];

/** A fake on-device provider: "cricket" is close to turf and far from food. */
function fakeAi(opts: { llm?: boolean; embedder?: boolean; llmReply?: string } = {}) {
  const loaded = new Set<AiModel>();
  if (opts.llm) loaded.add('llm');
  if (opts.embedder) loaded.add('embedder');
  const VEC: Record<string, number[]> = {
    cricket: [1, 0],
    'Turf booking': [0.9, 0.3],
    Sports: [0.7, 0.7],
    Lunch: [0, 1],
    Food: [0.1, 1],
  };
  const ai: AiProvider = {
    load: vi.fn(async (m: AiModel, onProgress) => {
      onProgress?.({ loaded: 5, total: 10 });
      loaded.add(m);
    }),
    isLoaded: (m) => loaded.has(m),
    embed: vi.fn(async (texts: string[]) => texts.map((t) => VEC[t] ?? [0, 0])),
    generate: vi.fn(async () => opts.llmReply ?? '{"flow":"spend","about":"cricket","period":"last_week"}'),
  };
  return ai;
}

function renderAsk(ai: AiProvider, settings: Partial<Settings> = {}) {
  const save = vi.fn(async (s: Settings) => s);
  useAppStore.setState({
    provider: { settings: { save } } as never,
    expenses: EXPENSES,
    categories: CATS,
    settings: { ...SETTINGS, ...settings },
  });
  render(
    <AiProviderProvider provider={ai}>
      <AskPage now={NOW} />
    </AiProviderProvider>,
  );
  return { save };
}

async function ask(q: string) {
  fireEvent.change(screen.getByLabelText('Your question'), { target: { value: q } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  return screen.findByTestId('ask-total');
}

afterEach(() => {
  cleanup();
  useAppStore.setState({ provider: null, expenses: [], categories: [], settings: SETTINGS });
});

describe('AskPage', () => {
  it('answers by meaning with both models', async () => {
    const ai = fakeAi({ llm: true, embedder: true });
    renderAsk(ai);
    const total = await ask('cricket expenses last week');
    expect(total).toHaveTextContent('1,200');
    expect(screen.getByText('Turf booking')).toBeInTheDocument();
    expect(screen.queryByText('Lunch')).toBeNull();
    expect(screen.getByText(/question read by the AI model; entries matched by meaning/)).toBeInTheDocument();
    expect(ai.generate).toHaveBeenCalledOnce();
  });

  it('falls back to keywords and exact words with no models', async () => {
    renderAsk(fakeAi());
    const total = await ask('how much did I spend on turf last week');
    expect(total).toHaveTextContent('1,200');
    expect(screen.getByText(/question read by keywords; entries matched by exact words/)).toBeInTheDocument();
  });

  it('uses keywords when the model answers nonsense', async () => {
    renderAsk(fakeAi({ llm: true, llmReply: 'no idea' }));
    await ask('spent on lunch last week');
    expect(screen.getByTestId('ask-total')).toHaveTextContent('300');
    expect(screen.getByText(/question read by keywords/)).toBeInTheDocument();
  });

  it('downloads a model on request and remembers it', async () => {
    const ai = fakeAi();
    const { save } = renderAsk(ai);
    fireEvent.click(screen.getByRole('button', { name: /Download \(about 25 MB\)/ }));
    await waitFor(() => expect(screen.getAllByText('Ready')).toHaveLength(1));
    expect(ai.load).toHaveBeenCalledWith('embedder', expect.any(Function));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0]?.[0].askModels).toEqual(['embedder']);
  });

  it('restarts remembered models on open', async () => {
    const ai = fakeAi();
    renderAsk(ai, { askModels: ['embedder', 'llm'] });
    await waitFor(() => expect(screen.getAllByText('Ready')).toHaveLength(2));
  });
});
