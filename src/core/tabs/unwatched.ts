/** Accumulator of the "unwatched" time (GDD 8.6, also used by level 9, room 3). Pure: time comes from `ClockService`. */
import { LEVEL6 } from '../../config';
import type { ClockService } from '../../services/types';

export interface UnwatchedDeps {
  clock: ClockService;
  /** Test mode (`manual=1`): real time does not count, only the ticks advanced while unwatched. */
  manual: boolean;
}

export interface Unwatched {
  /** Tick count (fractional) to add when the watched state changes; 0 when nothing changes. */
  setWatched(watched: boolean): number;
  /** Tick count (fractional) to add at a game tick. */
  tick(): number;
  isWatched(): boolean;
}

export function createUnwatched(deps: UnwatchedDeps, initiallyWatched = true): Unwatched {
  const { clock, manual } = deps;
  let watched = initiallyWatched;
  let mark = clock.now();

  /** Real time since `mark`, in ticks and capped; moves `mark` to now. */
  const elapsed = (): number => {
    const now = clock.now();
    const ticks = Math.min(LEVEL6.maxAddTicks, Math.max(0, ((now - mark) * 60) / 1000));
    mark = now;
    return ticks;
  };

  return {
    isWatched: () => watched,
    setWatched(w) {
      if (w === watched) return 0;
      watched = w;
      if (!w) {
        mark = clock.now();
        return 0;
      }
      return manual ? 0 : elapsed();
    },
    tick() {
      if (watched) return 0;
      return manual ? 1 : elapsed();
    },
  };
}
