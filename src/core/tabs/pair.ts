/** Two-tab session of level 6 (GDD 8.6): roles, the other tab (hello, heartbeat, bye, 90 s), and the messages of the level. */
import { LEVEL6, TABS } from '../../config';
import type { ClockService, LifecycleService, TabBus } from '../../services/types';
import type { BusBody, BusMessage, TabRole } from './protocol';

export interface PairDeps {
  bus: TabBus;
  clock: ClockService;
  lifecycle: LifecycleService;
}

export interface PairOptions {
  role: 'A' | 'B';
  /** Does this tab hold Pip now? (heartbeat) */
  hasPip(): boolean;
  /** Shared level state in seconds (answers to `hello`). */
  getState(): { gateOpen: number; bridgeOut: number };
}

export type PairEvent =
  | { readonly t: 'hello' }
  | { readonly t: 'peer-up' }
  | { readonly t: 'peer-lost' }
  /** The heartbeat of the other tab says it holds Pip. */
  | { readonly t: 'peer-pip' }
  | { readonly t: 'transfer'; readonly y: number; readonly vy: number; readonly facing: -1 | 1 }
  | { readonly t: 'ack' }
  | { readonly t: 'state'; readonly gateOpen: number; readonly bridgeOut: number }
  | { readonly t: 'complete' }
  | { readonly t: 'moved' };

export type PeerStatus = 'none' | 'alive' | 'lost';

export interface Pair {
  readonly role: 'A' | 'B';
  start(): void;
  status(): 'active' | 'moved';
  peer(): PeerStatus;
  peerId(): string | null;
  /** The last heartbeat of the other tab said it holds Pip. */
  peerHasPip(): boolean;
  /** Heartbeat now (e.g. after Pip changed tab). */
  heartbeat(): void;
  postTransfer(y: number, vy: number, facing: -1 | 1): void;
  postAck(): void;
  postState(gateOpen: number, bridgeOut: number): void;
  postComplete(): void;
  /** The link was clicked: counts a failure if no `hello` arrives in time. */
  linkClicked(): void;
  singleOffered(): boolean;
  on(h: (e: PairEvent) => void): () => void;
  dispose(): void;
}

