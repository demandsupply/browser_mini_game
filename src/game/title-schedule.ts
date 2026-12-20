import { TITLE_GLITCH } from '../config';
import type { Rng } from '../core/rng';

export interface TitleFrame {
  /** Pip plays `look` (GDD 6.3: every 9-14 s for 8 ticks). */
  readonly looking: boolean;
  /** The logo shows `ui.title.glitch` (every 45-60 s for exactly 2 ticks). */
  readonly logoGlitch: boolean;
}

export interface TitleSchedule {
  /** Advances one tick. */
  tick(): TitleFrame;
}

/** Inclusive uniform integer in [min, max] drawn from the seeded stream. */
function between(rng: Rng, min: number, max: number): number {
  return min + rng.int(max - min + 1);
}

interface Timer {
  tick(): boolean;
}

/** `idle` quiet ticks drawn in [min, max], then `duration` active ticks, repeated. */
function createTimer(rng: Rng, min: number, max: number, duration: number): Timer {
  let idle = between(rng, min, max);
  let active = 0;
  return {
    tick() {
      if (active > 0) {
        active--;
        return true;
      }
      if (idle > 0) {
        idle--;
        return false;
      }
      idle = between(rng, min, max);
      active = duration - 1;
      return true;
    },
  };
}

/** Schedule of the near-imperceptible title glitches; deterministic for a given seeded RNG. */
export function createTitleSchedule(rng: Rng): TitleSchedule {
  const look = createTimer(
    rng.fork('title.look'),
    TITLE_GLITCH.lookMinTicks,
    TITLE_GLITCH.lookMaxTicks,
    TITLE_GLITCH.lookDurationTicks,
  );
  const logo = createTimer(
    rng.fork('title.logo'),
    TITLE_GLITCH.logoMinTicks,
    TITLE_GLITCH.logoMaxTicks,
    TITLE_GLITCH.logoDurationTicks,
  );
  return {
    tick: () => ({ looking: look.tick(), logoGlitch: logo.tick() }),
  };
}
