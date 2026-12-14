/**
 * Static app metadata for the About dialog and version display.
 *
 * The version is the single source of truth from package.json, injected at
 * build time (see vite.config.ts). Names/URLs are proper nouns and are NOT
 * translated. See ADR 0013.
 */

/** Major.Minor.Patch, e.g. "0.1.0". */
export const APP_VERSION: string = __APP_VERSION__;

/** Display form, e.g. "v0.1.0". */
export const APP_VERSION_LABEL = `v${APP_VERSION}`;

/**
 * Set in PR preview builds only (e.g. "PR 33"). Previews keep their data in a
 * separate database and show a banner. See ADR 0025.
 */
export const PREVIEW_LABEL: string = __PREVIEW_LABEL__;

export const AUTHOR_NAME = 'Samanway Ghatak';
export const AUTHOR_URL = 'https://devil1993.github.io';

export const LICENSE = 'MIT';
