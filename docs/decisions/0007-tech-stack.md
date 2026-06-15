# 0007 — Frontend technology stack

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Architecture

## Context

We need a modern, fast, installable PWA with charts, good DX, and a clean path to
a tested build in CI.

## Decisions

| Concern | Choice | Why (vs alternatives) |
| ------- | ------ | --------------------- |
| Build tool | **Vite 5** | Fast dev/HMR, first-class PWA plugin, simple config. (vs CRA — deprecated; Next.js — SSR overkill for an offline client app.) |
| UI library | **React 18 + TypeScript** | Brief specifies React; TS for a typed domain core. |
| Styling | **Tailwind CSS** | Rapid, consistent design system; tiny runtime; easy theming for the Bengali palette. (vs CSS-in-JS runtime cost; vs plain CSS verbosity.) |
| State | **Zustand** | Minimal, unopinionated global store that wraps the data provider cleanly. (vs Redux Toolkit — heavier boilerplate; vs Context-only — re-render pain.) |
| Charts | **Recharts** | Declarative React charts, good defaults for the dashboards. (vs Chart.js — imperative; vs D3 — too low-level for v1.) |
| Routing | **React Router 6** | De-facto client router; nested layout routes fit the app shell. |
| Local DB | **Dexie / IndexedDB** | See ADR 0003. |
| Icons | **lucide-react** | Clean, tree-shakeable icon set. |
| Dates | **date-fns** | Modular, immutable date utilities. |

## Consequences

- Small, fast, fully static bundle that any static host (or Firebase Hosting
  later) can serve — deployment choice is deferred to the user.
- TypeScript strictness (`strict`, `noUncheckedIndexedAccess`) catches whole
  classes of bugs in the money/split logic at compile time.
- All choices are mainstream and well-supported, lowering long-term maintenance
  risk.
