import { describe, expect, it } from 'vitest';
import { freeWidthLayout } from '../../../core/free-width';
import { largeN, layoutL4, remapX, widthMode } from './layout';

describe('width modes (GDD 8.4)', () => {
  const m = (w: number, availW = 1920) => widthMode({ w, availW });
  it('narrow up to 800, wide from 1150', () => {
    expect(m(800)).toBe('narrow');
    expect(m(801)).toBe('normal');
    expect(m(1149)).toBe('normal');
    expect(m(1150)).toBe('wide');
  });
  it('small screens: maximised window from 950 is wide', () => {
    expect(m(1000, 1030)).toBe('wide');
    expect(m(1000, 1100)).toBe('normal');
    expect(m(950, 900)).toBe('wide');
    expect(m(949, 960)).toBe('normal');
  });
  it('threshold shown in the texts', () => {
    expect(largeN(1920)).toBe(1150);
    expect(largeN(1100)).toBe(950);
    expect(largeN(900)).toBe(950);
  });
});

describe('world width', () => {
  it.each([
    [1150, 640, 575],
    [760, 700, 347],
    [1280, 700, 585],
    [480, 480, 320],
    [480, 1000, 192],
    [1920, 1080, 768],
    [1400, 480, 933],
  ])('%i x %i -> %i', (w, h, expected) => {
    expect(freeWidthLayout(w, h).worldWidth).toBe(expected);
  });
});

describe('layout', () => {
  it('beam bottom, rope and chasm', () => {
    const flat = layoutL4(585, 0, false);
    const bent = layoutL4(585, 1, true);
    expect(flat.solids.some((r) => r.y === 168 && r.y + r.h === 232)).toBe(true);
    expect(bent.solids.some((r) => r.y === 168 && r.y + r.h === 200)).toBe(true);
    expect(flat.oneWays).toEqual([]);
    expect(bent.oneWays).toEqual([{ x: bent.x0, y: 240, w: bent.x1 - bent.x0, h: 4 }]);
    expect(layoutL4(192, 0, false).x1 - layoutL4(192, 0, false).x0).toBe(96);
  });
});

describe('remapX', () => {
  const solids = (W: number) => layoutL4(W, 0, false).solids;
  const y = 225;
  it('keeps the proportion', () => {
    expect(remapX(100, y, 585, 347, solids(347))).toBeCloseTo(59.316, 2);
  });
  it('pushes Pip left of the beam wall', () => {
    expect(remapX(0.22 * 585 - 10, y, 585, 192, solids(192))).toBeCloseTo(0.22 * 192 - 10, 6);
  });
  it('keeps Pip against the right wall', () => {
    expect(remapX(585 - 10, y, 585, 347, solids(347))).toBeCloseTo(337, 6);
  });
});
