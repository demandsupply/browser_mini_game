import { describe, expect, it } from 'vitest';
import type { TextKey } from '../../i18n/keys';
import { createHintScheduler, type HintStep } from './scheduler';

const k = (s: string): TextKey => s as TextKey;
const STEP: HintStep = { id: 'flag', keys: [k('s1'), k('s2'), k('s3')] };

function run(
  sched: ReturnType<typeof createHintScheduler>,
  ticks: number,
  active = true,
): (TextKey | null)[] {
  const out: (TextKey | null)[] = [];
  for (let i = 0; i < ticks; i++) out.push(sched.tick(active));
  return out;
}

describe('hint scheduler', () => {
  it('unlocks S1, S2, S3 at 60, 150 and 270 s of active play', () => {
    const s = createHintScheduler({ fast: () => false });
    s.start(STEP);
    const out = run(s, 270 * 60);
    expect(out.indexOf(k('s1'))).toBe(60 * 60 - 1);
    expect(out.indexOf(k('s2'))).toBe(150 * 60 - 1);
    expect(out.indexOf(k('s3'))).toBe(270 * 60 - 1);
    expect(s.unlocked()).toBe(3);
    expect(s.last()).toBe('s3');
    expect(s.aidActive()).toBe(true);
  });

  it('does not count paused or dialogue time', () => {
    const s = createHintScheduler({ fast: () => false });
    s.start(STEP);
    run(s, 59 * 60);
    run(s, 10_000, false);
    expect(s.unlocked()).toBe(0);
    run(s, 60);
    expect(s.unlocked()).toBe(1);
  });

  it('halves the times with fastHints', () => {
    const s = createHintScheduler({ fast: () => true });
    s.start(STEP);
    run(s, 30 * 60);
    expect(s.unlocked()).toBe(1);
    run(s, 45 * 60);
    expect(s.unlocked()).toBe(2);
    run(s, 60 * 60);
    expect(s.unlocked()).toBe(3);
  });

  it('keeps the counter when the same step restarts (dying) and resets on a new step', () => {
    const s = createHintScheduler({ fast: () => false });
    s.start(STEP);
    run(s, 50 * 60);
    s.start({ ...STEP });
    run(s, 10 * 60);
    expect(s.unlocked()).toBe(1);
    s.start({ ...STEP, id: 'next' });
    expect(s.unlocked()).toBe(0);
    expect(s.last()).toBeNull();
    expect(s.elapsed()).toBe(0);
  });

  it('scales every time (test build) and honours per-step times', () => {
    const s = createHintScheduler({ fast: () => false, scale: 0.01 });
    s.start(STEP);
    run(s, 36);
    expect(s.unlocked()).toBe(1);
    const o = createHintScheduler({ fast: () => false });
    o.start({ ...STEP, seconds: [1, 2, 3] });
    run(o, 180);
    expect(o.unlocked()).toBe(3);
  });

  it('does nothing without a step', () => {
    const s = createHintScheduler({ fast: () => false });
    expect(run(s, 100).every((x) => x === null)).toBe(true);
    expect(s.stepId()).toBe('');
  });
});
