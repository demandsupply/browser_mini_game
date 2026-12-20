import { SERVICES } from '../config';
import type { KeyValueStore } from './types';

export interface StorageDeps {
  window?: Pick<Window, 'localStorage' | 'sessionStorage'>;
}

const unavailable: KeyValueStore = {
  available: false,
  get: () => null,
  set: () => false,
  remove: () => undefined,
};

/** Wraps `localStorage` / `sessionStorage`: it never throws, and reports whether it works. */
export function createBrowserStorage(kind: 'local' | 'session', deps: StorageDeps = {}): KeyValueStore {
  let store: Storage;
  try {
    const win = deps.window ?? window;
    store = kind === 'local' ? win.localStorage : win.sessionStorage;
    store.setItem(SERVICES.probeKey, '1');
    store.removeItem(SERVICES.probeKey);
  } catch {
    return unavailable;
  }
  return {
    available: true,
    get(key) {
      try {
        return store.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        store.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        store.removeItem(key);
      } catch {
        // Ignored: removal is best effort.
      }
    },
  };
}
