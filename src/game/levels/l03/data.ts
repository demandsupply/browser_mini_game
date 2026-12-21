/** Level 3 data (GDD 8.3): the 32 x 18 map, copied from the GDD, and the cells of its objects. */
import type { HintStep } from '../../../core/hints/scheduler';

export const L03_MAP: readonly string[] = [
  '##############U#################',
  '#.............U................#',
  '#.............U................#',
  '#.............U................#',
  '#.............U................#',
  '#.............U................#',
  '#.............U........======..#',
  '#.............U................#',
  '#.............U................#',
  '#.............U................#',
  '#.............U................#',
  '#.............U.............G..#',
  '#......===....U...===.......G..#',
  '#.......A=....U....A=.......G..#',
  '#.P..N..A=....U....A=....K..G.D#',
  '################################',
  '################################',
  '################################',
];

/** Re Bullone appears on the balcony in this cell. */
export const KING = { col: 25, row: 5 } as const;
export const KEYPAD = { col: 25, row: 14 } as const;
export const DOOR = { col: 30, row: 14 } as const;
export const NOTE = { col: 5, row: 14 } as const;
/** Column of the tube and the row where Pip enters it. */
export const TUBE_COL = 14;
export const TUBE_ROW = 14;
/** Columns of the shadowy nooks (rows 13-14). */
export const NOOK_COLS: readonly number[] = [8, 19];
export const NOOK_ROWS: readonly number[] = [13, 14];
/** The gate: column 28, rows 11-14. */
export const GATE = { col: 28, row0: 11, row1: 14 } as const;

export type L03HintId = 'sneak' | 'title' | 'exit';

export const L03_HINTS: Readonly<Record<L03HintId, HintStep>> = {
  sneak: { id: 'sneak', keys: ['l03.hint.sneak.s1', 'l03.hint.sneak.s2', 'l03.hint.sneak.s3'] },
  title: { id: 'title', keys: ['l03.hint.title.s1', 'l03.hint.title.s2', 'l03.hint.title.s3'] },
  exit: { id: 'exit', keys: ['l03.hint.exit.s1', 'l03.hint.exit.s2', 'l03.hint.exit.s3'] },
};
