import { describe, expect, it } from 'vitest';
import { createFakeBusNetwork } from '../../services/bus.fake';
import { createFakeClock } from '../../services/clock.fake';
import { createFakeServices, type FakeServices } from '../../services';
import { createPair, type Pair, type PairEvent } from './pair';

function setup() {
  const network = createFakeBusNetwork();
  const clock = createFakeClock(1000);
  const tab = (id: string, role: 'A' | 'B', pip = false) => {
    const svc: FakeServices = createFakeServices({ network, clock, tabId: id });
    const events: PairEvent[] = [];
    const state = { pip, gateOpen: 0, bridgeOut: 0 };
    const pair: Pair = createPair(svc, {
      role,
      hasPip: () => state.pip,
      getState: () => ({ gateOpen: state.gateOpen, bridgeOut: state.bridgeOut }),
    });
    pair.on((e) => events.push(e));
    return { svc, pair, events, state };
  };
  return { network, clock, tab };
}

describe('pair session', () => {
  it('both tabs see each other after start; heartbeats are inactive', () => {
    const { network, tab } = setup();
    const a = tab('a', 'A');
    const b = tab('b', 'B');
    a.pair.start();
    b.pair.start();
    expect(a.pair.peer()).toBe('alive');
    expect(b.pair.peer()).toBe('alive');
    const types = (from: string) => network.log.filter((m) => m.from === from).map((m) => m.type);
    for (const id of ['a', 'b']) {
      expect(types(id)).toEqual(expect.arrayContaining(['hello', 'heartbeat', 'state']));
    }
    for (const m of network.log) if (m.type === 'heartbeat') expect(m.active).toBe(false);
    expect(a.events.some((e) => e.t === 'hello')).toBe(true);
  });

  it('bye: at once without Pip, after the grace with Pip', () => {
    for (const withPip of [false, true]) {
      const { clock, tab } = setup();
      const a = tab('a', 'A');
      const b = tab('b', 'B', withPip);
      a.pair.start();
      b.pair.start();
      b.svc.lifecycle.pageHide();
      b.svc.bus.close();
      if (withPip) {
        expect(a.pair.peer()).toBe('alive');
        clock.advance(2900);
        expect(a.pair.peer()).toBe('alive');
        clock.advance(100);
      }
      expect(a.pair.peer()).toBe('lost');
      expect(a.events.some((e) => e.t === 'peer-lost')).toBe(true);
    }
  });

  it('a reloaded B with Pip cancels the grace', () => {
    const { clock, tab } = setup();
    const a = tab('a', 'A');
    const b1 = tab('b1', 'B', true);
    a.pair.start();
    b1.pair.start();
    b1.svc.lifecycle.pageHide();
    b1.svc.bus.close();
    clock.advance(1000);
    const b2 = tab('b2', 'B', true);
    b2.pair.start();
    clock.advance(5000);
    expect(a.pair.peer()).toBe('alive');
    expect(a.pair.peerId()).toBe('b2');
  });

  it('90 s of silence closes the other tab', () => {
    const { network, clock, tab } = setup();
    const a = tab('a', 'A');
    const b = tab('b', 'B');
    a.pair.start();
    b.pair.start();
    network.disconnect('b');
    clock.advance(89000);
    expect(a.pair.peer()).toBe('alive');
    clock.advance(1000);
    expect(a.pair.peer()).toBe('lost');
  });

  it('the most recent B takes the role and old messages are ignored', () => {
    const { clock, tab } = setup();
    const a = tab('a', 'A');
    const b1 = tab('b1', 'B');
    a.pair.start();
    b1.pair.start();
    clock.advance(500);
    const b2 = tab('b2', 'B');
    b2.pair.start();
    expect(b1.pair.status()).toBe('moved');
    expect(b1.events.some((e) => e.t === 'moved')).toBe(true);
    expect(b2.pair.status()).toBe('active');
    expect(a.pair.peerId()).toBe('b2');
    b1.svc.bus.post({ type: 'pip-ack', from: 'b1' });
    b1.svc.bus.post({ type: 'bye', from: 'b1' });
    expect(a.events.some((e) => e.t === 'ack')).toBe(false);
    expect(a.pair.peer()).toBe('alive');
    const n = b1.svc.network.log.length;
    clock.advance(3000);
    expect(b1.svc.network.log.slice(n).filter((m) => m.from === 'b1' && m.type === 'heartbeat')).toEqual([]);
  });

  it('two simultaneous Bs: the greater tab id stays active', () => {
    const { tab } = setup();
    const b1 = tab('b1', 'B');
    const b2 = tab('b2', 'B');
    b1.pair.start();
    b2.pair.start();
    expect([b1.pair.status(), b2.pair.status()]).toEqual(['moved', 'active']);
  });

  it('transfer, ack, state and completion reach the other tab', () => {
    const { tab } = setup();
    const a = tab('a', 'A');
    const b = tab('b', 'B');
    a.pair.start();
    b.pair.start();
    a.pair.postTransfer(200, 1, -1);
    expect(b.events).toContainEqual({ t: 'transfer', y: 200, vy: 1, facing: -1 });
    b.pair.postAck();
    expect(a.events.some((e) => e.t === 'ack')).toBe(true);
    a.pair.postState(2, 1);
    expect(b.events).toContainEqual({ t: 'state', gateOpen: 2, bridgeOut: 1 });
    b.pair.postComplete();
    expect(a.events.some((e) => e.t === 'complete')).toBe(true);
    b.state.pip = true;
    b.pair.heartbeat();
    expect(a.pair.peerHasPip()).toBe(true);
    expect(a.events.some((e) => e.t === 'peer-pip')).toBe(true);
  });

  it('ignores the main role and the tab of the same role for transfers', () => {
    const { tab } = setup();
    const a = tab('a', 'A');
    const a2 = tab('a2', 'A');
    a.pair.start();
    a2.pair.start();
    a.pair.postState(1, 1);
    expect(a2.events.some((e) => e.t === 'state')).toBe(false);
    a.svc.bus.post({ type: 'hello', role: 'main', from: 'a' });
    a.svc.bus.post({
      type: 'heartbeat',
      role: 'main',
      active: true,
      epoch: 1,
      since: 0,
      hasPip: false,
      from: 'a',
    });
    expect(a2.pair.peer()).toBe('none');
  });

  it('two failed link clicks offer the single tab; a hello in time does not fail', () => {
    const { clock, tab } = setup();
    const a = tab('a', 'A');
    a.pair.start();
    a.pair.linkClicked();
    clock.advance(10000);
    expect(a.pair.singleOffered()).toBe(false);
    a.pair.linkClicked();
    clock.advance(10000);
    expect(a.pair.singleOffered()).toBe(true);

    const s = setup();
    const a2 = s.tab('a', 'A');
    a2.pair.start();
    for (let i = 0; i < 2; i++) {
      a2.pair.linkClicked();
      const b = s.tab(`b${String(i)}`, 'B');
      b.pair.start();
      s.clock.advance(10000);
    }
    expect(a2.pair.singleOffered()).toBe(false);
  });

  it('dispose stops all messages', () => {
    const { network, clock, tab } = setup();
    const a = tab('a', 'A');
    a.pair.start();
    a.pair.dispose();
    const n = network.log.length;
    clock.advance(5000);
    a.svc.lifecycle.pageHide();
    expect(network.log.length).toBe(n);
  });
});
