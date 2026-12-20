import { describe, expect, it } from 'vitest';
import { PHYSICS, TILE } from '../../config';
import { Action, makeInput } from '../../core/input';
import { parseMap } from '../../core/map/parseMap';
import { createWorld, type CollisionWorld } from '../../core/physics/collide';
import { scalePhysics } from '../../core/physics/params';
import { createRng } from '../../core/rng';
import { createPip, hasFallenOut, stepPip, type PipState } from './pip';

const R = Action.Right;
const J = Action.Jump;

function worldOf(rows: string[]): CollisionWorld {
  return createWorld(parseMap(rows));
}

/** Runs ticks with a mask function; returns the final state and every state. */
function run(
  s0: PipState,
  world: CollisionWorld,
  ticks: number,
  mask: (t: number, s: PipState) => number,
): PipState[] {
  const out: PipState[] = [s0];
  let prev = 0;
  let s = s0;
  for (let t = 0; t < ticks; t++) {
    const m = mask(t, s);
    s = stepPip(s, makeInput(m, prev), world).state;
    prev = m;
    out.push(s);
  }
  return out;
}

const empty = (w: number, floorRow: number, rows = 18): string[] =>
  Array.from({ length: rows }, (_, r) => (r >= floorRow ? '#'.repeat(w) : '.'.repeat(w)));

