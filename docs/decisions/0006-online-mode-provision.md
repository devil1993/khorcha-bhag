# 0006 — Architectural provision for online mode (Firebase)

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Architecture

## Context

Online mode (Firebase auth, cloud storage, live multi-user Bhags) is explicit
**future scope**. The brief asks for "architectural provisions" now without
building it. We must avoid both over-building (writing unused online code) and
under-building (painting ourselves into an offline-only corner).

## Decision

Make online an **additive** change resting on three already-built provisions:

1. **The `DataProvider` seam (ADR 0002).** Online = a `FirebaseDataProvider`
   implementing the same interface, swapped in at the React root. Feature code is
   untouched. A documented placeholder lives at
   `src/data/online/FirebaseDataProvider.ts`.

2. **Identity-ready domain shapes (ADR 0001).** `Member` already carries optional
   `email` and `userId`; `Settings` carries `mode: 'offline' | 'online'`. Going
   online maps local members to authenticated accounts without reshaping data.

3. **`exportAll()` / `importAll()` as the migration payload.** The same `Backup`
   used for CSV/JSON export is exactly what seeds a fresh online account from an
   offline device — the offline→online migration is "export here, import there".

### What online will add (not now)

- `firebase` SDK (Auth + Firestore), behind the provider.
- Firestore collections scoped by `userId` (Khorcha) and Bhag membership
  (Khorcha-Bhag), enforced by security rules.
- Realtime `onSnapshot` listeners feeding the existing Zustand store.
- Email invitations + join flow for Bhags.

## Consequences

- Zero online code ships in v1, keeping the bundle small and the app fully
  offline.
- The online milestone is bounded and low-risk: implement one interface, wire
  auth, add rules.
- The placeholder provider throws a clear, documented error if instantiated, so
  the seam is visible and self-explaining.
