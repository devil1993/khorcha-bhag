# 0002 — Repository abstraction as the storage seam

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Architecture

## Context

The app must work fully offline today (browser storage) but be ready to switch
to a cloud backend (Firebase) later, ideally without rewriting feature code.
We need a single, well-defined seam between "what the app does with data" and
"where the data lives".

## Options considered

1. **Call the storage library (Dexie) directly from components/stores.**
   Simplest now, but couples every feature to IndexedDB. Going online would mean
   touching every read/write site. Rejected.

2. **`dexie-react-hooks` `useLiveQuery` everywhere.** Great reactivity, but bakes
   Dexie into the component layer and offers no path to a non-Dexie backend.
   Rejected for the same coupling reason.

3. **A `DataProvider` interface (repository pattern) injected via React context.**
   The app talks only to interfaces (`CategoryRepository`, `ExpenseRepository`,
   `BhagRepository`, …) bundled into a single `DataProvider` with `exportAll` /
   `importAll`. The offline `DexieDataProvider` ships now; a future
   `FirebaseDataProvider` implements the same interface. **Chosen.**

## Decision

Adopt option 3. See `src/data/repositories.ts` (interfaces),
`src/data/dexie/DexieDataProvider.ts` (offline impl),
`src/data/DataProviderContext.tsx` (injection), and the placeholder
`src/data/online/FirebaseDataProvider.ts`.

The Zustand store (`src/app/store.ts`) reads and writes **only** through the
injected provider, so the same store can later be fed by realtime listeners.

## Consequences

- Going online = implement one interface + swap the provider at the root. No
  feature component changes.
- Export/import is modelled once (`Backup`) and doubles as the offline→online
  migration payload.
- Slight indirection cost today, paid back the moment a second backend exists.
- The provider boundary is a natural test seam — features can be tested against
  an in-memory/fake provider.
