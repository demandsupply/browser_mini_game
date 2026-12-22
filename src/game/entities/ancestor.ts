/** Ancestors of level 7 (GDD 8.7): decorative Pips on fixed 4 s loops. Kinematic only: no physics, no interaction. */
import { LEVEL7, PHYSICS, TILE } from '../../config';
import { DEFAULT_SOLID_CHARS, ONE_WAY_CHARS, type TileMap } from '../../core/map/parseMap';
import type { Rng } from '../../core/rng';

export type AncestorPath = 'runRight' | 'jump' | 'runLeft' | 'hops' | 'turn';

export const ANCESTOR_PATHS: readonly AncestorPath[] = ['runRight', 'jump', 'runLeft', 'hops', 'turn'];

export interface Ancestor {
  readonly col: number;
  readonly row: number;
  readonly path: AncestorPath;
  /** Offset in ticks inside the 240 tick loop. */
  readonly phase: number;
}

export interface AncestorPose {
  /** Top-left corner of the hitbox-sized box, like Pip. */
  readonly x: number;
  readonly y: number;
  readonly facing: -1 | 1;
  readonly anim: 'run' | 'jump' | 'idle';
}

/** A free cell (`.`) in the allowed columns with a floor (`#`, `=` or `-`) right below. */
export function isStandable(map: TileMap, col: number, row: number): boolean {
  const A = LEVEL7.ancestors;
  if (col < A.colMin || col > A.colMax || row < 1 || row >= map.rows - 1) return false;
  if (map.at(col, row) !== '.') return false;
  const below = map.at(col, row + 1);
  return DEFAULT_SOLID_CHARS.includes(below) || ONE_WAY_CHARS.includes(below);
}

/** Paths that fit a cell: the running ones need the two cells on that side standable too. */
export function validPaths(map: TileMap, col: number, row: number): AncestorPath[] {
  const side = (d: 1 | -1): boolean => isStandable(map, col + d, row) && isStandable(map, col + 2 * d, row);
  return ANCESTOR_PATHS.filter((p) => (p === 'runRight' ? side(1) : p === 'runLeft' ? side(-1) : true));
}

/** Picks `count` distinct standable cells, then a valid path and a phase for each. */
export function placeAncestors(map: TileMap, rng: Rng, count: number): Ancestor[] {
  const cells: { col: number; row: number }[] = [];
  for (let row = 1; row < map.rows - 1; row++)
    for (let col = 0; col < map.cols; col++) if (isStandable(map, col, row)) cells.push({ col, row });
  const n = Math.min(count, cells.length);
  const out: Ancestor[] = [];
  for (let i = 0; i < n; i++) {
    const j = i + rng.int(cells.length - i);
    const a = cells[i];
    const b = cells[j];
    if (!a || !b) continue;
    cells[i] = b;
    cells[j] = a;
    const paths = validPaths(map, b.col, b.row);
    const path = paths[rng.int(paths.length)] ?? 'turn';
    out.push({ col: b.col, row: b.row, path, phase: rng.int(LEVEL7.ancestors.periodTicks) });
  }
  return out;
}

export function ancestorPose(a: Ancestor, t: number): AncestorPose {
  const A = LEVEL7.ancestors;
  const tt = (((t + a.phase) % A.periodTicks) + A.periodTicks) % A.periodTicks;
  const baseX = a.col * TILE + (TILE - PHYSICS.hitboxW) / 2;
  const baseY = (a.row + 1) * TILE - PHYSICS.hitboxH;
  let dx = 0;
  let dy = 0;
  let facing: -1 | 1 = 1;
  let anim: AncestorPose['anim'] = 'idle';

  const hop = (u: number, height: number): number => -4 * height * u * (1 - u);

  if (a.path === 'runRight' || a.path === 'runLeft') {
    const { tiles, move, pause } = A.paths.run;
    const dir = a.path === 'runRight' ? 1 : -1;
    const reach = tiles * TILE;
    facing = dir;
    if (tt < move) {
      dx = dir * reach * (tt / move);
      anim = 'run';
    } else if (tt < move + pause) dx = dir * reach;
    else if (tt < 2 * move + pause) {
      dx = dir * reach * (1 - (tt - move - pause) / move);
      facing = -dir as -1 | 1;
      anim = 'run';
    }
  } else if (a.path === 'jump') {
    const { height, ticks } = A.paths.jump;
    if (tt < ticks) {
      dy = hop(tt / ticks, height);
      anim = 'jump';
    }
  } else if (a.path === 'hops') {
    const { height, ticks, starts } = A.paths.hops;
    for (const s of starts) {
      if (tt >= s && tt < s + ticks) {
        dy = hop((tt - s) / ticks, height);
        anim = 'jump';
      }
    }
  } else facing = Math.floor(tt / A.paths.turn.every) % 2 === 0 ? 1 : -1;

  return { x: baseX + dx, y: baseY + dy, facing, anim };
}
