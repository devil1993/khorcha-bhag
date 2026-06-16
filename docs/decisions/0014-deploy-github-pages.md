# 0014 — Continuous deployment to GitHub Pages

- **Status:** Accepted
- **Date:** 2026-06-16
- **Type:** Architecture / Process
- **Relates to:** 0009 (PWA & offline), 0013 (versioning), and the
  `build-package` release workflow

## Context

Deployment was deliberately left open (ADR 0001; the `build-package` workflow
just produces a downloadable artifact). We now want the app **hosted
automatically**. GitHub Pages is free, ships static files straight from the
repo, and needs no extra accounts — a good fit for a static, offline-first PWA.

The wrinkle: a **project** Pages site is served from a sub-path,
`https://<owner>.github.io/<repo>/` (here `…/khorcha-bhag/`), not the domain
root. A Vite SPA built for `/` would request assets from the wrong place and the
client router would mismatch.

## Decisions

1. **Deploy with GitHub Actions** (`.github/workflows/deploy-pages.yml`) on push
   to `main` (plus manual dispatch), using the official
   `upload-pages-artifact` + `deploy-pages` actions with OIDC. **One-time setup:**
   repo *Settings → Pages → Source = "GitHub Actions"*.

2. **Base path is derived, not hard-coded.** The workflow computes the base from
   `GITHUB_REPOSITORY` — `/<repo>/` for a project site, `/` for a
   `*.github.io` user/org repo — and passes it as `VITE_BASE`. `vite.config.ts`
   reads `process.env.VITE_BASE` (default `/`). This survives a repo rename and
   keeps local dev / e2e on `/`.

3. **Router and PWA follow the base.** `main.tsx` sets the React Router
   `basename` from `import.meta.env.BASE_URL`; the PWA manifest `start_url`/
   `scope` are relative (`.`) so an installed app works under the sub-path. The
   service worker registration path is handled by `vite-plugin-pwa` from the
   Vite base.

4. **SPA deep-link fallback.** Pages is static, so a hard load of
   `/khorcha/expenses` would 404. The build copies `index.html` to `404.html`
   (Pages serves it while preserving the URL, so the router takes over) and adds
   `.nojekyll`.

5. **Coexists with existing workflows.** `ci.yml` still gates quality
   (typecheck/lint/test/e2e) on every push; `build-package.yml` still produces a
   tagged, downloadable artifact for deploying to any other host. Pages is the
   always-on live build; `pnpm build` runs `tsc -b` first, so type errors fail
   the deploy.

## Consequences

- Every merge to `main` publishes the live app at
  `https://devil1993.github.io/khorcha-bhag/`, PWA and offline support intact
  under the sub-path.
- Moving to a **custom domain** (or a user/org `*.github.io` repo) needs no code
  change — base resolves to `/`; just add the domain (a `CNAME`) in Pages.
- Trade-off: deploy runs on each `main` push without an explicit test gate
  (CI runs in parallel). If that becomes risky, gate deploy on CI via a
  `workflow_run` trigger.
