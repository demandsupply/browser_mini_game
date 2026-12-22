/** Echoes of level 7 (GDD 8.7): a Pip with the same physics that replays a recording tick by tick. */
import { createReplayer, makeInput, type Recording } from '../../core/input';
import type { CollisionWorld } from '../../core/physics/collide';
import type { GhostRecording } from '../../core/save/schema';
import { createPip, stepPip, type PipState } from './pip';

export interface Echo {
  /** Advances one tick on the world and returns the new state. */
  tick(world: CollisionWorld): PipState;
  state(): PipState;
  /** True once the recording is over (the echo stands still, falling and braking normally). */
  readonly done: boolean;
}

/** Echo standing in cell (col, row) that will replay `rec` from tick 0. */
export function createEcho(rec: Recording, col: number, row: number): Echo {
  const replayer = createReplayer(rec);
  let s = createPip(col, row);
  let prev = 0;
  return {
    tick(world) {
      const mask = replayer.next();
      s = stepPip(s, makeInput(mask, prev), world).state;
      prev = mask;
      return s;
    },
    state: () => s,
    get done() {
      return replayer.done;
    },
  };
}

/** Adds a recording keeping only the last `max` (the oldest leaves first). */
export function pushRecording<T>(list: readonly T[], item: T, max: number): T[] {
  return [...list, item].slice(-max);
}

export function toGhost(rec: Recording, cycle: number): GhostRecording {
  return { cycle, ticks: rec.ticks, rle: rec.rle.map(([m, c]) => [m, c]) };
}

export function fromGhost(g: GhostRecording): Recording {
  return { ticks: g.ticks, rle: g.rle.map(([m, c]) => [m, c]) };
}
