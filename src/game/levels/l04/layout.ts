/** Geometry of level 4 (GDD 8.4): width modes, layout from `W` and the proportional remap of Pip. Pure. */
import { LEVEL4, PHYSICS } from '../../../config';
import type { CollisionWorld, Rect } from '../../../core/physics/collide';
import { L04_X, L04_Y } from './data';

export type WidthMode = 'narrow' | 'normal' | 'wide';

export interface WidthInput {
  /** `innerWidth` (or the virtual width of the handle). */
  readonly w: number;
  /** `screen.availWidth`. */
  readonly availW: number;
}

/** NARROW at 800 or less; WIDE at 1150 or more, or at 950 or more when the window fills a small screen. */
export function widthMode({ w, availW }: WidthInput): WidthMode {
  if (w <= LEVEL4.narrowMax) return 'narrow';
  if (w >= LEVEL4.wideMin) return 'wide';
  if (w >= LEVEL4.wideSmallMin && w >= availW - LEVEL4.screenMargin) return 'wide';
  return 'normal';
}

/** The threshold shown in the texts (`{n}`): 1150, or 950 on a small screen. */
export function largeN(availW: number): number {
  return availW - LEVEL4.screenMargin < LEVEL4.wideMin ? LEVEL4.wideSmallMin : LEVEL4.wideMin;
}

export interface L4Layout {
  readonly W: number;
  readonly bx0: number;
  readonly bx1: number;
  /** Chasm edges. */
  readonly x0: number;
  readonly x1: number;
  readonly start: number;
  readonly cp: number;
  readonly note: number;
  readonly door: number;
  readonly king: number;
  /** Bottom of the beam for the current arch. */
  readonly beamBottom: number;
  readonly solids: readonly Rect[];
  readonly oneWays: readonly Rect[];
}

/** Layout for a world of width `W`; `arch` is 0 (flat) to 1 (bent); `tight` is the rope state. */
export function layoutL4(W: number, arch: number, tight: boolean): L4Layout {
  const bx0 = L04_X.beamX0 * W;
  const bx1 = L04_X.beamX1 * W;
  const x0 = L04_X.chasmX0 * W;
  const x1 = x0 + Math.max(L04_X.chasmFraction * W, L04_X.chasmMinPx);
  const beamBottom = L04_Y.beamBottom - LEVEL4.archLift * arch;
  const solids: Rect[] = [
    { x: 0, y: 0, w: W, h: L04_Y.ceiling },
    { x: bx0, y: L04_Y.ceiling, w: bx1 - bx0, h: L04_Y.beamTop - L04_Y.ceiling },
    { x: bx0, y: L04_Y.beamTop, w: bx1 - bx0, h: beamBottom - L04_Y.beamTop },
    { x: 0, y: L04_Y.floor, w: x0, h: L04_Y.worldHeight - L04_Y.floor },
    { x: x1, y: L04_Y.floor, w: Math.max(0, W - x1), h: L04_Y.worldHeight - L04_Y.floor },
  ];
  const oneWays: Rect[] = tight ? [{ x: x0, y: L04_Y.floor, w: x1 - x0, h: 4 }] : [];
  return {
    W,
    bx0,
    bx1,
    x0,
    x1,
    start: L04_X.start * W,
    cp: L04_X.cp * W,
    note: L04_X.note * W,
    door: L04_X.door * W,
    king: L04_X.king * W,
    beamBottom,
    solids,
    oneWays,
  };
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** The world of level 4: its size and rectangles follow the layout given by `get`. */
export function createL4World(get: () => L4Layout): CollisionWorld {
  return {
    get width() {
      return get().W;
    },
    height: L04_Y.worldHeight,
    solids: (region) => get().solids.filter((r) => overlaps(r, region)),
    oneWays: (region) => get().oneWays.filter((r) => overlaps(r, region)),
  };
}

/**
 * Pip keeps his relative position when `W` changes (GDD 8.4); if he ends up inside a solid he is moved
 * to the left until the first free point. `y` is not changed.
 */
export function remapX(x: number, y: number, wOld: number, wNew: number, solids: readonly Rect[]): number {
  const w = PHYSICS.hitboxW;
  let nx = (x * wNew) / wOld;
  for (let i = 0; i < 8; i++) {
    const body = { x: nx, y, w, h: PHYSICS.hitboxH };
    const hit = solids.find((s) => overlaps(body, s));
    if (!hit) break;
    nx = hit.x - w;
  }
  return Math.min(Math.max(0, nx), Math.max(0, wNew - w));
}
