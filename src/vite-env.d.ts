/// <reference types="vite/client" />

/**
 * App version (Major.Minor.Patch), injected at build time from package.json by
 * Vite's `define` (see vite.config.ts / ADR 0013).
 */
declare const __APP_VERSION__: string;

/**
 * Non-empty only in PR preview builds (e.g. "PR 33"); see ADR 0025.
 */
declare const __PREVIEW_LABEL__: string;
