# 0026 — Ask: on-device AI for questions about your money

- **Status:** Accepted (first version, under test)
- **Date:** 2026-12-14
- **Type:** Architecture / Design
- **Relates to:** 0002 (provider seams), 0004 (minor units), 0017/0019 (flows and kinds), 0024 (storage), 0025 (previews)

## Context

Users want to ask things like "how much did I spend on cricket last week",
"how much did I invest in stocks last month" or "dividends last quarter". The
app is offline-first, mostly used on phones, and holds real personal finance
data. A keyword parser was rejected: it can't know that "turf booking" or "new
bat" are about cricket. Chrome's built-in model is desktop-only, and big
in-browser models are too heavy for phones.

## Options

1. **Cloud LLM** (user's own key or a proxy). Best language understanding, but
   sends personal data off the device and needs a network.
2. **Small open models on the device** via Transformers.js: a sentence
   embedding model to match by meaning, and a ~0.5B instruction model to read
   the question. Private and offline after a one-time download.
3. Rules only.

## Decision

Option 2 for the first version; option 1 may come later as an explicit opt-in
behind the same seam.

- **`AiProvider` seam** (`src/ai/`), injected like `DataProvider`. Features call
  `load`, `embed`, `generate`; `OnDeviceAiProvider` runs Transformers.js in a
  Web Worker created on first use. The ONNX runtime is bundled and served from
  this site; only model weights come from the Hugging Face hub, then from the
  browser cache.
- **Models:** `Xenova/all-MiniLM-L6-v2` (q8, ~25 MB) for meaning;
  `onnx-community/Qwen2.5-0.5B-Instruct` (q4, WebGPU q4f16 when available,
  a few hundred MB) for questions. Both are opt-in downloads on the Ask page;
  `Settings.askModels` remembers them so they restart from cache.
- **Models never do maths.** The LLM only turns the question into
  `{ flow, about, period }` JSON (few-shot prompt, validated, safe defaults).
  `core/ask.ts` turns the period into dates (weeks Monday–Sunday, calendar
  quarters), scores entries by note and category similarity, applies the
  threshold, and totals through the kind-aware helpers in `core/analytics.ts`,
  in minor units.
- **Graceful fallback:** without the LLM (or if its output doesn't parse) a
  keyword reader is used; without the embedder, only literal words match. The
  page says which was used.
- **Matching:** a note counts at its similarity; a category name counts in full
  only when close (≥ 0.7), otherwise at 60%, so "cricket" doesn't pull in all
  of "Sports" unless *looser matches* is on. Thresholds 0.4 / 0.33 were tuned
  on all-MiniLM-L6-v2 scores.
- Transfers are never counted; the answer shows the asked flow plus any other
  flows among the matches, and lists the entries so the user can check.

## Consequences

- Nothing typed or logged leaves the device; works offline after download.
- First download is large and on-device inference is slow on older phones.
  GitHub Pages can't send cross-origin-isolation headers, so the WASM runtime
  runs single-threaded.
- Meaning-matching finds related words, not personal associations (a model
  doesn't know *your* turf is for cricket). A way to teach it, or a stronger
  model, can be added later.
- Embeddings are cached per session only; very long periods with thousands of
  entries take a while on first ask. Persisting vectors is a follow-up.
