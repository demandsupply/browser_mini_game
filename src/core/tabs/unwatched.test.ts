import { describe, expect, it } from 'vitest';
import { createFakeClock } from '../../services/clock.fake';
import { createUnwatched } from './unwatched';

describe('unwatched time', () => {
  it('manual: only ticks count', () => {
    const clock = createFakeClock();
    const u = createUnwatched({ clock, manual: true });
    expect(u.setWatched(false)).toBe(0);
    clock.advance(5000);
    expect([u.tick(), u.tick(), u.tick()]).toEqual([1, 1, 1]);
    expect(u.setWatched(true)).toBe(0);
  });

  it('real: time on return, capped at 600', () => {
    const clock = createFakeClock();
    const u = createUnwatched({ clock, manual: false });
    u.setWatched(false);
    clock.advance(4000);
    expect(u.setWatched(true)).toBe(240);
    u.setWatched(false);
    clock.advance(20000);
    expect(u.setWatched(true)).toBe(600);
  });

  it('real: no double counting between ticks and the return', () => {
    const clock = createFakeClock();
    const u = createUnwatched({ clock, manual: false });
    u.setWatched(false);
    clock.advance(1000);
    expect(u.tick()).toBe(60);
    expect(u.tick()).toBe(0);
    expect(u.setWatched(true)).toBe(0);
  });

  it('watched: tick is always 0 and repeated states do nothing', () => {
    const clock = createFakeClock();
    const u = createUnwatched({ clock, manual: false });
    clock.advance(3000);
    expect(u.tick()).toBe(0);
    expect(u.setWatched(true)).toBe(0);
    expect(u.isWatched()).toBe(true);
    u.setWatched(false);
    expect(u.setWatched(false)).toBe(0);
    expect(u.isWatched()).toBe(false);
  });
});
