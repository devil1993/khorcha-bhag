# 0009 — PWA & offline strategy

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Architecture

## Context

The product is delivered as an installable PWA that must launch and work with no
network, since all data is local (ADR 0003).

## Decision

Use **`vite-plugin-pwa`** (Workbox under the hood) with:

- `registerType: 'autoUpdate'` — new versions activate without a manual prompt;
  acceptable because there is no server-side data to coordinate.
- A precache of the app shell (`globPatterns` over js/css/html/svg/png/woff2) so
  the whole UI is available offline after first load.
- A web app manifest (name, theme/background colours from the Bengali palette,
  standalone display, maskable icons) so the app is installable on mobile/desktop.

Because **all data lives in IndexedDB on the device**, "offline support" is
mostly about caching the static shell — there are no API calls to queue or
reconcile in v1. When online mode lands (ADR 0006), Workbox runtime caching and
Firestore's own offline persistence will handle network data.

## Consequences

- Installable, launches offline, feels native (standalone, themed).
- `devOptions.enabled: false` keeps the service worker out of the dev loop to
  avoid stale-cache confusion while developing.
- Auto-update means users always get the latest shell; safe given local-only
  data.
