# CLAUDE.md — working in this repo

Khorcha-Bhag is an **offline-first** personal-finance + expense-splitting PWA
(React 18 + TS + Vite + Tailwind). Read `docs/decisions/` before making
structural changes — the ADRs explain *why* things are the way they are.

## Golden rules

- **Money is integer minor units** everywhere in the domain (`amountMinor`).
  Only `src/core/money.ts` touches floating point. Never do split/sum math in
  major units. (ADR 0004)
- **Never talk to storage directly from features.** All data access goes through
  the `DataProvider` interface (`src/data/repositories.ts`), injected via
  `src/data/DataProviderContext.tsx` and consumed via the Zustand store
  (`src/app/store.ts`). This is the seam that makes online mode additive. (ADR 0002/0006)
- **Split logic has one home:** `src/core/split.ts` (`computeSplit`) is the
  single source of truth used by both the UI preview and the balance engine.
  Don't duplicate it. (ADR 0005)
- **Keep `core/` pure** — no React/DOM — so it stays exhaustively unit-testable.
- **No hard-coded UI text.** Every user-facing string comes from an i18n
  resource file (`src/i18n/locales/<lang>/<namespace>.json`), read via
  `useTranslation(ns)` / `<Trans>`. Reuse the `common` namespace for shared
  words; data the user typed is never translated. English is the source and must
  stay byte-identical (tests assert it). Adding a language = a new `locales/`
  folder + one entry in `src/i18n/resources.ts`. (ADR 0012)

## Layout

- `src/core/` — pure domain logic (money, split, balances, analytics, export).
- `src/data/` — storage seam; Dexie offline impl + Firebase online placeholder.
- `src/app/store.ts` — Zustand store; the only thing that calls the provider.
- `src/components/` — app shell + shared UI primitives (`ui.tsx`).
- `src/i18n/` — i18next config, resource registry, and `locales/<lang>/*.json`.
- `src/features/{khorcha,bhag,settings,landing}/` — feature modules.

## Conventions

- TS is strict (`noUncheckedIndexedAccess`, `noUnusedLocals/Parameters`,
  `isolatedModules`). Use `import type` for type-only imports; guard index
  access; no `any`.
- Path alias `@/` → `src/`.
- **App version** lives only in `package.json` (`version`, semver). It's injected
  at build as `__APP_VERSION__` and surfaced via `src/lib/appInfo.ts`. Bump with
  `pnpm version <patch|minor|major>` — that also creates the `vX.Y.Z` tag the
  release workflow builds from. (ADR 0013)
- Styling via Tailwind + the component classes in `src/index.css`
  (`card`, `btn-*`, `input`, `label`, `chip`) and the warm Bengali-inspired
  palette (`brand`, `turmeric`, `terracotta`, `parchment`, `ink`). (ADR 0010)
- **Budgets:** a category's flat monthly budget is `budgetMinor`; optional
  per-month overrides live in `monthlyBudgets` (`"YYYY-MM"` → minor) and are
  used only when the `poSwitchEnabled` setting ("Po - Switch") is on. All
  budget-window maths goes through `windowBudgetMinor` in `core/analytics.ts` —
  don't recompute it in components. Budgets are spend-only. (ADR 0011/0015)
- **Flows (spend / earning / investment / tax / transfer):** every `Expense`
  has a `direction` (`expense` | `income`, default `expense`) and amounts stay
  **positive** — the direction carries the sign. Every `Category` has a `kind`
  (`spend` | `earning` | `investment` | `tax` | `transfer`, default `spend`).
  Spend totals, the pie and budgets count only spend-kind categories; earnings
  ("Aye") and investments are separate; tax comes off earnings (take-home) and
  transfers count nowhere. Never sum `amountMinor` for spend directly — go
  through the kind/direction-aware helpers in `core/analytics.ts`
  (`spendTotalMinor`, `earningsTotalMinor`, `taxTotalMinor`, `takeHomeMinor`,
  `investmentNetMinor`, `leftOverMinor`, `spendByCategory`, `spendByMonth`).
  No negative amounts. (ADR 0017/0018/0019)
- **Persisted UI preferences** (chosen language, hidden pie categories,
  Po - Switch) live in `Settings` and flow through the `DataProvider` seam — not
  `localStorage` — so they travel with a backup and are ready for online mode.
  (ADR 0012/0015/0016)

## Before you push

`pnpm typecheck && pnpm lint && pnpm test` must pass (CI enforces them, plus
Playwright e2e and a production build).

## Reusable agents

See `.claude/agents/` — `feature-module-builder`, `test-engineer`,
`adr-author`, `pwa-frontend-designer`, `offline-first-architect`.
