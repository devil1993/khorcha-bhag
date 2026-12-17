/**
 * Which open models the on-device provider uses (ADR 0026). Both are fetched
 * from the Hugging Face hub on first use and then served from the browser's
 * cache, so they keep working offline.
 */
export const EMBEDDER_MODEL = 'Xenova/all-MiniLM-L6-v2';
export const LLM_MODEL = 'onnx-community/Qwen2.5-0.5B-Instruct';

/** Rough download sizes, shown before the user opts in. */
export const APPROX_DOWNLOAD_MB = { embedder: 25, llm: 500 } as const;
