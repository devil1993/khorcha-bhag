# 0003 — IndexedDB (via Dexie) for offline storage

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Architecture

## Context

The brief says data is stored in "browser storage (whichever seems fit)" and the
app must work fully offline. Data is structured and relational (expenses →
categories; group expenses/settlements → bhags) and can grow without a small
fixed bound (a frequent tracker accumulates thousands of rows).

## Options considered

| Option | Capacity | Structured queries | Sync API risk | Verdict |
| ------ | -------- | ------------------ | ------------- | ------- |
| `localStorage` | ~5 MB, string only | none (manual JSON) | blocks main thread | ✗ |
| `IndexedDB` (raw) | large (quota-based) | indexes, ranges | verbose, callback-heavy | ~ |
| **`IndexedDB` via Dexie** | large | indexes, ranges, txns | clean Promise API | ✓ |
| File System Access API | large | n/a | poor browser support | ✗ |

## Decision

Use **IndexedDB through Dexie**. Dexie gives a small, typed, Promise-based API,
schema versioning/migrations, transactions, and secondary indexes — all of which
we use (e.g. querying expenses by `categoryId`, group expenses by `bhagId`).

Schema lives in `src/data/db.ts`. We deliberately keep the Dexie dependency
**behind the repository seam** (ADR 0002) so this choice is reversible.

## Consequences

- Scales comfortably to large histories without main-thread jank.
- Transactional `importAll` makes restore/reset atomic.
- Schema migrations have a defined home (`db.version(n).stores(...)`).
- We accept a ~25 KB dependency (Dexie) for a large ergonomics/safety win over
  hand-rolled IndexedDB.
- Tests use `fake-indexeddb` to exercise the real Dexie code paths in Node.
