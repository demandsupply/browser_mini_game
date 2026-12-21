/**
 * Closed-loop controller for level 3 (used by the pure simulation test and by the e2e bot; the application
 * never imports it). It reads Pip and the searchlight and returns the actions to hold this tick:
 * wait for the light, hide in the first nook, wait for the light to pass, jump on the roof of the nook,
 * run to the tube and press up.
 */
import { Action } from '../../../core/input';
import { TUBE_COL } from './data';

export interface RouteObs {
  readonly pip: {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly vy: number;
    readonly onGround: boolean;
  };
  readonly light: { readonly x: number; readonly dir: number; readonly t: number; readonly on: boolean };
}

export type RouteStage =
  'start' | 'toNook' | 'hide' | 'exitLeft' | 'settle' | 'run' | 'roof' | 'floor' | 'up';

export interface RouteMem {
  stage: RouteStage;
  /** Variant used by the test: skips the wait in the nook (the light must then be a real obstacle). */
  reckless: boolean;
}

export const newRouteMem = (reckless = false): RouteMem => ({ stage: 'start', reckless });

/** Tunable points (centre x of Pip, px). */
export const ROUTE = {
  nookCentre: 134,
  /** Phase of the light (seconds mod 6) in which leaving P is safe. */
  startFrom: 0.2,
  startTo: 2.6,
  hideLightMin: 150,
  hideLightMax: 230,
  /** Pip walks left to this centre, stops, then jumps from standstill onto the roof (right edge 112 px). */
  leftCentre: 84,
  tubeCentre: 226,
} as const;

const HALF = 5;
const ROOF_Y = 192 - 15;

export function routeL3(obs: RouteObs, mem: RouteMem): number {
  const c = obs.pip.x + HALF;
  const tm = obs.light.t % 6;
  switch (mem.stage) {
    case 'start':
      if (!mem.reckless && (tm < ROUTE.startFrom || tm > ROUTE.startTo)) return 0;
      mem.stage = 'toNook';
      return routeL3(obs, mem);
    case 'toNook':
      if (c >= ROUTE.nookCentre) {
        mem.stage = mem.reckless ? 'exitLeft' : 'hide';
        return 0;
      }
      return Action.Right;
    case 'hide':
      if (obs.light.dir > 0 && obs.light.x >= ROUTE.hideLightMin && obs.light.x <= ROUTE.hideLightMax) {
        mem.stage = 'exitLeft';
        return Action.Left;
      }
      return 0;
    case 'exitLeft':
      if (c <= ROUTE.leftCentre) {
        mem.stage = 'settle';
        return 0;
      }
      return Action.Left;
    case 'settle':
      if (Math.abs(obs.pip.vx) < 1) {
        mem.stage = 'run';
        return Action.Right | Action.Jump;
      }
      return 0;
    case 'run': {
      if (obs.pip.onGround && obs.pip.y <= ROOF_Y + 0.5) {
        mem.stage = 'roof';
        return Action.Right;
      }
      return Action.Right | Action.Jump;
    }
    case 'roof':
      if (obs.pip.onGround && obs.pip.y > ROOF_Y + 1) mem.stage = 'floor';
      return Action.Right;
    case 'floor':
      if (c >= ROUTE.tubeCentre) {
        mem.stage = 'up';
        return 0;
      }
      return Action.Right;
    case 'up':
      return Math.floor(c / 16) === TUBE_COL ? Action.Jump : Action.Right;
  }
}