export function createPair(deps: PairDeps, opts: PairOptions): Pair {
  const { bus, clock, lifecycle } = deps;
  const role = opts.role;
  const handlers = new Set<(e: PairEvent) => void>();
  const roles = new Map<string, TabRole>();
  let since = 0;
  let status: 'active' | 'moved' = 'active';
  let peer: PeerStatus = 'none';
  let peerId: string | null = null;
  let peerSince = -Infinity;
  let peerHasPip = false;
  let lastHeard = 0;
  let started = false;
  let disposed = false;
  let helloCount = 0;
  let helloFails = 0;
  let offered = false;
  let cancelBeat: (() => void) | null = null;
  let cancelGrace: (() => void) | null = null;
  const cancelClicks = new Set<() => void>();
  const cleanups: (() => void)[] = [];

  const emit = (e: PairEvent): void => {
    for (const h of [...handlers]) h(e);
  };
  const send = (body: BusBody): void => {
    if (!disposed) bus.post({ ...body, from: bus.tabId });
  };
  const heartbeat = (): void => {
    if (status !== 'active') return;
    send({ type: 'heartbeat', role, active: false, epoch: 0, since, hasPip: opts.hasPip() });
  };
  const postState = (): void => {
    const s = opts.getState();
    send({ type: 'state', gateOpen: s.gateOpen, bridgeOut: s.bridgeOut });
  };
  const clearGrace = (): void => {
    cancelGrace?.();
    cancelGrace = null;
  };
  const lose = (): void => {
    clearGrace();
    if (peer !== 'alive') return;
    peer = 'lost';
    peerHasPip = false;
    peerSince = -Infinity;
    emit({ t: 'peer-lost' });
  };
  /** The sender becomes (or stays) the other tab; returns false when it must be ignored. */
  const adopt = (from: string, theirSince: number | null): boolean => {
    if (peerId !== null && from !== peerId && peer === 'alive') {
      // Another tab of the other role: the more recent one takes over.
      if (theirSince === null) return false;
      const newer = theirSince > peerSince || (theirSince === peerSince && from > peerId);
      if (!newer) return false;
    }
    const wasAlive = peer === 'alive';
    const changed = from !== peerId;
    if (changed) clearGrace();
    peerId = from;
    if (theirSince !== null) peerSince = theirSince;
    else if (changed) peerSince = -Infinity;
    peer = 'alive';
    lastHeard = clock.now();
    if (!wasAlive) emit({ t: 'peer-up' });
    return true;
  };
  const becomeMoved = (): void => {
    status = 'moved';
    cancelBeat?.();
    cancelBeat = null;
    clearGrace();
    emit({ t: 'moved' });
  };

  const onMessage = (msg: BusMessage): void => {
    if (disposed || status !== 'active') return;
    const from = msg.from;
    switch (msg.type) {
      case 'hello': {
        if (msg.role === 'main') return;
        roles.set(from, msg.role);
        if (msg.role === role) {
          heartbeat();
          return;
        }
        if (!adopt(from, null)) {
          heartbeat();
          return;
        }
        helloCount++;
        emit({ t: 'hello' });
        heartbeat();
        postState();
        return;
      }
      case 'heartbeat': {
        if (msg.role === 'main') return;
        roles.set(from, msg.role);
        if (msg.role === role) {
          const newer = msg.since > since || (msg.since === since && from > bus.tabId);
          if (newer) becomeMoved();
          return;
        }
        if (!adopt(from, msg.since)) return;
        if (msg.hasPip) clearGrace();
        peerHasPip = msg.hasPip;
        if (msg.hasPip) emit({ t: 'peer-pip' });
        return;
      }
      case 'state': {
        if (roles.get(from) === role) return;
        if (from === peerId) lastHeard = clock.now();
        emit({ t: 'state', gateOpen: msg.gateOpen, bridgeOut: msg.bridgeOut });
        return;
      }
      case 'bye': {
        if (from !== peerId) return;
        if (peerHasPip) {
          clearGrace();
          cancelGrace = clock.after(LEVEL6.byeGraceMs, () => {
            cancelGrace = null;
            lose();
          });
        } else lose();
        return;
      }
      case 'pip-ack':
        if (from === peerId) emit({ t: 'ack' });
        return;
      case 'level-complete':
        if (from === peerId) emit({ t: 'complete' });
        return;
      case 'pip-transfer':
        if (msg.to !== role || roles.get(from) === role) return;
        emit({ t: 'transfer', y: msg.y, vy: msg.vy, facing: msg.facing });
        return;
      default:
        return;
    }
  };

  const api: Pair = {
    role,
    start() {
      if (started || disposed) return;
      started = true;
      since = clock.now();
      cleanups.push(bus.subscribe(onMessage));
      cleanups.push(
        lifecycle.onPageHide(() => {
          send({ type: 'bye' });
        }),
      );
      send({ type: 'hello', role });
      heartbeat();
      postState();
      cancelBeat = clock.every(TABS.heartbeatMs, () => {
        heartbeat();
        if (peer === 'alive' && clock.now() - lastHeard >= TABS.closedAfterMs) lose();
      });
    },
    status: () => status,
    peer: () => peer,
    peerId: () => peerId,
    peerHasPip: () => peerHasPip,
    heartbeat,
    postTransfer: (y, vy, facing) => {
      send({ type: 'pip-transfer', to: role === 'A' ? 'B' : 'A', y, vy, facing });
    },
    postAck: () => {
      send({ type: 'pip-ack' });
    },
    postState: (gateOpen, bridgeOut) => {
      send({ type: 'state', gateOpen, bridgeOut });
    },
    postComplete: () => {
      send({ type: 'level-complete' });
    },
    linkClicked() {
      const before = helloCount;
      const cancel = clock.after(LEVEL6.helloTimeoutMs, () => {
        cancelClicks.delete(cancel);
        if (helloCount !== before || disposed) return;
        helloFails++;
        if (helloFails >= LEVEL6.helloFails) offered = true;
      });
      cancelClicks.add(cancel);
    },
    singleOffered: () => offered,
    on(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    dispose() {
      disposed = true;
      cancelBeat?.();
      clearGrace();
      for (const c of cancelClicks) c();
      cancelClicks.clear();
      for (const c of cleanups.splice(0)) c();
      handlers.clear();
    },
  };
  return api;
}
