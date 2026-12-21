/** Progressive hints (GDD 7.3). Pure: counts ticks of active play, no DOM and no real time. */
import { HINTS, TICKS_PER_SECOND } from '../../config';
import type { TextKey } from '../../i18n/keys';

export type HintLevel = 0 | 1 | 2 | 3;

export interface HintStep {
  id: string;
  /** S1, S2, S3 text keys. */
  keys: readonly [TextKey, TextKey, TextKey];
  /** Per-level override of the S1/S2/S3 times, in seconds of active play. */
  seconds?: readonly [number, number, number];
}

export interface HintSchedulerDeps {
  /** "Faster hints" setting, read at every tick so it applies at once. */
  fast(): boolean;
  /** Test build only: multiplies every time (`hintScale`). */
  scale?: number;
}

export interface HintScheduler {
  /** Starts a step. Starting the step already running keeps its counter (dying does not reset it). */
  start(step: HintStep | null): void;
  /**
   * One fixed tick. `active` is false during pauses, dialogues and overlays (time not counted).
   * Returns the key of the hint unlocked now, if any.
   */
  tick(active: boolean): TextKey | null;
  stepId(): string;
  unlocked(): HintLevel;
  /** Latest unlocked hint, or `null` (key H). */
  last(): TextKey | null;
  /** True once S3 is out: the level may offer its optional fallback ("aiuto di S3"). */
  aidActive(): boolean;
  /** Ticks of active play counted in the current step. */
  elapsed(): number;
}

export function createHintScheduler(deps: HintSchedulerDeps): HintScheduler {
  let step: HintStep | null = null;
  let ticks = 0;
  let level: HintLevel = 0;

  const threshold = (i: 0 | 1 | 2): number => {
    const base = step?.seconds ?? [HINTS.s1Seconds, HINTS.s2Seconds, HINTS.s3Seconds];
    const seconds = base[i];
    return Math.round(seconds * TICKS_PER_SECOND * (deps.fast() ? HINTS.fastFactor : 1) * (deps.scale ?? 1));
  };

  return {
    start(next) {
      if (next?.id === step?.id && next !== null) return;
      step = next;
      ticks = 0;
      level = 0;
    },
    tick(active) {
      if (step === null || !active) return null;
      ticks++;
      let unlockedNow: TextKey | null = null;
      while (level < 3 && ticks >= threshold(level as 0 | 1 | 2)) {
        unlockedNow = step.keys[level as 0 | 1 | 2];
        level = (level + 1) as HintLevel;
      }
      return unlockedNow;
    },
    stepId: () => step?.id ?? '',
    unlocked: () => level,
    last: () => (step !== null && level > 0 ? (step.keys[level - 1] ?? null) : null),
    aidActive: () => level === 3,
    elapsed: () => ticks,
  };
}
