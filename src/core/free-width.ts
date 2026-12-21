/** "Free width" geometry of level 4 and level 9 trial 3 (GDD 8.4). Pure. */
import { STAGE } from '../config';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export interface FreeWidthLayout {
  scale: number;
  /** Logical width of the stage (all the window width). */
  stageWidth: number;
  /** Logical world width `W` (canvas is W x 288). */
  worldWidth: number;
}

export function freeWidthLayout(w: number, h: number): FreeWidthLayout {
  const scale = clamp(h / STAGE.height, STAGE.freeMinScale, STAGE.freeMaxScale);
  return { scale, stageWidth: w / scale, worldWidth: Math.round(w / (2 * scale)) };
}
