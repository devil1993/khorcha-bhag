/**
 * Collision-resistant id generation. Prefers the platform `crypto.randomUUID`
 * and falls back to a time-seeded random for very old engines / test shims.
 */
export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  // Fallback: timestamp + random. Not cryptographically strong, but unique
  // enough for a single-device offline store.
  const rand = Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rand}`;
}
