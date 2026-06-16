<div align="center">

# খরচ-ভাগ · Khorcha-Bhag

### Track your *khorcha*. Split your *bhag*.

An offline-first **personal finance & expense-splitting PWA**.
Log your spending, visualise it, and split group bills fairly — all on-device,
no account required.

</div>

---

## The name (an easter egg)

The name is a Bengali pun: **খরচ (khorcha)** = *expense / spending*, and
**ভাগ (bhag)** = *to split / share*. So **Khorcha-Bhag** literally means
*"split the spending"* — the app's two features baked into its name.

## Features

### 🧾 Khorcha — personal spend tracker
- Create expense **categories** (icon, colour, optional monthly budget).
- Log expenses fast; filter and edit them.
- **Dashboards** with charts: spend-by-category donut, monthly trend, and
  headline stats (total, average/day, top category).
- Works **100% offline**, no login.

### 👥 Khorcha-Bhag — group splitting (Splitwise-style)
- Create a **Bhag** (group) and add members.
- Record shared expenses, split **equally**, by **percentage**, or by **share**.
- Include/exclude members per expense, with a **live split preview**.
- See **who owes whom** with a minimal settle-up plan, and record settlements.

### 📤 Export & 📦 PWA
- Export everything as **JSON** (full backup) or **CSV** (expenses, per-Bhag
  reports). Import a backup to restore.
- Installable PWA — launches and runs **offline**.

## Tech stack

React 18 + TypeScript · Vite · Tailwind CSS · Zustand · Dexie (IndexedDB) ·
Recharts · React Router · `vite-plugin-pwa`. Tests with Vitest, Testing Library,
fake-indexeddb, and Playwright. See [`docs/decisions/`](docs/decisions) for the
full rationale (ADRs).

## Architecture at a glance

```
src/
  core/        Pure domain logic (money, split math, balances, analytics, export) — heavily unit-tested
  data/        Storage seam: DataProvider interface + Dexie (offline) impl + Firebase placeholder (online)
  app/         Zustand store wiring features to the active DataProvider
  components/  App shell, navigation, shared UI primitives
  features/    khorcha · bhag · settings · landing
```

The whole app talks to storage through a **`DataProvider` interface**
([ADR&nbsp;0002](docs/decisions/0002-repository-abstraction.md)). The offline
Dexie backend ships today; an online Firebase backend can be added later by
implementing the same interface — **no feature code changes**
([ADR&nbsp;0006](docs/decisions/0006-online-mode-provision.md)). Money is stored
as integer **minor units** for exact splitting
([ADR&nbsp;0004](docs/decisions/0004-money-minor-units.md)).

## Getting started

```bash
pnpm install
pnpm dev            # http://localhost:5173
```

### Scripts

| Command | What it does |
| ------- | ------------ |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Type-check + production build (`dist/`) |
| `pnpm preview` | Serve the production build |
| `pnpm test` | Unit & integration tests (Vitest) |
| `pnpm test:coverage` | Tests with coverage report |
| `pnpm test:e2e` | End-to-end tests (Playwright, builds + previews first) |
| `pnpm lint` | ESLint (zero-warning policy) |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm format` | Prettier write |

## Testing

A testing pyramid ([ADR&nbsp;0008](docs/decisions/0008-testing-strategy.md)):
- **Unit** — the pure `core/` logic, including property-style checks that splits
  always sum to the total and balances always net to zero.
- **Integration** — the Dexie data provider against `fake-indexeddb`, plus
  store-seeded component tests for key pages.
- **E2E** — Playwright journeys (add an expense, create a Bhag + split, navigate)
  against the real production build.

## CI/CD

GitHub Actions in [`.github/workflows`](.github/workflows):
- **`ci.yml`** — typecheck → lint → unit/integration (coverage) → e2e → build,
  on every push/PR.
- **`build-package.yml`** — on a `v*` tag or manual dispatch, builds and zips a
  deployable package (and attaches it to a GitHub Release on tags) for deploying
  to any static host.
- **`deploy-pages.yml`** — on every push to `main` (or manual dispatch), builds
  and publishes the live app to **GitHub Pages**. The base path is derived from
  the repo name automatically, so it works under
  `https://<owner>.github.io/<repo>/`. See
  [ADR&nbsp;0014](docs/decisions/0014-deploy-github-pages.md).

> **One-time setup for Pages:** repo *Settings → Pages → Build and deployment →
> Source = "GitHub Actions"*. After the first run the app is live at
> `https://devil1993.github.io/khorcha-bhag/`.

### Versioning & releases

The version (semver) lives only in `package.json` and is shown in-app (About
dialog / sidebar). Cut a release with `pnpm version <patch|minor|major>` — that
bumps it and creates the `vX.Y.Z` tag `build-package.yml` builds from. See
[ADR&nbsp;0013](docs/decisions/0013-app-versioning-and-about.md).

## Roadmap — online mode

Online sync (Firebase Auth + Firestore, email invites, live multi-user Bhags) is
designed-for but not built. The seam, identity-ready data shapes, and
export/import migration path are already in place — see
[ADR&nbsp;0006](docs/decisions/0006-online-mode-provision.md).

## License

MIT
