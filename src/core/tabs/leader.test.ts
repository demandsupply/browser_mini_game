import { describe, expect, it } from 'vitest';
import { createFakeBusNetwork } from '../../services/bus.fake';
import { createFakeClock } from '../../services/clock.fake';
import { createFakeServices, type FakeServices } from '../../services';
import { createLeader, type Leader } from './leader';

function setup(ids: string[]) {
  const network = createFakeBusNetwork();
  const clock = createFakeClock();
  const tabs = ids.map((tabId) => {
    const s = createFakeServices({ tabId, network, clock });
    const leader = createLeader({ bus: s.bus, clock, lifecycle: s.lifecycle });
    return { s, leader };
  });
  return { network, clock, tabs };
}
const heartbeats = (log: { type: string; from: string }[], from: string) =>
  log.filter((m) => m.type === 'heartbeat' && m.from === from).length;

describe('leader', () => {
  it('a single tab probes for 1500 ms then becomes active and beats every second', () => {
    const { clock, network, tabs } = setup(['a']);
    const [a] = tabs as unknown as [{ s: FakeServices; leader: Leader }];
    a.leader.start();
    clock.advance(1499);
    expect(a.leader.state()).toBe('probing');
    clock.advance(1);
    expect(a.leader.state()).toBe('active');
    expect(heartbeats(network.log, 'a')).toBe(1);
    clock.advance(2000);
    expect(heartbeats(network.log, 'a')).toBe(3);
  });

  it('a second tab becomes duplicate straight away via the hello reply', () => {
    const { clock, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [{ leader: Leader }, { leader: Leader }];
    a.leader.start();
    clock.advance(5000);
    b.leader.start();
    expect(b.leader.state()).toBe('duplicate');
    expect(b.leader.isPaused()).toBe(true);
    clock.advance(5000);
    expect(a.leader.state()).toBe('active');
  });

  it('detects the duplicate from a periodic heartbeat when hello is dropped', () => {
    const { clock, network, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [{ leader: Leader }, { leader: Leader }];
    network.setFilter((m) => m.type !== 'hello');
    a.leader.start();
    clock.advance(5200);
    b.leader.start();
    expect(b.leader.state()).toBe('probing');
    clock.advance(300);
    expect(b.leader.state()).toBe('duplicate');
  });

  it('resolves two active tabs by priority after a partition', () => {
    const { clock, network, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [{ leader: Leader }, { leader: Leader }];
    network.disconnect('b');
    a.leader.start();
    b.leader.start();
    clock.advance(1600);
    expect(b.leader.state()).toBe('active');
    network.reconnect('b');
    clock.advance(1000);
    expect([a.leader.state(), b.leader.state()]).toEqual(['active', 'duplicate']);
  });

  it('simultaneous start: the smaller tab id wins', () => {
    const { clock, tabs } = setup(['b', 'a']);
    for (const t of tabs) t.leader.start();
    clock.advance(3000);
    const [b, a] = tabs as unknown as [{ leader: Leader }, { leader: Leader }];
    expect(a.leader.state()).toBe('active');
    expect(b.leader.state()).toBe('duplicate');
  });

  it('"play here" moves the active tab', () => {
    const { clock, network, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [{ leader: Leader }, { leader: Leader }];
    a.leader.start();
    clock.advance(3000);
    b.leader.start();
    b.leader.claimHere();
    expect(b.leader.state()).toBe('active');
    expect(a.leader.state()).toBe('moved');
    const before = heartbeats(network.log, 'a');
    clock.advance(5000);
    expect(heartbeats(network.log, 'a')).toBe(before);
    expect(b.leader.state()).toBe('active');
  });

  it('three tabs: claims pass the lead around', () => {
    const { clock, tabs } = setup(['a', 'b', 'c']);
    const [a, b, c] = tabs as unknown as [{ leader: Leader }, { leader: Leader }, { leader: Leader }];
    a.leader.start();
    clock.advance(3000);
    b.leader.start();
    c.leader.start();
    expect([b.leader.state(), c.leader.state()]).toEqual(['duplicate', 'duplicate']);
    c.leader.claimHere();
    expect([a.leader.state(), b.leader.state(), c.leader.state()]).toEqual(['moved', 'moved', 'active']);
    a.leader.claimHere();
    expect([a.leader.state(), b.leader.state(), c.leader.state()]).toEqual(['active', 'moved', 'moved']);
    clock.advance(5000);
    expect([a.leader.state(), b.leader.state(), c.leader.state()]).toEqual(['active', 'moved', 'moved']);
  });

  it('a late heartbeat with an old epoch does not pause the claiming tab', () => {
    const { clock, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [
      { s: FakeServices; leader: Leader },
      { s: FakeServices; leader: Leader },
    ];
    a.leader.start();
    clock.advance(3000);
    b.leader.start();
    b.leader.claimHere();
    a.s.bus.post({
      type: 'heartbeat',
      role: 'main',
      active: true,
      epoch: 0,
      since: 0,
      hasPip: false,
      from: 'a',
    });
    expect(b.leader.state()).toBe('active');
  });

  it('setExclusive(false) keeps the tab active and ignores claims', () => {
    const { clock, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [
      { s: FakeServices; leader: Leader },
      { s: FakeServices; leader: Leader },
    ];
    a.leader.start();
    clock.advance(3000);
    b.leader.start();
    expect(b.leader.state()).toBe('duplicate');
    b.leader.setExclusive(false);
    expect(b.leader.state()).toBe('active');
    a.leader.claimHere();
    a.s.bus.post({ type: 'claim', epoch: 5, from: 'a' });
    expect(b.leader.state()).toBe('active');
    b.leader.setExclusive(true);
    a.s.bus.post({ type: 'claim', epoch: 6, from: 'a' });
    expect(b.leader.state()).toBe('moved');
  });

  it('sends bye on page hide and nothing after dispose', () => {
    const { clock, network, tabs } = setup(['a']);
    const [a] = tabs as unknown as [{ s: FakeServices; leader: Leader }];
    a.leader.start();
    clock.advance(1500);
    a.s.lifecycle.pageHide();
    expect(network.log.some((m) => m.type === 'bye')).toBe(true);
    a.leader.dispose();
    const n = network.log.length;
    clock.advance(10000);
    a.s.lifecycle.pageHide();
    expect(network.log.length).toBe(n);
  });

  it('onChange reports state changes and can be unsubscribed', () => {
    const { clock, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [{ leader: Leader }, { leader: Leader }];
    const seen: string[] = [];
    const off = a.leader.onChange((s) => seen.push(s));
    a.leader.start();
    clock.advance(1500);
    b.leader.start();
    b.leader.claimHere();
    expect(seen).toEqual(['active', 'moved']);
    off();
    a.leader.claimHere();
    expect(seen).toEqual(['active', 'moved']);
  });
});
