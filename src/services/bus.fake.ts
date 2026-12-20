import type { BusMessage } from '../core/tabs/protocol';
import type { TabBus } from './types';

export interface FakeBus extends TabBus {
  readonly closed: boolean;
}

export interface FakeBusNetwork {
  createBus(tabId: string): FakeBus;
  /** Delivers a message only when the predicate returns true. */
  setFilter(f: ((msg: BusMessage, toTabId: string) => boolean) | null): void;
  /** Simulates a tab that stops sending and receiving, without a `bye`. */
  disconnect(tabId: string): void;
  reconnect(tabId: string): void;
  readonly log: BusMessage[];
}

/** Connects several fake buses. Delivery is synchronous, FIFO and non-reentrant; the sender never hears itself. */
export function createFakeBusNetwork(): FakeBusNetwork {
  const buses = new Map<string, { handlers: Set<(m: BusMessage) => void>; closed: boolean }>();
  const offline = new Set<string>();
  const log: BusMessage[] = [];
  const queue: { msg: BusMessage; to: string }[] = [];
  let filter: ((msg: BusMessage, toTabId: string) => boolean) | null = null;
  let draining = false;

  const drain = (): void => {
    if (draining) return;
    draining = true;
    try {
      for (let item = queue.shift(); item; item = queue.shift()) {
        const target = buses.get(item.to);
        if (!target || target.closed || offline.has(item.to)) continue;
        for (const h of [...target.handlers]) h(item.msg);
      }
    } finally {
      draining = false;
    }
  };

  return {
    log,
    setFilter: (f) => {
      filter = f;
    },
    disconnect: (id) => offline.add(id),
    reconnect: (id) => offline.delete(id),
    createBus(tabId) {
      const me = { handlers: new Set<(m: BusMessage) => void>(), closed: false };
      buses.set(tabId, me);
      return {
        tabId,
        transport: 'broadcast',
        get closed() {
          return me.closed;
        },
        post(msg) {
          if (me.closed || offline.has(tabId)) return;
          log.push(msg);
          for (const to of buses.keys()) {
            if (to === tabId) continue;
            if (filter && !filter(msg, to)) continue;
            queue.push({ msg, to });
          }
          drain();
        },
        subscribe(h) {
          me.handlers.add(h);
          return () => me.handlers.delete(h);
        },
        close() {
          me.closed = true;
          me.handlers.clear();
        },
      };
    },
  };
}
