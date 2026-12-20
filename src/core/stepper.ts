import { MAX_TICKS_PER_FRAME, TICK_MS } from '../config';

export interface FixedStepper {
  /** Feeds real elapsed time (ms). Returns the ticks run. Ignored in manual mode. */
  advance(dtMs: number): number;
  /** Runs exactly n ticks regardless of real time. */
  step(n: number): void;
  /** Total ticks run so far. */
  readonly ticks: number;
  manual: boolean;
}

const EPS = 1e-6;

/** Fixed 60 Hz stepper: accumulator, at most 5 ticks per frame, manual mode for tests. */
export function createStepper(tick: () => void, opts: { manual?: boolean } = {}): FixedStepper {
  let acc = 0;
  let total = 0;
  const run = (): void => {
    tick();
    total++;
  };
  return {
    manual: opts.manual ?? false,
    get ticks() {
      return total;
    },
    advance(dtMs) {
      if (this.manual || !(dtMs > 0)) return 0;
      acc += dtMs;
      let n = 0;
      while (acc + EPS >= TICK_MS && n < MAX_TICKS_PER_FRAME) {
        acc -= TICK_MS;
        n++;
        run();
      }
      // Spiral-of-death guard: drop the backlog we could not run.
      if (acc + EPS >= TICK_MS) acc = 0;
      else if (acc < 0) acc = 0;
      return n;
    },
    step(n) {
      for (let i = 0; i < n; i++) run();
    },
  };
}
