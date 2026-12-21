/** Scrolling of the tab title and the gate code (GDD 8.3). Pure: no DOM, no real time. */
import { LEVEL3 } from '../../../config';
import type { Rng } from '../../../core/rng';

/** `4719` -> `4 - 7 - 1 - 9`. */
export function formatCode(code: string): string {
  return Array.from(code).join(' - ');
}

/** Four digits from 1 to 9 drawn from the RNG of the save (GDD 8.3 step 5). */
export function generateCode(rng: Rng): string {
  let out = '';
  for (let i = 0; i < LEVEL3.codeLength; i++) out += String(1 + rng.int(9));
  return out;
}

/** Window of `width` code points starting at `step` (cyclic over the whole string). */
export function titleWindow(full: string, step: number, width: number = LEVEL3.titleWidth): string {
  const chars = Array.from(full);
  const n = chars.length;
  if (n === 0) return '';
  const start = ((step % n) + n) % n;
  let out = '';
  for (let i = 0; i < width; i++) out += chars[(start + i) % n] ?? '';
  return out;
}

export interface TitleScroller {
  /** One simulation tick; true when the window advances by one step. */
  tick(): boolean;
  /** Advances one step without waiting (hidden tab). */
  advance(): void;
  step(): number;
  reset(): void;
}

export function createTitleScroller(
  opts: { stepTicks: number } = { stepTicks: LEVEL3.titleStepTicks },
): TitleScroller {
  let ticks = 0;
  let step = 0;
  return {
    tick() {
      ticks++;
      if (ticks < opts.stepTicks) return false;
      ticks = 0;
      step++;
      return true;
    },
    advance() {
      step++;
    },
    step: () => step,
    reset() {
      ticks = 0;
      step = 0;
    },
  };
}
