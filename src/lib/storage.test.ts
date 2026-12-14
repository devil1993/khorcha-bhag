import { describe, it, expect, vi } from 'vitest';
import { getPersistenceState, requestPersistentStorage } from './storage';

describe('getPersistenceState', () => {
  it('reports unsupported when the API is missing', async () => {
    expect(await getPersistenceState(undefined)).toBe('unsupported');
    expect(await getPersistenceState({})).toBe('unsupported');
  });

  it('reports the browser answer', async () => {
    const persist = vi.fn();
    expect(
      await getPersistenceState({ persisted: async () => true, persist }),
    ).toBe('persisted');
    expect(
      await getPersistenceState({ persisted: async () => false, persist }),
    ).toBe('not-persisted');
  });

  it('treats a throwing API as unsupported', async () => {
    const api = {
      persisted: () => Promise.reject(new Error('nope')),
      persist: vi.fn(),
    };
    expect(await getPersistenceState(api)).toBe('unsupported');
  });
});

describe('requestPersistentStorage', () => {
  it('does not ask again when already persisted', async () => {
    const persist = vi.fn(async () => true);
    const state = await requestPersistentStorage({
      persisted: async () => true,
      persist,
    });
    expect(state).toBe('persisted');
    expect(persist).not.toHaveBeenCalled();
  });

  it('asks and returns granted', async () => {
    const persist = vi.fn(async () => true);
    const state = await requestPersistentStorage({
      persisted: async () => false,
      persist,
    });
    expect(state).toBe('persisted');
    expect(persist).toHaveBeenCalledOnce();
  });

  it('asks and returns denied', async () => {
    const state = await requestPersistentStorage({
      persisted: async () => false,
      persist: async () => false,
    });
    expect(state).toBe('not-persisted');
  });

  it('survives a throwing persist()', async () => {
    const state = await requestPersistentStorage({
      persisted: async () => false,
      persist: () => Promise.reject(new Error('blocked')),
    });
    expect(state).toBe('not-persisted');
  });

  it('is a no-op where unsupported', async () => {
    expect(await requestPersistentStorage(undefined)).toBe('unsupported');
  });
});
