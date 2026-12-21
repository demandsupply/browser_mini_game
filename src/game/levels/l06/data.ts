/** Level 6 data (GDD 8.6): the two 32 x 18 maps, copied from the GDD, and the hint steps. */
import type { HintStep } from '../../../core/hints/scheduler';

export const L06_MAP_A: readonly string[] = [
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
  '#..............................#',
  '#...........N...........G......>',
  '#.........----..........G......>',
  '#.......................G......>',
  '#.P....Z........Z...S...G......>',
  '################################',
  '################################',
  '################################',
];

export const L06_MAP_B: readonly string[] = [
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
  '#..............................#',
  '<..............................#',
  '<..............................#',
  '<..............................#',
  '<...S...................Z...D..#',
  '##########bbbbbbbbbbbb##########',
  '##########............##########',
  '##########............##########',
];

/** Column of the passage `>` (tab A) and of the gate `G`; first column of the bridge `b`. */
export const PASS_COL = 31;
export const GATE_COL = 24;
export const BRIDGE_COL0 = 10;
/** Rows of the passage zone and of the floor of the statues. */
export const PASS_ROW0 = 11;
export const PASS_ROW1 = 14;
export const FLOOR_ROW = 14;
export const SIGN_A = { col: 20, row: 14 } as const;
export const SIGN_B = { col: 4, row: 14 } as const;
export const NOTE_CELL = { col: 12, row: 11 } as const;
export const DOOR_CELL = { col: 28, row: 14 } as const;
export const STATUES_A: readonly number[] = [7, 16];
export const STATUES_B: readonly number[] = [24];

export type L06HintId = 'open' | 'gate' | 'bridge';

export const L06_HINTS: Readonly<Record<L06HintId, HintStep>> = {
  open: {
    id: 'open',
    keys: ['l06.hint.open.s1', 'l06.hint.open.s2', 'l06.hint.open.s3'],
    seconds: [60, 150, 270],
  },
  gate: {
    id: 'gate',
    keys: ['l06.hint.gate.s1', 'l06.hint.gate.s2', 'l06.hint.gate.s3'],
    seconds: [60, 150, 270],
  },
  bridge: {
    id: 'bridge',
    keys: ['l06.hint.bridge.s1', 'l06.hint.bridge.s2', 'l06.hint.bridge.s3'],
    seconds: [60, 150, 270],
  },
};
