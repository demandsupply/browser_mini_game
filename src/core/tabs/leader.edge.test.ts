import { describe, expect, it } from 'vitest';
import { TABS } from '../../config';
import { createFakeBusNetwork } from '../../services/bus.fake';
import { createFakeClock } from '../../services/clock.fake';
import { createFakeServices } from '../../services';
import { createLeader, type Leader } from './leader';

interface T {
  leader: Leader;
}

function setup(ids: string[]) {
  const network = createFakeBusNetwork();
  const clock = createFakeClock();
  const tabs = ids.map((tabId) => {
    const s = createFakeServices({ tabId, network, clock });
    return { s, leader: createLeader({ bus: s.bus, clock, lifecycle: s.lifecycle }) };
  });
  return { network, clock, tabs };
}

describe('leader edge cases (GDD 7.4)', () => {
  it('config: duplicate window is 1.5 s and heartbeat 1 s', () => {
    expect(TABS.duplicateWindowMs).toBe(1500);
    expect(TABS.heartbeatMs).toBe(1000);
  });

  it('a duplicate opened 1 s after the first is caught before its own probe ends', () => {
    const { clock, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [T, T];
    a.leader.start();
    clock.advance(1000);
    expect(a.leader.state()).toBe('probing');
    b.leader.start();
    // a is still probing, so it cannot answer as active: both are probing
    clock.advance(499);
    expect(a.leader.state()).toBe('probing');
    expect(b.leader.state()).toBe('probing');
    clock.advance(1);
    expect(a.leader.state()).toBe('active');
    // b's probe ends 1000 ms later; a's heartbeat arrives first and demotes it
    clock.advance(1000);
    expect(b.leader.state()).toBe('duplicate');
    expect(a.leader.state()).toBe('active');
  });

  it('three tabs started together: exactly one stays active, the smallest id', () => {
    const { clock, tabs } = setup(['c', 'a', 'b']);
    for (const t of tabs) t.leader.start();
    clock.advance(5000);
    const states = tabs.map((t) => t.leader.state());
    expect(states).toEqual(['duplicate', 'active', 'duplicate']);
  });

  it('a duplicate tab never sends heartbeats and claimHere on an active tab is a no-op', () => {
    const { clock, network, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [T, T];
    a.leader.start();
    clock.advance(3000);
    b.leader.start();
    clock.advance(5000);
    expect(network.log.filter((m) => m.type === 'heartbeat' && m.from === 'b')).toHaveLength(0);
    const n = network.log.length;
    a.leader.claimHere();
    expect(network.log.length).toBe(n);
    expect(a.leader.state()).toBe('active');
  });

  it('a disposed leader stops beating and ignores later messages', () => {
    const { clock, network, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [T, T];
    a.leader.start();
    clock.advance(3000);
    a.leader.dispose();
    const beats = network.log.filter((m) => m.type === 'heartbeat' && m.from === 'a').length;
    clock.advance(5000);
    expect(network.log.filter((m) => m.type === 'heartbeat' && m.from === 'a')).toHaveLength(beats);
    b.leader.start();
    clock.advance(3000);
    expect(b.leader.state()).toBe('active');
    expect(a.leader.state()).toBe('active');
  });

  it('after "play here" the moved tab can take the lead back and the other is moved', () => {
    const { clock, tabs } = setup(['a', 'b']);
    const [a, b] = tabs as unknown as [T, T];
    a.leader.start();
    clock.advance(3000);
    b.leader.start();
    b.leader.claimHere();
    expect(a.leader.state()).toBe('moved');
    a.leader.claimHere();
    expect(a.leader.state()).toBe('active');
    expect(b.leader.state()).toBe('moved');
    clock.advance(10000);
    expect([a.leader.state(), b.leader.state()]).toEqual(['active', 'moved']);
  });
});