describe('Pip physics (GDD 1.2)', () => {
  it('maximum jump height is 59.5 +- 1 px', () => {
    const world = worldOf(empty(32, 15));
    const s0 = createPip(5, 14);
    const trace = run(s0, world, 60, (t) => (t < 40 ? J : 0));
    const top = Math.min(...trace.map((s) => s.y));
    expect(s0.y - top).toBeGreaterThan(58.5);
    expect(s0.y - top).toBeLessThan(60.5);
  });

  it('variable jump: releasing early gives a lower jump', () => {
    const world = worldOf(empty(32, 15));
    const s0 = createPip(5, 14);
    const full = Math.min(...run(s0, world, 60, (t) => (t < 40 ? J : 0)).map((s) => s.y));
    const cut = Math.min(...run(s0, world, 60, (t) => (t < 2 ? J : 0)).map((s) => s.y));
    expect(cut).toBeGreaterThan(full + 20);
  });

  it('respects the maximum run speed and 60 ticks from rest cover about 105 px', () => {
    const world = worldOf(empty(64, 15));
    const s0 = createPip(1, 14);
    const trace = run(s0, world, 60, () => R);
    expect(Math.max(...trace.map((s) => Math.abs(s.vx)))).toBeLessThanOrEqual(PHYSICS.maxRunSpeed);
    expect(at(trace, 60).x - s0.x).toBeGreaterThan(95);
    expect(at(trace, 60).x - s0.x).toBeLessThan(110);
  });

  it('respects the maximum fall speed', () => {
    const world = worldOf(empty(32, 17, 40));
    const s0 = { ...createPip(5, 2), grounded: false };
    const trace = run(s0, world, 120, () => 0);
    expect(Math.max(...trace.map((s) => s.vy))).toBeLessThanOrEqual(PHYSICS.maxFallSpeed);
  });

  // Ledge of `h` tiles in front of a runner; tries many jump timings.
  function climbs(h: number): boolean {
    const rows = empty(40, 15);
    for (let i = 1; i <= h; i++) rows[15 - i] = '.'.repeat(20) + '#'.repeat(20);
    const world = worldOf(rows);
    const top = (15 - h) * TILE;
    for (const start of [8, 12]) {
      for (let j = 0; j < 120; j++) {
        const trace = run(createPip(start, 14), world, 200, (t) => R | (t >= j && t < j + 40 ? J : 0));
        if (trace.some((s) => s.grounded && s.x > 20 * TILE && s.y + PHYSICS.hitboxH === top)) return true;
      }
    }
    return false;
  }
  it('a 3 tile step can be climbed, a 4 tile step cannot', () => {
    expect(climbs(3)).toBe(true);
    expect(climbs(4)).toBe(false);
  });

  // Gap of `g` tiles in the floor; success = reaching the far side standing.
  function crosses(g: number): boolean {
    const rows = empty(60, 15);
    for (let r = 15; r < 18; r++) rows[r] = '#'.repeat(20) + '.'.repeat(g) + '#'.repeat(40 - g);
    const world = worldOf(rows);
    const farX = (20 + g) * TILE;
    for (let j = 0; j < 200; j++) {
      const trace = run(createPip(2, 14), world, 400, (t) => R | (t >= j && t < j + 40 ? J : 0));
      if (trace.some((s) => s.grounded && s.x >= farX)) return true;
    }
    return false;
  }
  it('a 3 tile gap can be jumped running, a 6 tile gap never (even with coyote)', () => {
    expect(crosses(3)).toBe(true);
    expect(crosses(6)).toBe(false);
  });

  it('one-way platforms: pass from below, land from above', () => {
    const rows = empty(32, 15);
    rows[13] = '.'.repeat(10) + '---' + '.'.repeat(19);
    const world = worldOf(rows);
    // Jump straight up under the platform (cols 10-12): goes through and lands on top.
    const s0 = createPip(11, 14);
    const trace = run(s0, world, 90, (t) => (t < 40 ? J : 0));
    const top = 13 * TILE;
    expect(Math.min(...trace.map((s) => s.y))).toBeLessThan(top - PHYSICS.hitboxH);
    const last = at(trace, trace.length - 1);
    expect(last.grounded).toBe(true);
    expect(last.y + PHYSICS.hitboxH).toBe(top);
  });

  it('solid ceilings stop the head and report the block', () => {
    const rows = empty(32, 15);
    rows[11] = '.'.repeat(10) + '?' + '.'.repeat(21);
    const world = worldOf(rows);
    let s = createPip(10, 14);
    let bumped = false;
    let prev = 0;
    for (let t = 0; t < 40; t++) {
      const m = J;
      const r = stepPip(s, makeInput(m, prev), world);
      prev = m;
      s = r.state;
      if (r.events.bumped) bumped = true;
    }
    expect(bumped).toBe(true);
  });

  it('walls: side walls are invisible and flagged', () => {
    const world = worldOf(empty(32, 15));
    const trace = run(createPip(1, 14), world, 200, () => Action.Left);
    expect(at(trace, 200).x).toBe(0);
    expect(at(trace, 200).wall).toBe(-1);
    const right = run(createPip(30, 14), world, 200, () => R);
    expect(at(right, 200).x).toBe(32 * TILE - PHYSICS.hitboxW);
    expect(at(right, 200).wall).toBe(1);
  });

  it('coyote time lasts 6 ticks after leaving the ledge', () => {
    const rows = empty(40, 15);
    for (let r = 15; r < 18; r++) rows[r] = '#'.repeat(10) + '.'.repeat(30);
    const world = worldOf(rows);
    // Walk right off the ledge; press jump k ticks after the first airborne tick.
    const attempt = (k: number): boolean => {
      let s = createPip(8, 14);
      let prev = 0;
      let off = -1;
      for (let t = 0; t < 200; t++) {
        let m = R;
        if (off >= 0 && t === off + k) m |= J;
        const r = stepPip(s, makeInput(m, prev), world);
        if (off < 0 && !r.state.grounded) off = t;
        if (r.events.jumped) return true;
        prev = m;
        s = r.state;
        if (off >= 0 && t > off + k + 2) return false;
      }
      return false;
    };
    expect(attempt(1)).toBe(true);
    expect(attempt(6)).toBe(true);
    expect(attempt(7)).toBe(false);
  });

  it('jump buffer: a press up to 6 ticks before landing jumps on landing', () => {
    const world = worldOf(empty(32, 15));
    const attempt = (ticksBefore: number): boolean => {
      // Drop from a small height; press `ticksBefore` ticks before touching the ground.
      let s: PipState = {
        ...createPip(5, 14),
        y: 15 * TILE - PHYSICS.hitboxH - 12,
        grounded: false,
        coyote: 0,
      };
      let prev = 0;
      const landTick = (() => {
        let probe = s;
        for (let t = 0; t < 100; t++) {
          const r = stepPip(probe, makeInput(0, 0), world);
          if (r.events.landed) return t;
          probe = r.state;
        }
        return -1;
      })();
      for (let t = 0; t <= landTick + 3; t++) {
        const m = t === landTick - ticksBefore ? J : 0;
        const r = stepPip(s, makeInput(m, prev), world);
        if (r.events.jumped) return true;
        prev = m;
        s = r.state;
      }
      return false;
    };
    expect(attempt(0)).toBe(true);
    expect(attempt(4)).toBe(true);
    expect(attempt(12)).toBe(false);
  });

  it('page physics scale: jump height doubles', () => {
    const k2 = scalePhysics(2);
    expect(k2.gravity).toBe(2800);
    expect(k2.jumpVelocity).toBe(-840);
    expect(k2.maxRunSpeed).toBe(220);
    expect(k2.maxFallSpeed).toBe(840);
    expect(k2.hitboxW).toBe(20);
    expect(k2.hitboxH).toBe(30);
    expect(k2.coyoteTicks).toBe(PHYSICS.coyoteTicks);
    const world = createWorld(parseMap(empty(64, 15)));
    const s0 = createPip(5, 14);
    const base = Math.min(...run(s0, world, 60, (t) => (t < 40 ? J : 0)).map((s) => s.y));
    const bigWorld = createWorld(parseMap(empty(64, 15)));
    let s = createPip(5, 14, k2);
    let best = s.y;
    let prev = 0;
    for (let t = 0; t < 80; t++) {
      const m = t < 50 ? J : 0;
      s = stepPip(s, makeInput(m, prev), bigWorld, k2).state;
      prev = m;
      best = Math.min(best, s.y);
    }
    expect(s0.y - base).toBeGreaterThan(58);
    expect(s0.y + 0 - best).toBeGreaterThan(2 * 58);
  });

  it('hasFallenOut triggers below the map', () => {
    const world = worldOf(empty(8, 18).map((r, i) => (i >= 16 ? '.'.repeat(8) : r)));
    const s = { ...createPip(2, 2), y: 18 * TILE };
    expect(hasFallenOut(s, world)).toBe(true);
    expect(hasFallenOut(createPip(2, 2), world)).toBe(false);
  });

  it('is deterministic over 3000 ticks of random input', () => {
    const rows = empty(64, 15);
    rows[11] = '.'.repeat(20) + '---------' + '.'.repeat(35);
    const world = worldOf(rows);
    const sim = (): PipState[] => {
      const rng = createRng(1234);
      let m = 0;
      return run(createPip(3, 14), world, 3000, () => {
        if (rng.int(10) === 0) m = rng.int(8);
        return m;
      });
    };
    expect(sim()).toEqual(sim());
  });
});

function at<T>(arr: readonly T[], i: number): T {
  const v = arr[i];
  if (v === undefined) throw new Error(`no element at ${i}`);
  return v;
}
