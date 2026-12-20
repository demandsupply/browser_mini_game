import type { ClockService } from './types';

export interface FakeClock extends ClockService {
  /** Moves time forward, firing due timers in order of expiry. */
  advance(ms: number): void;
  /** Sets the time without firing timers. */
  set(ms: number): void;
}

interface Timer {
  seq: number;
  due: number;
  every: number | null;
  h: () => void;
}

export function createFakeClock(start = 0): FakeClock {
  let now = start;
  let seq = 0;
  const timers = new Map<number, Timer>();

  const add = (ms: number, every: boolean, h: () => void): (() => void) => {
    const id = ++seq;
    timers.set(id, { seq: id, due: now + ms, every: every ? Math.max(1, ms) : null, h });
    return () => {
      timers.delete(id);
    };
  };

  const nextDue = (limit: number): Timer | null => {
    let best: Timer | null = null;
    for (const t of timers.values()) {
      if (t.due > limit) continue;
      if (!best || t.due < best.due || (t.due === best.due && t.seq < best.seq)) best = t;
    }
    return best;
  };

  return {
    now: () => now,
    after: (ms, h) => add(ms, false, h),
    every: (ms, h) => add(ms, true, h),
    advance(ms) {
      const target = now + ms;
      for (let t = nextDue(target); t; t = nextDue(target)) {
        now = Math.max(now, t.due);
        if (t.every === null) timers.delete(t.seq);
        else t.due += t.every;
        t.h();
      }
      now = target;
    },
    set(ms) {
      now = ms;
    },
  };
}
