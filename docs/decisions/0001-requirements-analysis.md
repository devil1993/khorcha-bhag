# 0001 — Requirements analysis & product scope

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Analysis

## Context

The brief (`requirement.md`) describes "Khorcha-Bhag", a personal finance PWA
with two features:

1. **Khorcha** — a personal spend tracker: categories + expenses, browser
   storage, full offline mode (no login), CSV/JSON export, dashboards/charts.
2. **Khorcha-Bhag** — a Splitwise-style group splitter: groups ("Bhag") of
   members, shared expenses split equally / by percentage / by share, with
   export.

The brief asks us to **ship the offline-only use case first**, while keeping
**architectural provisions for a future online mode** (Firebase auth + cloud
storage, live multi-user sharing). It also asks for tests, CI/CD, decision
records, and a polished, "catchy" Bengali-inspired UX.

## Decisions

1. **Build one unified app, not two.** Khorcha and Khorcha-Bhag share money,
   currency, export, theming and storage concerns. A single React app with two
   feature areas avoids duplication and matches the combined product name.

2. **Offline-first is the product, not a degraded mode.** Everything works with
   zero network and zero account. Online is purely additive (see ADR 0006).

3. **Model group members as local participants offline.** Offline, a "Bhag"
   member is just a name (optionally an email) stored on-device — there is no
   real invitation/auth. The data shape (`Member.email`, `Member.userId`)
   already anticipates the online identity mapping, so no migration of shape is
   needed when online lands.

4. **Defer, but design for, online.** Firebase auth, invitations, and live sync
   are explicitly **future scope**. We invest only in the seam that makes them
   additive (ADR 0002 / 0006), not in any online code paths now.

5. **Scope cut for v1:** no multi-currency conversion (each expense/Bhag carries
   a single currency code; no FX), no recurring expenses, no attachments/photos,
   no budgets beyond a simple per-category monthly budget indicator. These are
   noted as backlog, not built, to keep v1 focused and well-tested.

## Consequences

- A clean, testable domain core (money, split, balances, analytics) can be built
  and unit-tested independently of storage and UI.
- The offline app is genuinely useful on day one and installable as a PWA.
- The online milestone is a known, bounded piece of additive work.
