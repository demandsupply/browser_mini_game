/** Level 9 data (GDD 8.9): the map of room 1 copied from the GDD, the cells of its objects and the placeholder rooms. */
import type { HintStep } from '../../../core/hints/scheduler';

export const L09_MAP: readonly string[] = [
  '###U############################',
  '#..U...........................#',
  '#..U...........................#',
  '#..U...........................#',
  '#..U...........................#',
  '#..U...........................#',
  '#..U...........................#',
  '#..U...........................#',
  '#..U...........................#',
  '#..U.......----............R...#',
  '#..U....................=======#',
  '#..U..................G........#',
  '#..U....----..----....G........#',
  '#..U..................G=.......#',
  '#..U..P.............K.G=.....D.#',
  '################################',
  '################################',
  '################################',
];

/** Rooms 2-6 are placeholders in F22 (TODO(F23), TODO(F24), TODO(F24B) replace them): an empty room without exit. */
export const PLACEHOLDER_MAP: readonly string[] = [
  '################################',
  ...Array.from({ length: 13 }, () => '#..............................#'),
  '#..P...........................#',
  '################################',
  '################################',
  '################################',
];

export const KEYPAD = { col: 20, row: 14 } as const;
export const DOOR = { col: 29, row: 14 } as const;
/** Column of the tube and the row where Pip enters it. */
export const TUBE_COL = 3;
export const TUBE_ROW = 14;
/** The gate: column 22, rows 11-14. */
export const GATE = { col: 22, row0: 11, row1: 14 } as const;
/** Bolt King on the throne: feet on the top of the throne (row 10). */
export const KING_CELL = { col: 27, row: 9 } as const;
/** Top-left corner of the king sprite (24 x 32) so that the feet stand on the throne. */
export const KING_POS = { x: 428, y: 128, feetY: 160 } as const;

export type L09HintId = 'dodge' | 'title';

export const L09_HINTS: Readonly<Record<L09HintId, HintStep>> = {
  dodge: { id: 'dodge', keys: ['l09.hint.dodge.s1', 'l09.hint.dodge.s2', 'l09.hint.dodge.s3'] },
  title: { id: 'title', keys: ['l09.hint.title.s1', 'l09.hint.title.s2', 'l09.hint.title.s3'] },
};
