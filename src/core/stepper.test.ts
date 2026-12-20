import { describe, expect, it } from 'vitest';
import { createStepper } from './stepper';
import { TICK_MS } from '../config';

describe('FixedStepper', () => {
  it('runs 60 ticks for 1 s of real time in 60 frames', () => {
    let n = 0;
    const s = createStepper(() => n++);
    for (let i = 0; i < 60; i++) s.advance(TICK_MS);
    expect(n).toBe(60);
    expect(s.ticks).toBe(60);
  });

  it('runs at most 5 ticks for a 200 ms frame and drops the backlog', () => {
    let n = 0;
    const s = createStepper(() => n++);
    expect(s.advance(200)).toBe(5);
    expect(s.advance(0.1)).toBe(0);
    expect(n).toBe(5);
  });

  it('keeps the remainder between frames', () => {
    let n = 0;
    const s = createStepper(() => n++);
    s.advance(10);
    expect(n).toBe(0);
    s.advance(10);
    expect(n).toBe(1);
  });

  it('manual mode ignores real time and advances only with step()', () => {
    let n = 0;
    const s = createStepper(() => n++, { manual: true });
    expect(s.advance(1000)).toBe(0);
    expect(n).toBe(0);
    s.step(7);
    expect(n).toBe(7);
  });
});
