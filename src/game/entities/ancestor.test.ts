import { describe, expect, it } from 'vitest';
import { LEVEL7, PHYSICS, TILE } from '../../config';
import { parseMap } from '../../core/map/parseMap';
import { createRng } from '../../core/rng';
import { L07_MAP } from '../levels/l07/data';
import { ancestorPose, isStandable, placeAncestors, validPaths, type Ancestor } from './ancestor';

const map = parseMap(L07_MAP);
const place = (seed: number) => placeAncestors(map, createRng(seed).fork('l07.ancestors'), 20);

describe('ancestors', () => {
  it('are deterministic given the seed', () => {
    expect(place(123)).toEqual(place(123));
    expect(place(123)).not.toEqual(place(124));
  });

  it('stand in 20 distinct standable cells with valid paths', () => {
    for (const seed of [1, 123, 999]) {
      const list = place(seed);
      expect(list).toHaveLength(20);
      expect(new Set(list.map((a) => `${a.col},${a.row}`)).size).toBe(20);
      for (const a of list) {
        expect(isStandable(map, a.col, a.row)).toBe(true);
        expect(validPaths(map, a.col, a.row)).toContain(a.path);
        expect(a.phase).toBeGreaterThanOrEqual(0);
        expect(a.phase).toBeLessThan(240);
        if (a.path === 'runRight') {
          expect(isStandable(map, a.col + 1, a.row) && isStandable(map, a.col + 2, a.row)).toBe(true);
        }
        if (a.path === 'runLeft') {
          expect(isStandable(map, a.col - 1, a.row) && isStandable(map, a.col - 2, a.row)).toBe(true);
        }
      }
    }
  });

  it('have periodic poses within their limits', () => {
    const paths = ['runRight', 'jump', 'runLeft', 'hops', 'turn'] as const;
    for (const path of paths) {
      const a: Ancestor = { col: 5, row: 14, path, phase: 17 };
      const base = ancestorPose({ ...a, phase: 0 }, 0);
      for (let t = 0; t < 480; t++) {
        const p = ancestorPose(a, t);
        expect(p).toEqual(ancestorPose(a, t + LEVEL7.ancestors.periodTicks));
        expect(Math.abs(p.x - base.x)).toBeLessThanOrEqual(2 * TILE);
        expect(p.y - base.y).toBeLessThanOrEqual(0);
        if (path === 'turn') expect(p.x).toBe(base.x);
      }
    }
    expect(ancestorPose({ col: 5, row: 14, path: 'turn', phase: 0 }, 0).facing).toBe(1);
    expect(ancestorPose({ col: 5, row: 14, path: 'turn', phase: 0 }, 120).facing).toBe(-1);
    expect(ancestorPose({ col: 5, row: 14, path: 'runRight', phase: 0 }, 30).x).toBe(
      5 * TILE + (TILE - PHYSICS.hitboxW) / 2 + TILE,
    );
  });
});
