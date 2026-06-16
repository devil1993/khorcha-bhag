# 0012 — Internationalization (i18n) with resource files

- **Status:** Accepted
- **Date:** 2026-06-16
- **Type:** Analysis / Architecture
- **Relates to:** 0001 (scope), 0002 (DataProvider seam), 0007 (tech stack),
  0010 (design language)

## Context

The app shipped English-only with copy hard-coded in components. We want the UI
available in more than one language.

### Requirement

1. **All text the user sees comes from resource files** — no user-facing string
   is hard-coded in a component. (Data the user typed — category names, Bhag
   names, member names, amounts — is *not* UI copy and is never translated.)
2. The app **detects the initial language from the browser**.
3. The user can **change the language in Settings**.
4. It **defaults to English** when the browser language isn't supported.
5. Ship with **English, Spanish and German**; adding more must be cheap.

## Decisions

1. **Library: `react-i18next` + `i18next`** (with
   `i18next-browser-languagedetector`). It's the de-facto standard for React,
   supports namespaces, interpolation and the `<Trans>` component for strings
   with embedded markup, and adds no backend requirement. (ADR 0007 tech-stack.)

2. **Resources are bundled JSON files**, one per language per namespace under
   `src/i18n/locales/<lang>/<namespace>.json`. Namespaces mirror the app's
   structure — `common`, `landing`, `khorcha`, `bhag`, `settings` — so each
   feature owns its strings and the files stay reviewable. Because they're
   bundled (not fetched), translations are available **synchronously and
   offline** — consistent with the offline-first product (ADR 0001/0009), hence
   `useSuspense: false`.

3. **Shared vocabulary lives in `common`.** Generic actions/fields (Cancel,
   Save, Amount, Date, …) are defined once in `common` and reused across
   features, so the same concept reads identically everywhere and in every
   language.

4. **Browser detection for the first guess; app Settings for the durable
   preference.** On first load the detector reads `navigator` and normalises to
   a supported code (e.g. `es-MX` → `es`), falling back to English. The *chosen*
   language is stored on `Settings.language` and therefore persists **through
   the DataProvider seam** (ADR 0002) — it travels with a JSON backup and is
   ready for online mode — rather than in `localStorage`. `App` watches
   `settings.language` and calls `i18n.changeLanguage`, making the stored
   preference authoritative once set. The detector deliberately does not cache,
   to avoid a second, competing source of truth.

5. **English is the source language and stays byte-identical.** The migration
   extracted existing copy verbatim into `en/*.json`; unit and Playwright tests
   assert exact English, so they keep passing. i18n is initialised in the test
   setup so components render real English copy under test.

6. **Adding a language is additive:** drop in a `locales/<lang>/` folder of
   namespace files and add one entry to `SUPPORTED_LANGUAGES` in
   `src/i18n/resources.ts`. No component changes.

## Consequences

- Every screen is localisable; English, Spanish and German ship now.
- Translators work in plain JSON, organised by feature; engineers reuse `common`
  for shared terms to keep wording consistent.
- The language preference is part of the user's portable data, not a
  device-local cookie — coherent with the offline-first, online-ready design.
- New trade-off to maintain: every key must exist in all shipped languages.
  Keys are not statically type-checked against the JSON; a missing key falls
  back to English (the `fallbackLng`). A completeness check guards against drift.
- Brand/loanwords ("Khorcha", "Bhag") and the decorative Bengali script remain
  untranslated by design (ADR 0010).
