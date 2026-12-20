import { PHYSICS, TILE } from '../../config';
import { Action, type InputState } from '../../core/input';
import { moveX, moveY, type CollisionWorld, type Rect } from '../../core/physics/collide';
import type { PhysicsParams } from '../../core/physics/params';

/** Pip's platformer state; (x, y) is the top-left corner of the hitbox. */
export interface PipState {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly grounded: boolean;
  /** Remaining coyote ticks (set to `coyoteTicks` while grounded). */
  readonly coyote: number;
  /** Remaining jump-buffer ticks. */
  readonly buffer: number;
  /** True from the jump impulse until the vertical velocity turns downwards. */
  readonly jumping: boolean;
  readonly facing: -1 | 1;
  /** Side wall/edge pushed against in the last tick (-1 left, 1 right, 0 none). */
  readonly wall: -1 | 0 | 1;
}

export interface PipEvents {
  readonly jumped: boolean;
  readonly landed: boolean;
  /** Solid rectangle hit with the head this tick, if any. */
  readonly bumped: Rect | null;
}

export interface PipStep {
  readonly state: PipState;
  readonly events: PipEvents;
}

/** Pip standing in cell (col, row): centred in x, feet on the bottom of the cell (GDD 8.0 `P`). */
export function createPip(col: number, row: number, p: PhysicsParams = PHYSICS): PipState {
  return {
    x: col * TILE + (TILE - p.hitboxW) / 2,
    y: (row + 1) * TILE - p.hitboxH,
    vx: 0,
    vy: 0,
    grounded: true,
    coyote: p.coyoteTicks,
    buffer: 0,
    jumping: false,
    facing: 1,
    wall: 0,
  };
}

function approach(v: number, target: number, delta: number): number {
  if (v < target) return Math.min(target, v + delta);
  return Math.max(target, v - delta);
}

/** One fixed tick: semi-implicit Euler (v first, then x), GDD 1.2. */
export function stepPip(
  s: PipState,
  input: InputState,
  world: CollisionWorld,
  p: PhysicsParams = PHYSICS,
): PipStep {
  const dt = p.dt;
  const dir = (input.down(Action.Right) ? 1 : 0) - (input.down(Action.Left) ? 1 : 0);
  const jumpHeld = input.down(Action.Jump);

  // Buffer: a press arms `jumpBufferTicks` ticks (including the press tick).
  let buffer = input.pressed(Action.Jump) ? p.jumpBufferTicks : Math.max(0, s.buffer - 1);

  let vx = s.vx;
  let vy = s.vy;
  let jumping = s.jumping;
  let jumped = false;

  // Jump with coyote time (grounded counts as coyote = full).
  if (buffer > 0 && (s.grounded || s.coyote > 0)) {
    vy = p.jumpVelocity;
    jumping = true;
    jumped = true;
    buffer = 0;
  }
  // Variable jump height: cut when released while rising faster than the cut velocity.
  if (jumping && !jumpHeld && vy < p.jumpCutVelocity) vy = p.jumpCutVelocity;

  // Horizontal acceleration.
  const accel = s.grounded && !jumped ? p.groundAccel : p.groundAccel * p.airControl;
  const decel = s.grounded && !jumped ? p.groundDecel : p.groundDecel * p.airControl;
  if (dir === 0) vx = approach(vx, 0, decel * dt);
  else {
    const opposing = vx !== 0 && Math.sign(vx) !== dir;
    vx += dir * (opposing ? decel : accel) * dt;
  }
  vx = Math.max(-p.maxRunSpeed, Math.min(p.maxRunSpeed, vx));

  // Gravity with terminal velocity.
  vy = Math.min(p.maxFallSpeed, vy + p.gravity * dt);

  const body = { x: s.x, y: s.y, w: p.hitboxW, h: p.hitboxH };
  const mx = moveX(body, vx * dt, world);
  if (mx.hitX !== 0) vx = 0;
  const my = moveY({ ...body, x: mx.x }, vy * dt, world);
  const landed = my.landed;
  const bumped = my.ceiling;
  if (landed) vy = 0;
  if (bumped) vy = 0;
  if (landed || vy >= 0) jumping = false;

  const grounded = landed;
  // Coyote: full while grounded; counts down only once Pip was already airborne.
  const coyote = grounded ? p.coyoteTicks : jumped ? 0 : s.grounded ? s.coyote : Math.max(0, s.coyote - 1);

  return {
    state: {
      x: mx.x,
      y: my.y,
      vx,
      vy,
      grounded,
      coyote,
      buffer,
      jumping,
      facing: dir !== 0 ? (dir as -1 | 1) : s.facing,
      wall: mx.hitX,
    },
    events: { jumped, landed: landed && !s.grounded, bumped },
  };
}

/** Falling below the map bottom: the hitbox is entirely under y = rows x 16 (GDD 8.0 death). */
export function hasFallenOut(s: PipState, world: CollisionWorld): boolean {
  return s.y >= world.height;
}
