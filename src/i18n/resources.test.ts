import { describe, it, expect } from 'vitest';
import {
  DEFAULT_LANGUAGE,
  NAMESPACES,
  SUPPORTED_LANGUAGES,
  SUPPORTED_LANGUAGE_CODES,
  normalizeLanguage,
  resources,
} from './resources';

type Json = Record<string, unknown>;

/** Collect every leaf key path (e.g. "actions.cancel") in an object. */
function leafKeys(obj: Json, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return leafKeys(v as Json, path);
    }
    return [path];
  });
}

const LANGS = SUPPORTED_LANGUAGE_CODES;

describe('i18n resources', () => {
  it('registers exactly the supported languages', () => {
    expect(Object.keys(resources).sort()).toEqual([...LANGS].sort());
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([...LANGS]);
  });

  it('ships English as the default/source language', () => {
    expect(DEFAULT_LANGUAGE).toBe('en');
    expect(LANGS).toContain('en');
  });

  // Every namespace must exist in every language with an identical key tree, so
  // no string silently falls back to English. English is the source of truth.
  for (const ns of NAMESPACES) {
    describe(`namespace "${ns}"`, () => {
      const enKeys = leafKeys(
        resources.en[ns as keyof typeof resources.en] as Json,
      ).sort();

      it('has keys in English', () => {
        expect(enKeys.length).toBeGreaterThan(0);
      });

      for (const lang of LANGS.filter((l) => l !== 'en')) {
        it(`"${lang}" has the same keys as English (no missing / extra)`, () => {
          const bundle = resources[lang as keyof typeof resources];
          const nsBundle = bundle[ns as keyof typeof bundle] as Json;
          expect(leafKeys(nsBundle).sort()).toEqual(enKeys);
        });
      }
    });
  }
});

describe('normalizeLanguage', () => {
  it('passes through supported codes', () => {
    expect(normalizeLanguage('es')).toBe('es');
    expect(normalizeLanguage('de')).toBe('de');
  });

  it('strips region subtags (es-MX → es)', () => {
    expect(normalizeLanguage('es-MX')).toBe('es');
    expect(normalizeLanguage('de-AT')).toBe('de');
  });

  it('falls back to the default for unsupported / empty input', () => {
    expect(normalizeLanguage('fr')).toBe(DEFAULT_LANGUAGE);
    expect(normalizeLanguage(undefined)).toBe(DEFAULT_LANGUAGE);
    expect(normalizeLanguage('')).toBe(DEFAULT_LANGUAGE);
  });
});
