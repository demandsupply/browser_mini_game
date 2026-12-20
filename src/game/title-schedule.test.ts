import { describe, expect, it } from 'vitest';
import { TITLE_GLITCH } from '../config';
import { createRng } from '../core/rng';
import { createTitleSchedule } from './title-schedule';

/** Runs the schedule and returns the runs (start tick, length) of a flag. */
function runs(seed: number, ticks: number, pick: 'looking' | 'logoGlitch'): { start: number; len: number }[] {
  const s = createTitleSchedule(createRng(seed));
  const out: { start: number; len: number }[] = [];
  let cur: { start: number; len: number } | null = null;
  for (let i = 0; i < ticks; i++) {
    const on = s.tick()[pick];
    if (on) {
      cur ??= { start: i, len: 0 };
      cur.len++;
    } else if (cur) {
      out.push(cur);
      cur = null;
    }
  }
  return out;
}

describe('title glitch schedule (GDD 6.3)', () => {
  it('look: every 9-14 s of quiet, for exactly 8 ticks', () => {
    for (const seed of [1, 2, 3]) {
      const r = runs(seed, 60 * 60 * 10, 'looking');
      expect(r.length).toBeGreaterThan(40);
      r.forEach((run, i) => {
        expect(run.len).toBe(TITLE_GLITCH.lookDurationTicks);
        const prevEnd = i === 0 ? 0 : (r[i - 1]?.start ?? 0) + TITLE_GLITCH.lookDurationTicks;
        const gap = run.start - prevEnd;
        expect(gap).toBeGreaterThanOrEqual(TITLE_GLITCH.lookMinTicks);
        expect(gap).toBeLessThanOrEqual(TITLE_GLITCH.lookMaxTicks);
      });
    }
  });

  it('logo: every 45-60 s of quiet, for exactly 2 ticks', () => {
    for (const seed of [1, 7]) {
      const r = runs(seed, 60 * 60 * 30, 'logoGlitch');
      expect(r.length).toBeGreaterThan(20);
      r.forEach((run, i) => {
        expect(run.len).toBe(TITLE_GLITCH.logoDurationTicks);
        const prevEnd = i === 0 ? 0 : (r[i - 1]?.start ?? 0) + TITLE_GLITCH.logoDurationTicks;
        const gap = run.start - prevEnd;
        expect(gap).toBeGreaterThanOrEqual(TITLE_GLITCH.logoMinTicks);
        expect(gap).toBeLessThanOrEqual(TITLE_GLITCH.logoMaxTicks);
      });
    }
  });

  it('is deterministic for a seed and varies between seeds', () => {
    expect(runs(5, 20000, 'looking')).toEqual(runs(5, 20000, 'looking'));
    expect(runs(5, 20000, 'looking')).not.toEqual(runs(6, 20000, 'looking'));
  });
});
