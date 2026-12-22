import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GLITCH, GLITCH_LEVELS, TICKS_PER_SECOND } from '../../config';
import { createRng } from '../rng';
import { createGlitchDirector, type GlitchFrame } from './director';

const TEN_MIN = 10 * 60 * TICKS_PER_SECOND;

function run(level: number, reduce: boolean, seed = 7): GlitchFrame[] {
  const d = createGlitchDirector({ rng: createRng(seed), reduce: () => reduce });
  d.setContext(level);
  const out: GlitchFrame[] = [];
  for (let i = 0; i < TEN_MIN; i++) {
    // Hammer the limiter with extra flash requests every second.
    if (i % 10 === 0) d.trigger('flash');
    out.push(d.tick());
  }
  return out;
}

const starts = (frames: GlitchFrame[], k: GlitchFrame['started'][number]): number[] =>
  frames.flatMap((f, i) => (f.started.includes(k) ? [i] : []));

describe('GlitchDirector', () => {
  const levels = Object.keys(GLITCH_LEVELS).map(Number);

  it('never has more than 3 flashes in any 1 s window', () => {
    for (const level of levels) {
      const frames = run(level, false);
      let prev = false;
      const flashStarts: number[] = [];
      frames.forEach((f, i) => {
        const on = f.flash !== null;
        if (on && !prev) flashStarts.push(i);
        prev = on;
      });
      for (let a = 0, b = 0; b < flashStarts.length; b++) {
        while ((flashStarts[b] ?? 0) - (flashStarts[a] ?? 0) >= TICKS_PER_SECOND) a++;
        expect(b - a + 1).toBeLessThanOrEqual(3);
      }
    }
  });

  it('reduce glitch: no flash, blocks, jitter; scanline <= 1/min; low intensity and chroma', () => {
    for (const level of levels) {
      const frames = run(level, true);
      expect(frames.every((f) => f.flash === null && f.blocks.length === 0 && f.jitterX === 0)).toBe(true);
      expect(frames.every((f) => f.intensity <= 0.15 && f.chroma <= 1)).toBe(true);
      expect(starts(frames, 'scanline').length).toBeLessThanOrEqual(10 + 2);
    }
  });

  it('respects the table frequencies within 20% over 10 minutes', () => {
    for (const level of levels) {
      const cfg = GLITCH_LEVELS[level];
      if (!cfg) continue;
      const frames = run(level, false);
      const checks: [number | undefined, GlitchFrame['started'][number]][] = [
        [cfg.jitter?.perMin, 'jitter'],
        [cfg.scanline?.perMin, 'scanline'],
        [cfg.blocks?.perMin, 'blocks'],
      ];
      for (const [perMin, k] of checks) {
        const n = starts(frames, k).length;
        if (!perMin) expect(n).toBe(0);
        else expect(Math.abs(n - perMin * 10) / (perMin * 10)).toBeLessThanOrEqual(0.2);
      }
    }
  });

  it('level 7 and 9 flash on schedule (no extra requests)', () => {
    for (const [level, every] of [
      [7, 20],
      [9, 15],
    ] as const) {
      const d = createGlitchDirector({ rng: createRng(3), reduce: () => false });
      d.setContext(level);
      let n = 0;
      for (let i = 0; i < TEN_MIN; i++) if (d.tick().started.includes('flash')) n++;
      const expected = 600 / every;
      expect(Math.abs(n - expected) / expected).toBeLessThanOrEqual(0.2);
    }
  });

  it('level 1: nothing until the turn, then jitter and chroma 1 px for 20 ticks', () => {
    const d = createGlitchDirector({ rng: createRng(1), reduce: () => false });
    d.setContext(1);
    for (let i = 0; i < 600; i++) {
      const f = d.tick();
      expect(f.intensity).toBe(0);
      expect(f.chroma).toBe(0);
    }
    d.trigger('turn');
    const frames = Array.from({ length: 30 }, () => d.tick());
    expect(frames.filter((f) => f.chroma === 1).length).toBe(19);
    expect(frames.some((f) => f.jitterX !== 0)).toBe(true);
    expect(frames[29]?.chroma).toBe(0);
  });

  it('level 1 with reduce: no jitter on turn, even after a normal jitter', () => {
    let reduce = false;
    const d = createGlitchDirector({ rng: createRng(1), reduce: () => reduce });
    d.setContext(1);
    d.tick();
    d.trigger('turn');
    expect(d.tick().jitterX).not.toBe(0);
    reduce = true;
    d.trigger('turn');
    for (let i = 0; i < 30; i++) expect(d.tick().jitterX).toBe(0);
  });

  it('level 9 calm-down reaches 0.3 in 4 s and stops flashes', () => {
    const d = createGlitchDirector({ rng: createRng(5), reduce: () => false });
    d.setContext(9);
    expect(d.tick().intensity).toBeCloseTo(0.9);
    d.trigger('calm');
    let f = d.tick();
    for (let i = 0; i < 240; i++) f = d.tick();
    expect(f.intensity).toBeCloseTo(0.3);
    for (let i = 0; i < 3600; i++) expect(d.tick().started).not.toContain('flash');
  });

  it('post-game and menu: post has no effects; level 2 has cracks and constant chroma', () => {
    const d = createGlitchDirector({ rng: createRng(5), reduce: () => false });
    d.setContext('post');
    const f = d.tick();
    expect(f.intensity).toBe(0);
    expect(f.frameCrack).toBe('intact');
    d.setContext(2);
    const g = d.tick();
    expect(g.frameCrack).toBe('cracked');
    expect(g.chroma).toBe(1);
    d.setContext('menu');
    expect(d.tick().intensity).toBe(0.02);
  });

  it('is deterministic for a seed', () => {
    const a = run(7, false, 9).slice(0, 3000);
    const b = run(7, false, 9).slice(0, 3000);
    expect(a).toEqual(b);
  });
});

describe('intensity per level (GDD 4.3 table)', () => {
  it('matches the table', () => {
    const gdd = readFileSync(resolve(import.meta.dirname, '../../../docs/GDD.md'), 'utf8').split('\n');
    const start = gdd.findIndex((l) => l.startsWith('Intensità per livello'));
    expect(start).toBeGreaterThan(-1);
    const seen: number[] = [];
    for (let i = start + 3; i < gdd.length && (gdd[i] ?? '').startsWith('|'); i++) {
      const m = /^\|\s*(\d+)\s*\|\s*(\d+,\d+)/.exec(gdd[i] ?? '');
      if (!m?.[1] || !m[2]) continue;
      const level = Number(m[1]);
      seen.push(level);
      expect(GLITCH_LEVELS[level]?.intensity, `level ${String(level)}`).toBe(Number(m[2].replace(',', '.')));
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(GLITCH.menuIntensity).toBe(0.02);
  });
});
