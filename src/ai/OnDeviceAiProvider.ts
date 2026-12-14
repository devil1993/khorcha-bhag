/**
 * {@link AiProvider} backed by small open models running in a Web Worker
 * (ADR 0026). The worker is created on first use, so the app pays nothing
 * until the user opens Ask and opts in.
 */
import type { ChatMessage } from '@/core/ask';
import type { AiLoadProgress, AiModel, AiProvider } from './AiProvider';

type Reply =
  | { id: number; type: 'progress'; loaded: number; total: number }
  | { id: number; type: 'result'; result: unknown }
  | { id: number; type: 'error'; message: string };

interface Pending {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
  onProgress?: (p: AiLoadProgress) => void;
}

export class OnDeviceAiProvider implements AiProvider {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private loaded = new Set<AiModel>();
  private vectors = new Map<string, number[]>();

  private call<T>(msg: Record<string, unknown>, onProgress?: (p: AiLoadProgress) => void): Promise<T> {
    if (!this.worker) {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<Reply>) => {
        const r = e.data;
        const p = this.pending.get(r.id);
        if (!p) return;
        if (r.type === 'progress') p.onProgress?.({ loaded: r.loaded, total: r.total });
        else {
          this.pending.delete(r.id);
          if (r.type === 'result') p.resolve(r.result);
          else p.reject(new Error(r.message));
        }
      };
    }
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, onProgress });
      this.worker?.postMessage({ id, ...msg });
    });
  }

  async load(model: AiModel, onProgress?: (p: AiLoadProgress) => void): Promise<void> {
    if (this.loaded.has(model)) return;
    await this.call<string>({ type: 'load', model }, onProgress);
    this.loaded.add(model);
  }

  isLoaded(model: AiModel): boolean {
    return this.loaded.has(model);
  }

  /** Embeds only texts not seen before in this session. */
  async embed(texts: string[]): Promise<number[][]> {
    const missing = [...new Set(texts.filter((t) => !this.vectors.has(t)))];
    for (let i = 0; i < missing.length; i += 64) {
      const batch = missing.slice(i, i + 64);
      const out = await this.call<number[][]>({ type: 'embed', texts: batch });
      batch.forEach((t, j) => {
        const v = out[j];
        if (v) this.vectors.set(t, v);
      });
    }
    return texts.map((t) => this.vectors.get(t) ?? []);
  }

  generate(messages: ChatMessage[], maxNewTokens = 64): Promise<string> {
    return this.call<string>({ type: 'generate', messages, maxNewTokens });
  }
}
