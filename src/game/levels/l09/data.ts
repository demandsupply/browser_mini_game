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

/** Empty room used only as the initial world before a room is entered (all the rooms have their own map now). */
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

export type L09HintId = 'dodge' | 'title' | 'wall' | 'lever' | 'reset' | 'echo' | 'throne';

export const L09_HINTS: Readonly<Record<L09HintId, HintStep>> = {
  dodge: { id: 'dodge', keys: ['l09.hint.dodge.s1', 'l09.hint.dodge.s2', 'l09.hint.dodge.s3'] },
  title: { id: 'title', keys: ['l09.hint.title.s1', 'l09.hint.title.s2', 'l09.hint.title.s3'] },
  wall: { id: 'wall', keys: ['l09.hint.wall.s1', 'l09.hint.wall.s2', 'l09.hint.wall.s3'] },
  lever: {
    id: 'lever',
    keys: ['l09.hint.lever.s1', 'l09.hint.lever.s2', 'l09.hint.lever.s3'],
    seconds: [45, 100, 180],
  },
  reset: {
    id: 'reset',
    keys: ['l09.hint.reset.s1', 'l09.hint.reset.s2', 'l09.hint.reset.s3'],
    seconds: [30, 75, 140],
  },
  echo: {
    id: 'echo',
    keys: ['l09.hint.echo.s1', 'l09.hint.echo.s2', 'l09.hint.echo.s3'],
    seconds: [30, 75, 140],
  },
  throne: {
    id: 'throne',
    keys: ['l09.hint.throne.s1', 'l09.hint.throne.s2', 'l09.hint.throne.s3'],
    seconds: [45, 100, 180],
  },
};

/** Room 3, "the lever" (GDD 8.9): the map copied from the GDD. */
export const ROOM3_MAP: readonly string[] = [
  ...Array.from({ length: 14 }, () => '#..............................#'),
  '#.P.......V..................D.#',
  '##############bbbbbbbb##########',
  '##############........##########',
  '##############........##########',
];

export const LEVER = { col: 10, row: 14 } as const;
export const DOOR3 = { col: 29, row: 14 } as const;
/** First column of the bridge `b` over the chasm (columns 14-21, row 15). */
export const BRIDGE3 = { col0: 14, row: 15 } as const;
/** Bolt King on the lever, then at (28,14): sprite left corner (24 wide, centred on the cell) and feet y. */
export const KING3 = {
  onLever: { x: LEVER.col * 16 + 8 - 12, feetY: 240 },
  away: { x: 28 * 16 + 8 - 12, feetY: 240 },
} as const;

/** Room 4, "the reset" (GDD 8.9): the map copied from the GDD. */
export const ROOM4_MAP: readonly string[] = [
  ...Array.from({ length: 14 }, () => '#..............................#'),
  '#..P............R............D.#',
  '################################',
  '################################',
  '################################',
];
export const DOOR4 = { col: 29, row: 14 } as const;
/** Bolt King in room 4: sprite left corner (24 wide, centred on the cell `R`) and feet y. */
export const KING4 = { x: 16 * 16 + 8 - 12, feetY: 240 } as const;

/** Room 5, "the echoes" (GDD 8.9): the map copied from the GDD. */
export const ROOM5_MAP: readonly string[] = [
  '################################',
  ...Array.from({ length: 4 }, () => '#..............................#'),
  '#.......................N....D.#',
  '#.....................=========#',
  ...Array.from({ length: 7 }, () => '#..............................#'),
  '#..P....E......................#',
  '################################',
  '################################',
  '################################',
];
export const BASE5 = { col: 8, row: 14 } as const;
export const DOOR5 = { col: 29, row: 5 } as const;
export const NOTE5 = { col: 24, row: 5 } as const;

/** Room 6, "the throne" (GDD 8.9): the map copied from the GDD. */
export const ROOM6_MAP: readonly string[] = [
  '################################',
  ...Array.from({ length: 10 }, () => '#..............................#'),
  '#.........................R..D.#',
  '#.................=============#',
  '#................=.............#',
  '#..P.............=.............#',
  '################################',
  '################################',
  '################################',
];
export const DOOR6 = { col: 29, row: 11 } as const;
/** Top of the throne platform (row 12) and its first column. */
export const THRONE = { col0: 18, row: 12 } as const;
/** Bolt King in room 6: sprite left corner (24 wide, centred on the cell) and feet y, on the throne and aside. */
export const KING6 = {
  onThrone: { x: 26 * 16 + 8 - 12, feetY: 192 },
  aside: { x: 22 * 16 + 8 - 12, feetY: 192 },
} as const;
/** The floating line of code of room 6: the text with its value `true` / `false`. */
export const CODE_LINE6 = { head: 'const KING_MUST_WIN = ', tail: ';', values: ['true', 'false'] } as const;
