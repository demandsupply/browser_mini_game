/** Game actions and their bit in the input mask (GDD 1.3). */
export const Action = {
  Left: 1,
  Right: 2,
  Jump: 4,
  Interact: 8,
  Pause: 16,
  Hint: 32,
  Restart: 64,
  /** Level 6 single-tab fallback: close the eyes (key C). */
  Eyes: 128,
} as const;
export type ActionName = keyof typeof Action;

export interface InputState {
  readonly mask: number;
  readonly prevMask: number;
  down(a: number): boolean;
  pressed(a: number): boolean;
  released(a: number): boolean;
}

export function makeInput(mask: number, prevMask = 0): InputState {
  return {
    mask,
    prevMask,
    down: (a) => (mask & a) !== 0,
    pressed: (a) => (mask & a) !== 0 && (prevMask & a) === 0,
    released: (a) => (mask & a) === 0 && (prevMask & a) !== 0,
  };
}

/** Run-length encoded input: pairs [mask, count]. */
export type Rle = [mask: number, count: number][];

export interface Recording {
  ticks: number;
  rle: Rle;
}

export interface Recorder {
  push(mask: number): void;
  readonly ticks: number;
  /** Snapshot of the recording so far. */
  result(): Recording;
}

export function createRecorder(): Recorder {
  const rle: Rle = [];
  let ticks = 0;
  return {
    push(mask) {
      const last = rle[rle.length - 1];
      if (last?.[0] === mask) last[1]++;
      else rle.push([mask, 1]);
      ticks++;
    },
    get ticks() {
      return ticks;
    },
    result: () => ({ ticks, rle: rle.map(([m, c]) => [m, c]) }),
  };
}

export interface Replayer {
  /** Mask for the next tick; 0 once the recording is over. */
  next(): number;
  readonly done: boolean;
  readonly position: number;
}

export function createReplayer(rec: Recording): Replayer {
  let idx = 0;
  let used = 0;
  let pos = 0;
  return {
    next() {
      let entry = rec.rle[idx];
      while (entry && used >= entry[1]) {
        idx++;
        used = 0;
        entry = rec.rle[idx];
      }
      if (!entry) return 0;
      used++;
      pos++;
      return entry[0];
    },
    get done() {
      return pos >= rec.ticks;
    },
    get position() {
      return pos;
    },
  };
}

export function expandRle(rle: Rle): number[] {
  const out: number[] = [];
  for (const [m, c] of rle) for (let i = 0; i < c; i++) out.push(m);
  return out;
}
