# 0025 — PR previews on GitHub Pages

- **Status:** Accepted
- **Date:** 2026-12-14
- **Type:** Process / Architecture
- **Relates to:** 0009 (PWA), 0014 (GitHub Pages deploy), 0024 (storage)

## Context

Some changes (on-device AI, phone layouts) can only be judged on a real phone
before merging. The app deploys to GitHub Pages from `main` only (ADR 0014),
and we don't want another hosting account just for previews.

## Options

1. **Netlify / Vercel / Cloudflare Pages previews.** Automatic and on a separate
   origin, but needs another account and app connected to the repo.
2. **Previews inside the existing Pages site**, under `<base>preview/pr-<N>/`.
   No new accounts, but the preview shares the real app's origin.
3. No previews; test locally only (not possible on a phone).

## Decision

Option 2, opt-in per PR with the `preview` label.

- `deploy-pages.yml` builds `main` at the root as before, then builds every open,
  **same-repository** PR labelled `preview` with
  `VITE_BASE=<base>preview/pr-<N>/` and `VITE_PREVIEW_LABEL="PR <N>"`, and
  copies each into the Pages artifact. Fork PRs are never built (their code
  would run with deploy permissions). A failing preview build only warns; it
  never blocks the real deploy.
- `pr-preview.yml` re-runs the deploy on `main` (`workflow_dispatch`) when a
  labelled PR is opened, pushed to, labelled, unlabelled or closed, and posts
  the preview link once. A closed or unlabelled PR's preview disappears on the
  next deploy.
- **Shared origin safeguards:**
  - Preview builds use a separate IndexedDB database (`khorcha-bhag-preview`),
    so a preview can never read, migrate or overwrite real data. To test with
    real entries, back up in the real app and restore the file in the preview.
  - The real app's service worker skips `/preview/` paths
    (`navigateFallbackDenylist`), so it never serves the real app there.
  - Previews show a banner and have a different installed-app name.

## Consequences

- A phone can open `https://<owner>.github.io/<repo>/preview/pr-<N>/` a few
  minutes after each push.
- Every deploy rebuilds all labelled previews, so keep few PRs labelled.
- Hard-reloading a deep link inside a preview before its service worker has
  installed falls back to the real app's `404.html`; open the preview from its
  root URL first.
- Browser storage quotas and persistence are per origin, so previews count
  toward the real app's quota.
