/** Level 4 data (GDD 8.4): fractions of the world width `W` and fixed y of the layout, and the hint steps. */
import type { HintStep } from '../../../core/hints/scheduler';
import { parseMap } from '../../../core/map/parseMap';

/** x positions as fractions of `W` (GDD 8.4 table). */
export const L04_X = {
  start: 0.06,
  beamX0: 0.22,
  beamX1: 0.32,
  cp: 0.4,
  note: 0.36,
  chasmX0: 0.48,
  /** Width of the chasm: `max(chasmFraction * W, chasmMinPx)`. */
  chasmFraction: 0.32,
  chasmMinPx: 96,
  door: 0.92,
  king: 0.85,
} as const;

/** y in logical px. */
export const L04_Y = {
  ceiling: 16,
  beamTop: 168,
  /** Bottom of the flat beam; the bent beam rises by `LEVEL4.archLift`. */
  beamBottom: 232,
  beamBottomBent: 200,
  floor: 240,
  worldHeight: 288,
} as const;

/** The scene only needs a key to build itself: the world has no tile map. */
export const L04_MAP = parseMap(['.']);

export type L04HintId = 'beam' | 'rope';

export const L04_HINTS: Readonly<Record<L04HintId, HintStep>> = {
  beam: { id: 'beam', keys: ['l04.hint.beam.s1', 'l04.hint.beam.s2', 'l04.hint.beam.s3'] },
  rope: { id: 'rope', keys: ['l04.hint.rope.s1', 'l04.hint.rope.s2', 'l04.hint.rope.s3'] },
};
