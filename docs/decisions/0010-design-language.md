# 0010 — Design language: Bengali-inspired "Alpona"

- **Status:** Accepted
- **Date:** 2026-06-15
- **Type:** Design

## Context

The brief wants a "modern and catchy UX" with a "cool landing page", and notes
that the name is a Bengali-language easter egg — encouraging Bengali-inspired
fonts/vector imagery as a tasteful touch.

## The easter egg

**খরচ (Khorcha)** = "expense / spending"; **ভাগ (Bhag)** = "to split / share".
So **Khorcha-Bhag** literally means *"split the spending"* — the app's two
features in its name.

## Decisions

1. **Palette — festive but calm.** Deep **teal** (`brand`) as the primary, warm
   **turmeric** (amber) and **terracotta** as accents, on a soft **parchment**
   background with near-black **ink** text. This evokes Bengali festivity
   (alpona, turmeric, terracotta pottery) without garishness.

2. **Typography.** `Baloo Da 2` for display/headings (it is a typeface with both
   Latin and **Bengali** glyph support and a friendly, rounded character) and
   `Hind Siliguri` for body (a clean Devanagari/Bengali-capable text face). Both
   are loaded from Google Fonts. This lets us drop occasional Bengali-script
   accents (e.g. খরচ-ভাগ) that render correctly.

3. **Motif — Alpona.** *Alpona* are white rice-paste folk floral/geometric
   patterns drawn on floors during Bengali festivals. We render original,
   hand-authored **inline SVG** alpona flourishes and a dotted "alpona grid"
   background — purely decorative, performant, and scalable (no raster assets,
   no external image dependency).

4. **Componentry.** Rounded-2xl/3xl cards, soft shadows (`shadow-soft`,
   `shadow-lift`), a sidebar-on-desktop / bottom-tab-bar-on-mobile shell, and a
   landing page leading with the tagline **"Track your khorcha. Split your
   bhag."** and clear CTAs into both features.

## Consequences

- A distinctive, cohesive identity that is culturally rooted yet modern and not
  template-generic.
- All imagery is inline SVG → zero extra network requests, crisp at any DPI,
  themeable via the palette.
- Bengali script is genuinely supported (not just transliteration) thanks to the
  chosen fonts.
