import { describe, expect, it } from 'vitest';
import { TILE } from '../../config';
import { parseMap } from '../map/parseMap';
import { createWorld, moveX, moveY } from './collide';
import { scalePhysics } from './params';

const rows = (w: number, f: (r: number) => string): string[] =>
  Array.from({ length: 18 }, (_, r) => f(r).padEnd(w, '.'));

describe('collide: moveX', () => {
  const world = createWorld(parseMap(rows(10, (r) => (r >= 16 ? '#'.repeat(10) : r === 10 ? '.....#' : ''))));
  const body = { x: 0, y: 10 * TILE, w: 10, h: 10 };

  it('free movement is unchanged', () => {
    const r = moveX(body, 5, world);
    expect(r.x).toBe(5);
    expect(r.hitX).toBe(0);
  });
  it('stops flush against a wall even with a huge step (no tunneling)', () => {
    const r = moveX({ ...body, x: 20 }, 100, world);
    expect(r.x).toBe(5 * TILE - 10);
    expect(r.hitX).toBe(1);
  });
  it('stops against the invisible side walls', () => {
    expect(moveX({ ...body, x: 3 }, -50, world)).toMatchObject({ x: 0, hitX: -1 });
    const right = moveX({ ...body, y: 0, x: 10 * TILE - 20 }, 50, world);
    expect(right).toMatchObject({ x: 10 * TILE - 10, hitX: 1 });
  });
  it('wall on the left blocks leftwards movement', () => {
    const r = moveX({ ...body, x: 6 * TILE + 2 }, -30, world);
    expect(r.x).toBe(6 * TILE);
    expect(r.hitX).toBe(-1);
  });
});

describe('collide: moveY', () => {
  const world = createWorld(
    parseMap(rows(10, (r) => (r >= 16 ? '#'.repeat(10) : r === 12 ? '...---' : r === 8 ? '..#' : ''))),
  );
  it('lands on the floor at 7 px/tick and with large steps', () => {
    const floorY = 16 * TILE;
    for (const dy of [7, 40, 400]) {
      const r = moveY({ x: 0, y: floorY - 10 - 3, w: 10, h: 10 }, dy, world);
      expect(r.y).toBe(floorY - 10);
      expect(r.landed).toBe(true);
    }
  });
  it('does not land when the floor is out of reach', () => {
    const r = moveY({ x: 0, y: 0, w: 10, h: 10 }, 7, world);
    expect(r).toMatchObject({ y: 7, landed: false });
  });
  it('bumps head on a solid and reports the ceiling', () => {
    const r = moveY({ x: 2 * TILE, y: 9 * TILE + 3, w: 10, h: 10 }, -20, world);
    expect(r.y).toBe(9 * TILE);
    expect(r.ceiling).not.toBeNull();
  });
  it('one-way: passes through going up, lands going down', () => {
    const x = 3 * TILE + 2;
    const up = moveY({ x, y: 12 * TILE + 4, w: 10, h: 10 }, -30, world);
    expect(up.y).toBe(12 * TILE + 4 - 30);
    expect(up.ceiling).toBeNull();
    const down = moveY({ x, y: 12 * TILE - 14, w: 10, h: 10 }, 10, world);
    expect(down.landed).toBe(true);
    expect(down.y).toBe(12 * TILE - 10);
  });
  it('one-way: a body already inside it keeps falling', () => {
    const r = moveY({ x: 3 * TILE + 2, y: 12 * TILE - 2, w: 10, h: 10 }, 5, world);
    expect(r.landed).toBe(false);
  });
  it('extra solid rects are honored', () => {
    const w = createWorld(parseMap(rows(10, () => '')), {
      solidRects: () => [{ x: 0, y: 100, w: 50, h: 4 }],
    });
    expect(moveY({ x: 5, y: 80, w: 10, h: 10 }, 30, w)).toMatchObject({ y: 90, landed: true });
  });
});

describe('scalePhysics', () => {
  it('k=1 is identity, k=2 doubles lengths but not times', () => {
    const one = scalePhysics(1);
    const two = scalePhysics(2);
    expect(two.gravity).toBe(one.gravity * 2);
    expect(two.jumpVelocity).toBe(one.jumpVelocity * 2);
    expect(two.coyoteTicks).toBe(6);
    expect(two.jumpBufferTicks).toBe(6);
  });
});
