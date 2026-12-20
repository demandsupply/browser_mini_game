import { describe, expect, it } from 'vitest';
import { createFakeServices } from '.';
import { createFakeBusNetwork } from './bus.fake';
import { createFakeClock } from './clock.fake';
import { createFakeStorage } from './storage.fake';

describe('fake services', () => {
  it('has every key of Services', () => {
    const s = createFakeServices();
    for (const k of [
      'title',
      'favicon',
      'console',
      'local',
      'session',
      'bus',
      'visibility',
      'viewport',
      'nav',
      'lifecycle',
      'clock',
    ]) {
      expect(s).toHaveProperty(k);
    }
  });

  it('shares local storage between tabs but not session', () => {
    const local = createFakeStorage();
    const network = createFakeBusNetwork();
    const a = createFakeServices({ local, network });
    const b = createFakeServices({ local, network });
    a.local.set('k', 'v');
    a.session.set('s', '1');
    expect(b.local.get('k')).toBe('v');
    expect(b.session.get('s')).toBeNull();
  });

  it('navigation: params are updated and copied', () => {
    const s = createFakeServices({ params: 'a=1' });
    s.nav.replaceParams(new URLSearchParams('b=2'));
    expect(s.nav.params().get('b')).toBe('2');
    s.nav.params().set('x', '1');
    expect(s.nav.params().has('x')).toBe(false);
    s.nav.setNavType('reload');
    s.nav.reload();
    s.nav.setFramed(true);
    expect([s.nav.navType(), s.nav.reloads, s.nav.isFramed(), s.nav.href()]).toEqual([
      'reload',
      1,
      true,
      'http://localhost/?b=2',
    ]);
  });

  it('viewport resize notifies and can be unsubscribed', () => {
    const s = createFakeServices();
    const seen: number[] = [];
    const off = s.viewport.onResize((v) => seen.push(v.w));
    s.viewport.resize(800, 600);
    off();
    s.viewport.resize(900, 600);
    s.viewport.setFullscreen(true);
    s.viewport.setScreenAvail(1, 2);
    expect(seen).toEqual([800]);
    expect(s.viewport.isFullscreen()).toBe(true);
    expect(s.viewport.screenAvail()).toEqual({ w: 1, h: 2 });
  });

  it('title, favicon and console record what they receive', () => {
    const s = createFakeServices();
    s.title.set('x');
    s.favicon.set(null);
    s.console.print({ text: 't', style: 'pip' });
    s.console.installGlobal('pip', {});
    expect([
      s.title.get(),
      s.title.history,
      s.favicon.last,
      s.console.printed.length,
      s.console.globals.size,
    ]).toEqual(['x', ['x'], null, 1, 1]);
  });
});

describe('fake clock', () => {
  it('fires timers in order, repeats, and cancels', () => {
    const c = createFakeClock();
    const out: string[] = [];
    c.after(30, () => out.push('a30'));
    c.after(10, () => out.push('a10'));
    const off = c.every(10, () => out.push(`e${String(c.now())}`));
    c.advance(25);
    off();
    c.advance(10);
    expect(out).toEqual(['a10', 'e10', 'e20', 'a30']);
    c.set(500);
    expect(c.now()).toBe(500);
  });
});

describe('fake bus network', () => {
  it('delivers to others, not to the sender, FIFO and non-reentrant, honouring filter/disconnect', () => {
    const net = createFakeBusNetwork();
    const a = net.createBus('a');
    const b = net.createBus('b');
    const order: string[] = [];
    a.subscribe((m) => order.push(`a<${m.type}`));
    b.subscribe((m) => {
      order.push(`b<${m.type}`);
      if (m.type === 'hidden') b.post({ type: 'visible', from: 'b' });
    });
    a.post({ type: 'hidden', from: 'a' });
    a.post({ type: 'bye', from: 'a' });
    expect(order).toEqual(['b<hidden', 'a<visible', 'b<bye']);
    net.setFilter((m) => m.type !== 'bye');
    a.post({ type: 'bye', from: 'a' });
    net.setFilter(null);
    net.disconnect('b');
    a.post({ type: 'hidden', from: 'a' });
    net.reconnect('b');
    b.close();
    a.post({ type: 'hidden', from: 'a' });
    expect(order).toHaveLength(3);
    expect(net.log).toHaveLength(6);
  });
});
