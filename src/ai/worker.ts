/// <reference lib="webworker" />
/**
 * Runs the on-device models off the main thread (ADR 0026). Messages:
 * `load` / `embed` / `generate`, each answered with `result` or `error`;
 * `load` also streams `progress`.
 */
import {
  env,
  pipeline,
  type FeatureExtractionPipeline,
  type TextGenerationPipeline,
} from '@huggingface/transformers';
import type { ChatMessage } from '@/core/ask';
import type { AiModel } from './AiProvider';
import { EMBEDDER_MODEL, LLM_MODEL } from './models';
// Serve the ONNX runtime from this site instead of a public CDN, so nothing is
// fetched from third parties except the model weights themselves.
import ortMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';

env.allowLocalModels = false;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = { mjs: ortMjsUrl, wasm: ortWasmUrl };
}

type Request =
  | { id: number; type: 'load'; model: AiModel }
  | { id: number; type: 'embed'; texts: string[] }
  | { id: number; type: 'generate'; messages: ChatMessage[]; maxNewTokens: number };

declare const self: DedicatedWorkerGlobalScope;

let embedder: Promise<FeatureExtractionPipeline> | null = null;
let llm: Promise<TextGenerationPipeline> | null = null;

async function hasWebGpuF16(): Promise<boolean> {
  const gpu = (self.navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
  if (!gpu) return false;
  try {
    const adapter = await gpu.requestAdapter();
    return !!adapter?.features.has('shader-f16');
  } catch {
    return false;
  }
}

function progressReporter(id: number) {
  const files = new Map<string, { loaded: number; total: number }>();
  return (info: unknown) => {
    const p = info as { status?: string; file?: string; loaded?: number; total?: number };
    if (p.status !== 'progress' || !p.file) return;
    files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
    let loaded = 0;
    let total = 0;
    for (const f of files.values()) {
      loaded += f.loaded;
      total += f.total;
    }
    self.postMessage({ id, type: 'progress', loaded, total });
  };
}

async function load(id: number, model: AiModel): Promise<string> {
  const progress_callback = progressReporter(id);
  if (model === 'embedder') {
    embedder ??= pipeline('feature-extraction', EMBEDDER_MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback,
    }) as Promise<FeatureExtractionPipeline>;
    await embedder;
    return 'wasm';
  }
  const gpu = await hasWebGpuF16();
  llm ??= pipeline('text-generation', LLM_MODEL, {
    dtype: gpu ? 'q4f16' : 'q4',
    device: gpu ? 'webgpu' : 'wasm',
    progress_callback,
  }) as Promise<TextGenerationPipeline>;
  try {
    await llm;
  } catch (e) {
    llm = null;
    throw e;
  }
  return gpu ? 'webgpu' : 'wasm';
}

async function handle(req: Request): Promise<unknown> {
  switch (req.type) {
    case 'load':
      try {
        return await load(req.id, req.model);
      } catch (e) {
        if (req.model === 'embedder') embedder = null;
        throw e;
      }
    case 'embed': {
      if (!embedder) throw new Error('embedder not loaded');
      const pipe = await embedder;
      const out = await pipe(req.texts, { pooling: 'mean', normalize: true });
      return out.tolist() as number[][];
    }
    case 'generate': {
      if (!llm) throw new Error('llm not loaded');
      const pipe = await llm;
      const out = (await pipe(req.messages, {
        max_new_tokens: req.maxNewTokens,
        do_sample: false,
      })) as { generated_text: ChatMessage[] }[];
      const chat = out[0]?.generated_text ?? [];
      return chat[chat.length - 1]?.content ?? '';
    }
  }
}

self.onmessage = (event: MessageEvent<Request>) => {
  const req = event.data;
  handle(req).then(
    (result) => self.postMessage({ id: req.id, type: 'result', result }),
    (err: unknown) =>
      self.postMessage({ id: req.id, type: 'error', message: err instanceof Error ? err.message : String(err) }),
  );
};
