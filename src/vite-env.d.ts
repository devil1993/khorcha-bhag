/// <reference types="vite/client" />

/**
 * App version (Major.Minor.Patch), injected at build time from package.json by
 * Vite's `define` (see vite.config.ts / ADR 0013).
 */
declare const __APP_VERSION__: string;
