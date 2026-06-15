# 0008 — Testing strategy (unit + integration + CI)

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Implementation / process

## Context

The brief asks for unit-tested, clean code and integration tests that run on a
CI/CD pipeline. Money and splitting logic are correctness-critical.

## Decision — a testing pyramid

1. **Unit tests (Vitest)** — the pure domain core is exhaustively tested:
   `money`, `split` (incl. property-style "always sums to total" loops),
   `balances` ("always nets to zero"), `analytics`, and the settings exporters.
   This is where most assertions live; it is fast and runs on every push.

2. **Component / integration tests (Vitest + Testing Library + fake-indexeddb)** —
   the Dexie data provider is tested against a real (faked) IndexedDB, and key
   pages are tested by seeding the store and asserting rendered behaviour. This
   covers the wiring between domain, store, storage and UI.

3. **End-to-end tests (Playwright)** — a few high-value journeys against the
   production preview build (add an expense, create a Bhag and add a split
   expense, export). These exercise the real bundle + service worker.

### Tooling choices

- **Vitest** over Jest: native ESM/TS/Vite integration, fast, same config as the
  app. Coverage via `@vitest/coverage-v8`.
- **Testing Library** for user-centric component queries.
- **fake-indexeddb** so storage code runs unmodified in Node.
- **Playwright** over Cypress: faster, multi-browser, great CI story.

## CI/CD

GitHub Actions (`.github/workflows/`):

- **ci.yml** — on push/PR: install → typecheck → lint → unit/integration tests
  with coverage → Playwright e2e → build. Coverage and Playwright reports
  uploaded as artifacts.
- **build-package.yml** — on tag / manual dispatch: produce the production build
  and a versioned `.zip` artifact (the deployable package). Deployment target is
  intentionally left to the user.

## Consequences

- Correctness-critical maths is locked down and regressions fail the build.
- The pipeline produces a ready-to-deploy package without committing to a host.
- E2E adds wall-clock time but runs the real PWA; kept to a focused few journeys.
