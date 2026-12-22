/**
 * Closed-loop controller for level 9, room 1 (shared by the pure simulation test and by the e2e bot; the application
 * never imports it). Trial 1: Pip oscillates between x = 40 and x = 200 and hops over the shock waves; every tick the
 * controller keeps the plan it has (walk one way, maybe turn back once, maybe one short hop) as long as a short
 * look-ahead with Pip's real physics shows no bolt or wave touching him, and looks for another plan otherwise.
 * Then it walks to the tube and, once the gate is open, to the door.
 */
import { PHYSICS } from '../../../config';
import { Action, makeInput } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type Rect } from '../../../core/physics/collide';
import { boltAt, boltBox, rectsOverlap, shockBox } from '../../entities/king';
import { stepPip, type PipState } from '../../entities/pip';
import { L09_MAP, TUBE_COL } from './data';

export interface RouteObs {
  readonly phase: string;
  readonly pip: {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly vy: number;
    readonly onGround: boolean;
  };
  readonly bolts: readonly {
    readonly targetX: number;
    readonly flight: number;
    readonly age: number;
    readonly bounce: boolean;
  }[];
  readonly shocks: readonly { readonly x: number }[];
}

interface Plan {
  /** Direction first and after the turn. */
  readonly d1: 1 | -1;
  /** Ticks (from the start of the plan) after which the direction flips; `Infinity` = never. */
  readonly turn: number;
  /** Tick at which the hop starts, or -1. */
  readonly hop: number;
}

export interface RouteMem {
  plan: Plan | null;
  /** Ticks elapsed since the start of `plan`. */
  k: number;
  /** Ticks of jump still to hold in the walk to the door. */
  jump: number;
}

export const newRouteMem = (): RouteMem => ({ plan: null, k: 0, jump: 0 });

/** Tunable points (px, ticks). */
export const ROUTE = {
  /** Pip's centre stays in this range (the plans may leave it by `slack`). */
  minX: 40,
  maxX: 200,
  slack: 10,
  /** Ticks of the held jump over a shock wave (a short hop). */
  hop: 5,
  /** Look-ahead in ticks (longer than the longest flight). */
  horizon: 110,
  /** Extra room around Pip's hitbox in the look-ahead. */
  pad: 3,
  tubeCentre: 56,
  /** First column of the step behind the gate (x px). */
  stepX: 368,
  doorCol: 29,
} as const;

const HALF = PHYSICS.hitboxW / 2;
const world = createWorld(parseMap(L09_MAP), { isSolid: (ch) => ch === '#' || ch === '=' || ch === 'G' });
const TURNS = [Infinity, 6, 12, 20, 30, 45, 65];
const HOPS = [-1, 0, 3, 6, 9, 12, 16, 20, 26];

const cost = (p: Plan, dir: 1 | -1): number =>
  (p.d1 === dir ? 0 : 2) + (p.turn < Infinity ? 1 : 0) + (p.hop >= 0 ? 1 : 0);

/** All the plans, simplest first for the current direction. */
function plans(dir: 1 | -1): Plan[] {
  const all: Plan[] = [];
  for (const d1 of [dir, -dir as 1 | -1]) {
    for (const turn of TURNS) for (const hop of HOPS) all.push({ d1, turn, hop });
  }
  return all.sort((a, b) => cost(a, dir) - cost(b, dir));
}

function planMask(p: Plan, k: number): number {
  const d = k < p.turn ? p.d1 : -p.d1;
  const hopping = p.hop >= 0 && k >= p.hop && k < p.hop + ROUTE.hop;
  return (d > 0 ? Action.Right : Action.Left) | (hopping ? Action.Jump : 0);
}

/** Ticks of safe look-ahead of the plan from offset `k` (`horizon` = safe throughout, or leaves the arena). */
function survive(p: Plan, k: number, obs: RouteObs): number {
  let pip: PipState = {
    x: obs.pip.x,
    y: obs.pip.y,
    vx: obs.pip.vx,
    vy: obs.pip.vy,
    grounded: obs.pip.onGround,
    coyote: obs.pip.onGround ? PHYSICS.coyoteTicks : 0,
    buffer: 0,
    jumping: !obs.pip.onGround && obs.pip.vy < 0,
    facing: obs.pip.vx < 0 ? -1 : 1,
    wall: 0,
  };
  let prev = planMask(p, k - 1);
  for (let i = 1; i <= ROUTE.horizon; i++) {
    const mask = planMask(p, k + i - 1);
    pip = stepPip(pip, makeInput(mask, k + i - 1 === 0 ? 0 : prev), world).state;
    prev = mask;
    const c = pip.x + HALF;
    if (c < ROUTE.minX - ROUTE.slack || c > ROUTE.maxX + ROUTE.slack) return i - 1;
    const box: Rect = {
      x: pip.x - ROUTE.pad,
      y: pip.y - ROUTE.pad,
      w: PHYSICS.hitboxW + 2 * ROUTE.pad,
      h: PHYSICS.hitboxH + 2 * ROUTE.pad,
    };
    for (const b of obs.bolts) {
      if (b.bounce) continue;
      const q = boltAt(b.targetX, b.flight, b.age + i);
      if (q.state === 'flying' && rectsOverlap(boltBox(q.x, q.y), box)) return i - 1;
    }
    for (const s of obs.shocks) if (rectsOverlap(shockBox(s.x - 2 * i), box)) return i - 1;
  }
  return ROUTE.horizon;
}

function dodge(obs: RouteObs, mem: RouteMem): number {
  const current = mem.plan;
  if (!current || survive(current, mem.k, obs) < ROUTE.horizon) {
    const dir: 1 | -1 = current ? (mem.k < current.turn ? current.d1 : (-current.d1 as 1 | -1)) : 1;
    let best: Plan | null = null;
    let bestScore = -1;
    for (const p of plans(dir)) {
      const s = survive(p, 0, obs);
      if (s === ROUTE.horizon) {
        best = p;
        break;
      }
      if (s > bestScore) {
        best = p;
        bestScore = s;
      }
    }
    mem.plan = best;
    mem.k = 0;
  }
  const plan = mem.plan;
  if (!plan) return 0;
  const mask = planMask(plan, mem.k);
  mem.k++;
  return mask;
}

export function routeL9(obs: RouteObs, mem: RouteMem): number {
  const c = obs.pip.x + HALF;
  switch (obs.phase) {
    case 'waves':
      return dodge(obs, mem);
    case 'trial2':
      mem.plan = null;
      if (Math.floor(c / 16) === TUBE_COL && obs.pip.onGround) return Action.Jump;
      return c > ROUTE.tubeCentre ? Action.Left : Action.Right;
    case 'exit': {
      if (Math.floor(c / 16) === ROUTE.doorCol) return Action.Interact;
      if (mem.jump > 0) {
        mem.jump--;
        return Action.Right | Action.Jump;
      }
      if (obs.pip.onGround && obs.pip.x + 2 * HALF >= ROUTE.stepX - 8 && obs.pip.x < ROUTE.stepX) {
        mem.jump = 9;
        return Action.Right | Action.Jump;
      }
      return Action.Right;
    }
    default:
      mem.plan = null;
      return 0;
  }
}
