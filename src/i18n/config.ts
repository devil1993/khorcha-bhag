/**
 * i18n bootstrap. Import this once, early (see `main.tsx` and the test setup),
 * before anything renders.
 *
 * Resources are bundled (no network backend), so translations are ready
 * synchronously on first paint — hence `useSuspense: false`. The *initial*
 * language is detected from the browser (navigator), constrained to the
 * supported set and defaulting to English. The *durable* preference lives in
 * app Settings via the DataProvider seam (App syncs i18next to it), so the
 * detector deliberately does not cache to localStorage — see ADR 0012.
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import {
  DEFAULT_LANGUAGE,
  NAMESPACES,
  SUPPORTED_LANGUAGE_CODES,
  resources,
} from './resources';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGE_CODES as string[],
    // Treat "es-MX" etc. as "es" so a regional browser locale still matches.
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    ns: NAMESPACES as unknown as string[],
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    detection: {
      // First guess from the browser only; persistence is via app Settings.
      order: ['navigator'],
      caches: [],
    },
    react: { useSuspense: false },
    returnNull: false,
  });

export default i18n;
