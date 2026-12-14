/**
 * Translation resources and the list of supported languages.
 *
 * Resources are bundled as JSON "resource files" (one per language per
 * namespace under `./locales/<lang>/<namespace>.json`) so they ship with the
 * app and are available offline with no network fetch. To add a language:
 * create its folder of namespace files, then add an entry here and in
 * {@link SUPPORTED_LANGUAGES}.
 */
import type { LanguageCode } from '@/core/types';

import enCommon from './locales/en/common.json';
import enLanding from './locales/en/landing.json';
import enKhorcha from './locales/en/khorcha.json';
import enBhag from './locales/en/bhag.json';
import enSettings from './locales/en/settings.json';
import enAbout from './locales/en/about.json';
import enGuide from './locales/en/guide.json';
import enAsk from './locales/en/ask.json';

import esCommon from './locales/es/common.json';
import esLanding from './locales/es/landing.json';
import esKhorcha from './locales/es/khorcha.json';
import esBhag from './locales/es/bhag.json';
import esSettings from './locales/es/settings.json';
import esAbout from './locales/es/about.json';
import esGuide from './locales/es/guide.json';
import esAsk from './locales/es/ask.json';

import deCommon from './locales/de/common.json';
import deLanding from './locales/de/landing.json';
import deKhorcha from './locales/de/khorcha.json';
import deBhag from './locales/de/bhag.json';
import deSettings from './locales/de/settings.json';
import deAbout from './locales/de/about.json';
import deGuide from './locales/de/guide.json';
import deAsk from './locales/de/ask.json';

export interface LanguageMeta {
  code: LanguageCode;
  /** English name, used as the Settings list label. */
  label: string;
  /** Endonym, shown alongside the label. */
  nativeName: string;
}

/** The languages the app ships translations for. English is the source. */
export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: 'en', label: 'English', nativeName: 'English' },
  { code: 'es', label: 'Spanish', nativeName: 'Español' },
  { code: 'de', label: 'German', nativeName: 'Deutsch' },
];

export const SUPPORTED_LANGUAGE_CODES: readonly LanguageCode[] =
  SUPPORTED_LANGUAGES.map((l) => l.code);

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

/** i18next namespaces. One JSON resource file per namespace per language. */
export const NAMESPACES = [
  'common',
  'landing',
  'khorcha',
  'bhag',
  'settings',
  'about',
  'guide',
  'ask',
] as const;

export const resources = {
  en: {
    common: enCommon,
    landing: enLanding,
    khorcha: enKhorcha,
    bhag: enBhag,
    settings: enSettings,
    about: enAbout,
    guide: enGuide,
    ask: enAsk,
  },
  es: {
    common: esCommon,
    landing: esLanding,
    khorcha: esKhorcha,
    bhag: esBhag,
    settings: esSettings,
    about: esAbout,
    guide: esGuide,
    ask: esAsk,
  },
  de: {
    common: deCommon,
    landing: deLanding,
    khorcha: deKhorcha,
    bhag: deBhag,
    settings: deSettings,
    about: deAbout,
    guide: deGuide,
    ask: deAsk,
  },
} as const;

/**
 * Normalise an arbitrary BCP-47 tag (e.g. "es-MX") or stored value to one of
 * our supported codes, falling back to the default. Used when reconciling the
 * detector / stored preference with the language picker.
 */
export function normalizeLanguage(value: string | undefined): LanguageCode {
  if (!value) return DEFAULT_LANGUAGE;
  const base = value.toLowerCase().split('-')[0];
  const match = SUPPORTED_LANGUAGE_CODES.find((c) => c === base);
  return match ?? DEFAULT_LANGUAGE;
}
