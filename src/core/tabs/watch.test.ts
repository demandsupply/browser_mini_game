import { describe, expect, it } from 'vitest';
import { createFakeBusNetwork } from '../../services/bus.fake';
import { createFakeServices } from '../../services';
import { createWatch } from './watch';

function pair() {
  const network = createFakeBusNetwork();
  const mk = (tabId: string) => {
    const s = createFakeServices({ tabId, network });
    const watch = createWatch({
      bus: s.bus,
      visibility: s.visibility,
      lifecycle: s.lifecycle,
      clock: s.clock,
    });
    return { s, watch };
  };
  return { network, a: mk('a'), b: mk('b') };
}

describe('watch', () => {
  it('a visible new tab is watched and announces itself', () => {
    const network = createFakeBusNetwork();
    const s = createFakeServices({ tabId: 'a', network });
    const watch = createWatch({
      bus: s.bus,
      visibility: s.visibility,
      lifecycle: s.lifecycle,
      clock: s.clock,
    });
    expect(watch.isWatched()).toBe(true);
    expect(network.log.filter((m) => m.type === 'looking' && m.from === 'a')).toHaveLength(1);
  });

  it('hidden means unwatched; visible again means watched', () => {
    const { network, a } = pair();
    a.s.visibility.setHidden(true);
    expect(a.watch.isWatched()).toBe(false);
    expect(network.log.some((m) => m.type === 'hidden')).toBe(true);
    a.s.visibility.setHidden(false);
    expect(a.watch.isWatched()).toBe(true);
    expect(network.log.some((m) => m.type === 'visible')).toBe(true);
  });

  it('a more recent look in another tab unwatches this one, and own interaction restores it', () => {
    const { a, b } = pair();
    expect(a.watch.isWatched()).toBe(false);
    expect(b.watch.isWatched()).toBe(true);
    a.s.lifecycle.look();
    expect(a.watch.isWatched()).toBe(true);
    expect(b.watch.isWatched()).toBe(false);
    b.s.lifecycle.look();
    expect([a.watch.isWatched(), b.watch.isWatched()]).toEqual([false, true]);
  });

  it('repeated looks send a single message', () => {
    const { network, a } = pair();
    const before = network.log.filter((m) => m.type === 'looking' && m.from === 'a').length;
    a.s.lifecycle.look();
    a.s.lifecycle.look();
    const after = network.log.filter((m) => m.type === 'looking' && m.from === 'a').length;
    expect(after - before).toBeLessThanOrEqual(1);
    a.s.lifecycle.look();
    expect(network.log.filter((m) => m.type === 'looking' && m.from === 'a').length).toBe(after);
  });

  it('hidden wins over an own look', () => {
    const { a } = pair();
    a.s.visibility.setHidden(true);
    a.s.lifecycle.look();
    expect(a.watch.isWatched()).toBe(false);
  });

  it('onChange fires only on real changes; dispose detaches', () => {
    const { a, b } = pair();
    const seen: boolean[] = [];
    a.watch.onChange((w) => seen.push(w));
    a.s.lifecycle.look();
    a.s.lifecycle.look();
    b.s.lifecycle.look();
    expect(seen).toEqual([true, false]);
    a.watch.dispose();
    b.s.lifecycle.look();
    a.s.lifecycle.look();
    expect(seen).toEqual([true, false]);
  });
});
