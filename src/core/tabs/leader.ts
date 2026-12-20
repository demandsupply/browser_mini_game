/** Active-tab election and duplicate detection (GDD 7.4). Pure logic: time and bus are injected. */
import { TABS } from '../../config';
import type { ClockService, LifecycleService, TabBus } from '../../services/types';
import type { BusBody, BusMessage, TabRole } from './protocol';

export type LeaderState = 'probing' | 'active' | 'duplicate' | 'moved';

export interface LeaderDeps {
  bus: TabBus;
  clock: ClockService;
  lifecycle: LifecycleService;
}

export interface Leader {
  state(): LeaderState;
  isPaused(): boolean;
  claimHere(): void;
  setExclusive(on: boolean): void;
  onChange(h: (s: LeaderState) => void): () => void;
  start(): void;
  dispose(): void;
}

interface Priority {
  epoch: number;
  since: number;
  id: string;
}

/** True when `a` outranks `b`: higher epoch, then older `since`, then smaller tab id. */
function outranks(a: Priority, b: Priority): boolean {
  if (a.epoch !== b.epoch) return a.epoch > b.epoch;
  if (a.since !== b.since) return a.since < b.since;
  return a.id < b.id;
}

export function createLeader(deps: LeaderDeps, opts: { role?: TabRole } = {}): Leader {
  const { bus, clock, lifecycle } = deps;
  const role = opts.role ?? 'main';
  const handlers = new Set<(s: LeaderState) => void>();
  let state: LeaderState = 'probing';
  let epoch = 0;
  let maxEpoch = 0;
  let since = 0;
  let exclusive = true;
  let started = false;
  let disposed = false;
  let cancelProbe: (() => void) | null = null;
  let cancelBeat: (() => void) | null = null;
  const cleanups: (() => void)[] = [];

  const me = (): Priority => ({ epoch, since, id: bus.tabId });

  const send = (body: BusBody): void => {
    if (!disposed) bus.post({ ...body, from: bus.tabId });
  };

  const heartbeat = (): void => {
    send({ type: 'heartbeat', role, active: state === 'active', epoch, since, hasPip: false });
  };

  const stopBeat = (): void => {
    cancelBeat?.();
    cancelBeat = null;
  };
  const stopProbe = (): void => {
    cancelProbe?.();
    cancelProbe = null;
  };

  const setState = (next: LeaderState): void => {
    if (next === state) return;
    state = next;
    for (const h of [...handlers]) h(next);
  };

  const becomeActive = (): void => {
    stopProbe();
    setState('active');
    heartbeat();
    stopBeat();
    cancelBeat = clock.every(TABS.heartbeatMs, heartbeat);
  };

  const demote = (next: 'duplicate' | 'moved'): void => {
    stopProbe();
    stopBeat();
    setState(next);
  };

  const onMessage = (msg: BusMessage): void => {
    if (disposed || !started) return;
    const prevMax = maxEpoch;
    if (msg.type === 'heartbeat' || msg.type === 'claim') maxEpoch = Math.max(maxEpoch, msg.epoch);

    if (msg.type === 'hello') {
      if (state === 'active') heartbeat();
      return;
    }
    if (!exclusive) return;
    if (msg.type === 'heartbeat' && msg.active) {
      if (
        (state === 'probing' || state === 'active') &&
        outranks({ epoch: msg.epoch, since: msg.since, id: msg.from }, me())
      ) {
        demote('duplicate');
      }
      return;
    }
    if (msg.type === 'claim') {
      if (state === 'probing' || ((state === 'active' || state === 'duplicate') && msg.epoch > prevMax)) {
        demote('moved');
      }
    }
  };

  return {
    state: () => state,
    isPaused: () => state === 'duplicate' || state === 'moved',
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
      if (state === 'probing') {
        cancelProbe = clock.after(TABS.duplicateWindowMs, () => {
          cancelProbe = null;
          if (state === 'probing') becomeActive();
        });
      }
    },
    claimHere() {
      if (disposed || (state !== 'duplicate' && state !== 'moved')) return;
      epoch = maxEpoch + 1;
      maxEpoch = epoch;
      since = clock.now();
      send({ type: 'claim', epoch });
      becomeActive();
    },
    setExclusive(on) {
      exclusive = on;
      if (!on && started && !disposed && state !== 'active') becomeActive();
    },
    onChange(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    dispose() {
      disposed = true;
      stopProbe();
      stopBeat();
      for (const c of cleanups.splice(0)) c();
      handlers.clear();
    },
  };
}
