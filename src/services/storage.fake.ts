import type { KeyValueStore } from './types';

export interface FakeKeyValueStore extends KeyValueStore {
  /** Direct access to the stored data, for tests. */
  readonly data: Map<string, string>;
}

/** In-memory store. With `available: false` every operation fails like a blocked localStorage. */
export function createFakeStorage(opts: { available?: boolean } = {}): FakeKeyValueStore {
  const available = opts.available ?? true;
  const data = new Map<string, string>();
  return {
    available,
    data,
    get: (key) => (available ? (data.get(key) ?? null) : null),
    set: (key, value) => {
      if (!available) return false;
      data.set(key, value);
      return true;
    },
    remove: (key) => {
      if (available) data.delete(key);
    },
  };
}
