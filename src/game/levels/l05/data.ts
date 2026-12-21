/** Level 5 data (GDD 8.5): the 32 x 18 map, copied from the GDD, the bridge columns and the hint steps. */
import type { HintStep } from '../../../core/hints/scheduler';

export const L05_MAP: readonly string[] = [
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#................N.............#',
  '#...............---............#',
  '#..............................#',
  '#..............................#',
  '#..L....P.S................C.k.#',
  '############xxxxxxxxxxxxxx######',
  '############..............######',
  '############..............######',
];

/** Row of the bridge and its columns (the first falls from column 25, the last is column 12). */
export const BRIDGE = { row: 15, col0: 12, col1: 25 } as const;
export const BRIDGE_LEN = BRIDGE.col1 - BRIDGE.col0 + 1;
/** Column of the checkpoint `C` and of the note `N`. */
export const CP_COL = 27;

export type L05HintId = 'key' | 'stuck' | 'door';

export const L05_HINTS: Readonly<Record<L05HintId, HintStep>> = {
  key: {
    id: 'key',
    keys: ['l05.hint.key.s1', 'l05.hint.key.s2', 'l05.hint.key.s3'],
    seconds: [60, 150, 270],
  },
  stuck: {
    id: 'stuck',
    keys: ['l05.hint.stuck.s1', 'l05.hint.stuck.s2', 'l05.hint.stuck.s3'],
    seconds: [30, 75, 140],
  },
  door: {
    id: 'door',
    keys: ['l05.hint.door.s1', 'l05.hint.door.s2', 'l05.hint.door.s3'],
    seconds: [60, 150, 270],
  },
};
