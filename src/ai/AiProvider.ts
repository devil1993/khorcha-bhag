/**
 * The AI seam (ADR 0026), mirroring `DataProvider`: features ask for a
 * capability and never import a model library. Today's implementation runs
 * small open models on the device (Transformers.js in a Web Worker); a
 * cloud-backed provider can be added later without touching features.
 */
import type { ChatMessage } from '@/core/ask';

/** `embedder` scores entries by meaning; `llm` reads the question. */
export type AiModel = 'embedder' | 'llm';

export interface AiLoadProgress {
  /** Bytes fetched so far and expected (0 when not yet known). */
  loaded: number;
  total: number;
}

export interface AiProvider {
  /** Download (first time, then from the browser cache) and start a model. */
  load(model: AiModel, onProgress?: (p: AiLoadProgress) => void): Promise<void>;
  isLoaded(model: AiModel): boolean;
  /** One normalised vector per text. Requires `embedder`. */
  embed(texts: string[]): Promise<number[][]>;
  /** Continue a chat; returns the assistant's reply. Requires `llm`. */
  generate(messages: ChatMessage[], maxNewTokens?: number): Promise<string>;
}
