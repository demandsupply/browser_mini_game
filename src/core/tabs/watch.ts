/** Watched / unwatched tab logic (GDD 8.6). Looks are ordered by arrival, not by timestamp. */
import type { ClockService, LifecycleService, TabBus, VisibilityService } from '../../services/types';
import type { BusBody } from './protocol';

export interface WatchDeps {
  bus: TabBus;
  visibility: VisibilityService;
  lifecycle: LifecycleService;
  clock: ClockService;
}

export interface Watch {
  isWatched(): boolean;
  onChange(h: (watched: boolean) => void): () => void;
  dispose(): void;
}

export function createWatch(deps: WatchDeps): Watch {
  const { bus, visibility, lifecycle, clock } = deps;
  const handlers = new Set<(w: boolean) => void>();
  let seq = 0;
  let ownLook = 0;
  let foreignLook = 0;
  let hidden = visibility.isHidden();
  let disposed = false;

  const compute = (): boolean => !hidden && ownLook > foreignLook;
  let last = false;

  const send = (body: BusBody): void => {
    if (!disposed) bus.post({ ...body, from: bus.tabId });
  };
  const emit = (): void => {
    const now = compute();
    if (now === last) return;
    last = now;
    for (const h of [...handlers]) h(now);
  };
  const look = (): void => {
    const changes = ownLook === 0 || foreignLook > ownLook;
    ownLook = ++seq;
    if (changes) send({ type: 'looking', t: clock.now() });
    emit();
  };

  const cleanups: (() => void)[] = [
    bus.subscribe((msg) => {
      if (disposed || msg.type !== 'looking') return;
      foreignLook = ++seq;
      emit();
    }),
    lifecycle.onUserLook(() => {
      if (!hidden) look();
    }),
    visibility.onChange((h) => {
      hidden = h;
      send({ type: h ? 'hidden' : 'visible' });
      if (!h) look();
      else emit();
    }),
  ];

  if (!hidden) look();
  last = compute();

  return {
    isWatched: () => compute(),
    onChange(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    dispose() {
      disposed = true;
      for (const c of cleanups.splice(0)) c();
      handlers.clear();
    },
  };
}
