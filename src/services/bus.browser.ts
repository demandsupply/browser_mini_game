import { SERVICES, TABS } from '../config';
import {
  decodeStorageEnvelope,
  encodeStorageEnvelope,
  parseBusMessage,
  type BusMessage,
} from '../core/tabs/protocol';
import type { TabBus } from './types';

export interface BusDeps {
  window?: Window;
  /** Pass `undefined` explicitly to simulate a browser without BroadcastChannel. */
  BroadcastChannel?: typeof BroadcastChannel | undefined;
  storage?: Storage | null;
  now?: () => number;
}

/** Tab bus: BroadcastChannel when present, otherwise `localStorage` events, otherwise nothing. */
export function createBusService(tabId: string, deps: BusDeps = {}): TabBus {
  const win = deps.window ?? window;
  const BC = 'BroadcastChannel' in deps ? deps.BroadcastChannel : globalThis.BroadcastChannel;
  const now = deps.now ?? ((): number => Date.now());
  const handlers = new Set<(m: BusMessage) => void>();
  let closed = false;

  const findStorage = (): Storage | null => {
    try {
      const candidate = 'storage' in deps ? (deps.storage ?? null) : win.localStorage;
      candidate?.setItem(SERVICES.probeKey, '1');
      candidate?.removeItem(SERVICES.probeKey);
      return candidate;
    } catch {
      return null;
    }
  };

  const deliver = (raw: unknown): void => {
    const msg = parseBusMessage(raw);
    if (!msg || msg.from === tabId || closed) return;
    for (const h of [...handlers]) h(msg);
  };

  const storage = findStorage();

  let transport: TabBus['transport'] = 'none';
  let post: (msg: BusMessage) => void = () => undefined;
  let teardown: () => void = () => undefined;

  if (typeof BC === 'function') {
    transport = 'broadcast';
    const channel = new BC(TABS.channel);
    channel.onmessage = (e: MessageEvent) => {
      deliver(e.data);
    };
    post = (msg) => {
      try {
        channel.postMessage(msg);
      } catch {
        // Ignored: a closed channel must not break the game.
      }
    };
    teardown = () => {
      channel.onmessage = null;
      channel.close();
    };
  } else if (storage) {
    transport = 'storage';
    const store = storage;
    let seq = 0;
    const seen: string[] = [];
    const seenSet = new Set<string>();
    const onStorage = (e: StorageEvent): void => {
      if (e.key !== TABS.busKey) return;
      const env = decodeStorageEnvelope(e.newValue);
      if (!env || seenSet.has(env.id)) return;
      seen.push(env.id);
      seenSet.add(env.id);
      if (seen.length > TABS.seenIds) {
        const old = seen.shift();
        if (old !== undefined) seenSet.delete(old);
      }
      deliver(env.msg);
    };
    win.addEventListener('storage', onStorage);
    post = (msg) => {
      try {
        store.setItem(TABS.busKey, encodeStorageEnvelope({ id: `${tabId}:${String(++seq)}`, t: now(), msg }));
      } catch {
        // Ignored: quota or blocked storage.
      }
    };
    teardown = () => {
      win.removeEventListener('storage', onStorage);
    };
  }

  return {
    tabId,
    transport,
    post(msg) {
      if (!closed) post(msg);
    },
    subscribe(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    close() {
      if (closed) return;
      closed = true;
      handlers.clear();
      teardown();
    },
  };
}
