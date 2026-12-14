/**
 * Persistent storage (ADR 0024). Without it the browser treats IndexedDB as
 * "best-effort" and may evict it under storage pressure. Thin wrapper over
 * `navigator.storage` so the rest of the app never touches it directly, and
 * so tests can pass in a fake.
 */

/** `persisted` = protected from eviction; `unsupported` = the API is missing. */
export type PersistenceState = 'persisted' | 'not-persisted' | 'unsupported';

/** The slice of `StorageManager` this module uses. */
export interface PersistApi {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

function defaultApi(): PersistApi | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.storage;
}

/** Whether the app's storage is currently protected from eviction. */
export async function getPersistenceState(
  api: PersistApi | undefined = defaultApi(),
): Promise<PersistenceState> {
  if (!api?.persisted || !api.persist) return 'unsupported';
  try {
    return (await api.persisted()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'unsupported';
  }
}

/**
 * Ask the browser to keep the app's data. A no-op when already granted.
 * Chromium decides silently from engagement (installed PWAs are granted);
 * Firefox may show a prompt, so callers should only ask once there is data.
 */
export async function requestPersistentStorage(
  api: PersistApi | undefined = defaultApi(),
): Promise<PersistenceState> {
  const state = await getPersistenceState(api);
  if (state !== 'not-persisted' || !api?.persist) return state;
  try {
    return (await api.persist()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'not-persisted';
  }
}
