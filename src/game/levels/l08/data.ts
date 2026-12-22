/** Level 8 data (GDD 8.8): the lines of code of Marco's source, copied from the GDD table. */
import type { HintStep } from '../../../core/hints/scheduler';
import type { TextKey } from '../../../i18n/keys';
import { LEVEL8 } from '../../../config';
import type { Rect } from '../../../core/physics/collide';

export type EditId = 'gravity' | 'name' | 'loop';

export interface CodeLine {
  readonly n: number;
  readonly row: number;
  readonly col: number;
  readonly text: string;
  /** The editable literal of the line, if any. */
  readonly edit?: { readonly id: EditId; readonly values: readonly [string, string] };
}

export const CODE_LINES: readonly CodeLine[] = [
  { n: 1, row: 60, col: 4, text: 'function finalLevel() {' },
  {
    n: 2,
    row: 57,
    col: 8,
    text: 'var GRAVITY = 1400;',
    edit: { id: 'gravity', values: ['1400', '700'] },
  },
  { n: 3, row: 54, col: 8, text: 'var JUMP = 420;' },
  { n: 4, row: 51, col: 8, text: 'spawnPlayer(2, 62);' },
  {
    n: 5,
    row: 44,
    col: 12,
    text: 'if (player.name == "Marco") {',
    edit: { id: 'name', values: ['"Marco"', '"{name}"'] },
  },
  { n: 6, row: 41, col: 34, text: 'openDoor();' },
  { n: 7, row: 33, col: 40, text: 'drawCredits();' },
  {
    n: 8,
    row: 30,
    col: 28,
    text: 'var loop = true;',
    edit: { id: 'loop', values: ['true', 'false'] },
  },
  { n: 9, row: 27, col: 20, text: 'while (loop) {' },
  { n: 10, row: 24, col: 24, text: 'restartLevel(1);' },
  { n: 11, row: 16, col: 22, text: 'exitGame();' },
];

const { cellW, cellH, cols } = LEVEL8;

/** Rectangle of a code line (one-way platform: passable from below). Width is the default text length. */
export function lineRect(l: CodeLine): Rect {
  return { x: l.col * cellW, y: l.row * cellH, w: l.text.length * cellW, h: cellH };
}

/** Floor bar (row 63). */
export const FLOOR_RECT: Rect = { x: 0, y: LEVEL8.floorRow * cellH, w: cols * cellW, h: cellH };

interface Barrier {
  readonly row: number;
  readonly gap0: number;
  readonly gap1: number;
}

/** The two solid parts of a barrier (left and right of the gap). */
export function barrierRects(b: Barrier): Rect[] {
  const y = b.row * cellH;
  return [
    { x: 0, y, w: b.gap0 * cellW, h: cellH },
    { x: (b.gap1 + 1) * cellW, y, w: (cols - b.gap1 - 1) * cellW, h: cellH },
  ];
}

/** The block that fills the gap (door or cage). */
export function gapRect(b: Barrier): Rect {
  return { x: b.gap0 * cellW, y: b.row * cellH, w: (b.gap1 - b.gap0 + 1) * cellW, h: cellH };
}

export const DOOR_BARRIER: Barrier = LEVEL8.doorBarrier;
export const CAGE_BARRIER: Barrier = LEVEL8.cageBarrier;
/** Exit door `D`: two rows tall, one tile wide. */
export const EXIT_RECT: Rect = { x: LEVEL8.exit.x, y: LEVEL8.exit.row * cellH, w: 16, h: 2 * cellH };

/** Lines of the empty tile map used as the identity of the level in the scene. */
export const L08_MAP: readonly string[] = Array.from({ length: LEVEL8.rows }, () =>
  '.'.repeat((cols * cellW) / 16),
);

/** Comments of Marco (GDD 8.8): translated, not solid, starting at the comment column. */
export const COMMENTS: readonly { readonly row: number; readonly key: TextKey }[] = [
  { row: 61, key: 'l08.c01' },
  { row: 58, key: 'l08.c02' },
  { row: 55, key: 'l08.c03' },
  { row: 52, key: 'l08.c04' },
  { row: 48, key: 'l08.c05' },
  { row: 46, key: 'l08.c06' },
  { row: 42, key: 'l08.c07' },
  { row: 38, key: 'l08.c08' },
  { row: 34, key: 'l08.c09' },
  { row: 31, key: 'l08.c10' },
  { row: 28, key: 'l08.c11' },
  { row: 25, key: 'l08.c12' },
  { row: 22, key: 'l08.c13' },
  { row: 13, key: 'l08.c14' },
  { row: 8, key: 'l08.c15a' },
  { row: 9, key: 'l08.c15b' },
  { row: 10, key: 'l08.c15c' },
];

export const INTRO_KEYS: readonly TextKey[] = ['l08.intro.01', 'l08.intro.02', 'l08.intro.03'];
export const NAME_KEYS: readonly TextKey[] = ['l08.name.01', 'l08.name.02'];
export const LOOP_KEYS: readonly TextKey[] = ['l08.loop.01', 'l08.loop.02'];
export const LAST_KEYS: readonly TextKey[] = ['l08.last.01', 'l08.last.02'];

export type L08HintId = 'gravity' | 'name' | 'loop';

export const L08_HINTS: Readonly<Record<L08HintId, HintStep>> = {
  gravity: {
    id: 'gravity',
    keys: ['l08.hint.gravity.s1', 'l08.hint.gravity.s2', 'l08.hint.gravity.s3'],
    seconds: [60, 150, 270],
  },
  name: {
    id: 'name',
    keys: ['l08.hint.name.s1', 'l08.hint.name.s2', 'l08.hint.name.s3'],
    seconds: [60, 150, 270],
  },
  loop: {
    id: 'loop',
    keys: ['l08.hint.loop.s1', 'l08.hint.loop.s2', 'l08.hint.loop.s3'],
    seconds: [60, 150, 270],
  },
};

/** Validated level state saved with the checkpoints (`{ gravity, nameSet, loop }`). */
export function validateL8State(
  raw: unknown,
  checkpoint: string | null,
): { gravity: 0 | 1; name: 0 | 1; loop: 0 | 1 } {
  if (checkpoint !== 'door' && checkpoint !== 'cage') return { gravity: 0, name: 0, loop: 0 };
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  // The checkpoints restart with the values that made them (GDD 8.8): door = gravity + name, cage = all.
  return {
    gravity: 1,
    name: 1,
    loop: checkpoint === 'cage' || r.loop === false ? 1 : 0,
  };
}
