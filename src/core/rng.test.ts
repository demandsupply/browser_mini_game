import { describe, expect, it } from 'vitest';
import { createRng } from './rng';

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const sa = Array.from({ length: 20 }, () => a.next());
    const sb = Array.from({ length: 20 }, () => b.next());
    expect(sa).toEqual(sb);
  });

  it('differs between seeds and stays in [0, 1)', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
    const c = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = c.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int stays within bounds', () => {
    const r = createRng(9);
    for (let i = 0; i < 500; i++) {
      const v = r.int(6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(6);
    }
  });

  it('forked streams are independent of consumption of the parent', () => {
    const p1 = createRng(5);
    const p2 = createRng(5);
    p2.next();
    p2.next();
    expect(p1.fork('x').next()).toBe(p2.fork('x').next());
    expect(p1.fork('x').next()).not.toBe(p1.fork('y').next());
  });

  it('produces the known mulberry32 sequence for seed 1 (regression guard)', () => {
    const r = createRng(1);
    expect(r.next()).toBeCloseTo(0.6270739405881613, 12);
    expect(r.next()).toBeCloseTo(0.002735721180215478, 12);
    expect(r.next()).toBeCloseTo(0.5274470399599522, 12);
  });

  it('int(n) covers every value of a small range', () => {
    const r = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) seen.add(r.int(4));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it('int(1) is always 0', () => {
    const r = createRng(11);
    for (let i = 0; i < 20; i++) expect(r.int(1)).toBe(0);
  });

  it('fork is deterministic and does not advance the parent', () => {
    const p = createRng(8);
    const before = createRng(8).next();
    p.fork('a').next();
    expect(p.next()).toBe(before);
    expect(createRng(8).fork('a').next()).toBe(createRng(8).fork('a').next());
  });
});
