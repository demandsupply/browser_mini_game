/**
 * Closed-loop controller that climbs the site of level 2 (used by the pure simulation test and by the e2e bot;
 * the application never imports it). It reads Pip's state and returns the actions to hold this tick.
 */
import { LEVEL2, PHYSICS } from '../../../config';
import { Action } from '../../../core/input';
import type { PipState } from '../../entities/pip';
import { L02_CHAIN, L02_ELEMENTS } from './data';
import { supportOf } from './logic';

/** Horizontal distance (px) from the centre of the target at which the jump is started. */
const LAUNCH_RANGE = 160;
/** Dead zone (px) around the target centre where no horizontal input is given. */
const DEAD_ZONE = 8;
const HALF_W = (PHYSICS.hitboxW * LEVEL2.physicsScale) / 2;

/** Index in the chain of the element Pip stands on, `-1` on the footer or the canvas frame, `null` in the air. */
export function chainIndexOf(pip: PipState): number | null {
  if (!pip.grounded) return null;
  const id = supportOf(pip);
  if (id === null) return null;
  return L02_CHAIN.indexOf(id);
}

/** Actions (bitmask) to hold this tick. `reached` is the chain index of the last element stood on (-1: none). */
export function routeInput(pip: PipState, reached: number): number {
  const target = L02_ELEMENTS.find((e) => e.id === L02_CHAIN[reached + 1]);
  if (!target) return 0;
  const centre = pip.x + HALF_W;
  const dx = target.x + target.w / 2 - centre;
  let mask = 0;
  if (dx > DEAD_ZONE) mask |= Action.Right;
  else if (dx < -DEAD_ZONE) mask |= Action.Left;
  if (pip.grounded) {
    if (Math.abs(dx) <= LAUNCH_RANGE) mask |= Action.Jump;
  } else if (pip.vy < 0) {
    mask |= Action.Jump;
  }
  return mask;
}
