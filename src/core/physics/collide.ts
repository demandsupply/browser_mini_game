import { TILE } from '../../config';
import { DEFAULT_SOLID_CHARS, ONE_WAY_CHARS, type TileMap } from '../map/parseMap';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Axis-aligned body; (x, y) is the top-left corner. */
export interface Body extends Rect {
  readonly x: number;
  readonly y: number;
}

export interface CollisionWorld {
  /** Pixel size; the sides are invisible walls, below `height` is the void. */
  readonly width: number;
  readonly height: number;
  /** Solid rectangles intersecting the region (tiles and extra rectangles). */
  solids(region: Rect): Rect[];
  /** Rectangles solid only from above (their top edge). */
  oneWays(region: Rect): Rect[];
}

export interface WorldOptions {
  /** Solidity of a tile character; default `#=?xLG_`. */
  isSolid?: (ch: string, col: number, row: number) => boolean;
  isOneWay?: (ch: string, col: number, row: number) => boolean;
  /** Extra solid rectangles (e.g. pedane of level 7, 4 px thick). */
  solidRects?: () => readonly Rect[];
  /** Extra one-way rectangles (e.g. DOM page platforms, level 9 ladder). */
  oneWayRects?: () => readonly Rect[];
}

const EPS = 1e-6;

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function tileRects(map: TileMap, region: Rect, test: (ch: string, c: number, r: number) => boolean): Rect[] {
  const out: Rect[] = [];
  const c0 = Math.max(0, Math.floor(region.x / TILE));
  const c1 = Math.min(map.cols - 1, Math.floor((region.x + region.w - EPS) / TILE));
  const r0 = Math.max(0, Math.floor(region.y / TILE));
  const r1 = Math.min(map.rows - 1, Math.floor((region.y + region.h - EPS) / TILE));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (test(map.at(c, r), c, r)) out.push({ x: c * TILE, y: r * TILE, w: TILE, h: TILE });
    }
  }
  return out;
}

export function createWorld(map: TileMap, opts: WorldOptions = {}): CollisionWorld {
  const isSolid = opts.isSolid ?? ((ch: string) => DEFAULT_SOLID_CHARS.includes(ch));
  const isOneWay = opts.isOneWay ?? ((ch: string) => ONE_WAY_CHARS.includes(ch));
  return {
    width: map.cols * TILE,
    height: map.rows * TILE,
    solids(region) {
      const extra = (opts.solidRects?.() ?? []).filter((r) => overlaps(r, region));
      return [...tileRects(map, region, isSolid), ...extra];
    },
    oneWays(region) {
      const extra = (opts.oneWayRects?.() ?? []).filter((r) => overlaps(r, region));
      return [...tileRects(map, region, isOneWay), ...extra];
    },
  };
}

export interface MoveResult {
  readonly x: number;
  readonly y: number;
  /** Side hit: -1 left (wall or edge), 1 right, 0 none. */
  readonly hitX: -1 | 0 | 1;
  /** True when the body stopped on a floor (solid or one-way). */
  readonly landed: boolean;
  /** The solid rect hit with the head, if any (e.g. `?` block). */
  readonly ceiling: Rect | null;
  /** The rect the body landed on, if any. */
  readonly floor: Rect | null;
}

/** Moves horizontally by dx against solids and the invisible side walls. */
export function moveX(body: Body, dx: number, world: CollisionWorld): MoveResult {
  let nx = body.x + dx;
  let hit: -1 | 0 | 1 = 0;
  if (dx > 0) {
    let limit = world.width - body.w;
    const region = { x: body.x + body.w - EPS, y: body.y, w: dx + EPS * 2, h: body.h };
    for (const r of world.solids(region)) {
      if (r.y < body.y + body.h && r.y + r.h > body.y && r.x >= body.x + body.w - EPS) {
        limit = Math.min(limit, r.x - body.w);
      }
    }
    if (nx >= limit) {
      nx = Math.max(limit, body.x);
      hit = 1;
    }
  } else if (dx < 0) {
    let limit = 0;
    const region = { x: body.x + dx - EPS, y: body.y, w: -dx + EPS * 2, h: body.h };
    for (const r of world.solids(region)) {
      if (r.y < body.y + body.h && r.y + r.h > body.y && r.x + r.w <= body.x + EPS) {
        limit = Math.max(limit, r.x + r.w);
      }
    }
    if (nx <= limit) {
      nx = Math.min(limit, body.x);
      hit = -1;
    }
  }
  return { x: nx, y: body.y, hitX: hit, landed: false, ceiling: null, floor: null };
}

/** Moves vertically by dy; lands on solids and one-way tops, bumps its head on solids. */
export function moveY(body: Body, dy: number, world: CollisionWorld): MoveResult {
  let ny = body.y + dy;
  let landed = false;
  let ceiling: Rect | null = null;
  let floor: Rect | null = null;
  if (dy > 0) {
    const bottom = body.y + body.h;
    const region = { x: body.x, y: bottom - EPS, w: body.w, h: dy + EPS * 2 };
    let limit = Infinity;
    const consider = (r: Rect): void => {
      if (r.x < body.x + body.w && r.x + r.w > body.x && r.y >= bottom - EPS && r.y < limit) {
        limit = r.y;
        floor = r;
      }
    };
    world.solids(region).forEach(consider);
    world.oneWays(region).forEach(consider);
    if (bottom + dy >= limit) {
      ny = limit - body.h;
      landed = true;
    } else floor = null;
  } else if (dy < 0) {
    const region = { x: body.x, y: body.y + dy - EPS, w: body.w, h: -dy + EPS * 2 };
    let limit = -Infinity;
    for (const r of world.solids(region)) {
      if (r.x < body.x + body.w && r.x + r.w > body.x && r.y + r.h <= body.y + EPS) {
        const bottom = r.y + r.h;
        if (bottom > limit) {
          limit = bottom;
          ceiling = r;
        }
      }
    }
    if (ceiling && ny <= limit) ny = limit;
    else ceiling = null;
  }
  return { x: body.x, y: ny, hitX: 0, landed, ceiling, floor };
}
