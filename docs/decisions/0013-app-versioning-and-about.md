# 0013 — App versioning & the About dialog

- **Status:** Accepted
- **Date:** 2026-06-16
- **Type:** Architecture / Process
- **Relates to:** 0007 (tech stack), 0012 (i18n), and the
  `build-package` release workflow

## Context

The app had no visible version and no "About" surface. We want a
**Major.Minor.Patch** version shown in-app and an About dialog with product and
author details — and we need to decide **where the version is configured** so it
stays consistent with releases.

## Decisions

1. **`package.json` `version` is the single source of truth** (semantic
   versioning, `Major.Minor.Patch`). There is exactly one place to change.

2. **Injected at build time, not imported at runtime.** `vite.config.ts` reads
   `package.json` and exposes the value as a compile-time constant
   `__APP_VERSION__` via Vite's `define`. `src/lib/appInfo.ts` re-exports it as
   `APP_VERSION` / `APP_VERSION_LABEL` (`"v0.1.0"`). This avoids bundling
   `package.json` and keeps the version a plain string the UI can render. It is
   also active under Vitest (which uses the same Vite pipeline), so tests see a
   real version.

3. **Bumping = `pnpm version <patch|minor|major>`.** That command updates
   `package.json` **and** creates a matching `vX.Y.Z` commit + git tag. The
   existing `build-package` workflow already triggers on `tags: ['v*']`, so the
   released, packaged artifact's version is always exactly its tag — no manual
   sync, no drift. (Tagging is the configuration step the repo needs; nothing
   else is required.)

4. **An `AboutModal`, reachable from two places:** the desktop sidebar footer
   (as "About · v0.1.0") and a card on the Settings page (so it's reachable on
   mobile, which has no sidebar). It shows the app name + tagline, the version,
   the author **Samanway Ghatak** linking to **https://devil1993.github.io**, an
   offline-first note, and the MIT licence.

5. **Copy is internationalised; identity is not.** All About text lives in a new
   `about` i18n namespace (en/es/de — ADR 0012). The author name, profile URL
   and the version string are proper nouns / data and are never translated.

## Consequences

- Users can see exactly which version they're running (useful for bug reports),
  and the number is guaranteed to match the release tag.
- Releasing is one command (`pnpm version …` → push the tag); the CI packages it.
- Versioning policy is now explicit: breaking → major, features → minor, fixes →
  patch. The first public milestone can be cut by `pnpm version 1.0.0`.
- One more namespace to keep complete across languages (guarded by the i18n
  resource-completeness test).
