// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserServices, createTabId } from '.';
import { TABS } from '../config';
import { encodeStorageEnvelope } from '../core/tabs/protocol';
import { createBusService } from './bus.browser';
import { createClockService } from './clock.browser';
import { createConsoleService } from './console.browser';
import { createFaviconService, FAVICON_ID, TRANSPARENT_FAVICON } from './favicon.browser';
import { createLifecycleService } from './lifecycle.browser';
import { createNavigationService } from './navigation.browser';
import { createBrowserStorage } from './storage.browser';
import { createTitleService } from './title.browser';
import { createViewportService } from './viewport.browser';
import { createVisibilityService } from './visibility.browser';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.head.querySelectorAll('link').forEach((l) => {
    l.remove();
  });
});

describe('title', () => {
  it('reads and writes document.title', () => {
    const t = createTitleService();
    t.set('X');
    expect(document.title).toBe('X');
    expect(t.get()).toBe('X');
  });
});

describe('favicon', () => {
  const canvas = (url: string | (() => never)) =>
    ({ toDataURL: typeof url === 'string' ? () => url : url }) as unknown as HTMLCanvasElement;
  it('creates one link and updates it', () => {
    const f = createFaviconService();
    f.set(canvas('data:a'));
    f.set(canvas('data:b'));
    const links = document.head.querySelectorAll('link[rel="icon"]');
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toBe('data:b');
    expect(links[0]?.id).toBe(FAVICON_ID);
  });
  it('null or a failing canvas gives the transparent icon', () => {
    const f = createFaviconService();
    f.set(null);
    expect(document.getElementById(FAVICON_ID)?.getAttribute('href')).toBe(TRANSPARENT_FAVICON);
    f.set(
      canvas(() => {
        throw new Error('tainted');
      }),
    );
    expect(document.getElementById(FAVICON_ID)?.getAttribute('href')).toBe(TRANSPARENT_FAVICON);
  });
});

describe('console', () => {
  it('prints with escaped % and style, installs a hidden global', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const c = createConsoleService();
    c.print({ text: 'a%b', style: 'marco' });
    expect(log.mock.calls[0]?.[0]).toBe('%ca%%b');
    expect(String(log.mock.calls[0]?.[1])).toContain('#7fdbca');
    const api = {};
    c.installGlobal('pip', api);
    c.installGlobal('pip', api);
    const w = window as unknown as Record<string, unknown>;
    expect(w.pip).toBe(api);
    expect(Object.keys(window)).not.toContain('pip');
  });
});

describe('storage', () => {
  it('works with the real jsdom storage', () => {
    const s = createBrowserStorage('local');
    expect(s.available).toBe(true);
    expect(s.set('k', 'v')).toBe(true);
    expect(s.get('k')).toBe('v');
    s.remove('k');
    expect(s.get('k')).toBeNull();
  });
  it('is unavailable when the property getter throws', () => {
    const win = {
      get localStorage(): Storage {
        throw new DOMException('no', 'SecurityError');
      },
    } as unknown as Window;
    const s = createBrowserStorage('local', { window: win });
    expect(s.available).toBe(false);
    expect(s.get('k')).toBeNull();
    expect(s.set('k', 'v')).toBe(false);
    expect(() => {
      s.remove('k');
    }).not.toThrow();
  });
  it('is unavailable when the probe write fails', () => {
    const bad = {
      setItem: () => {
        throw new Error('quota');
      },
    } as unknown as Storage;
    expect(createBrowserStorage('session', { window: { sessionStorage: bad } as Window }).available).toBe(
      false,
    );
  });
  it('set returns false when a later write throws; get and remove never throw', () => {
    let fail = false;
    const store = {
      setItem: () => {
        if (fail) throw new Error('quota');
      },
      removeItem: () => {
        if (fail) throw new Error('x');
      },
      getItem: () => {
        if (fail) throw new Error('x');
        return null;
      },
    } as unknown as Storage;
    const s = createBrowserStorage('local', { window: { localStorage: store } as Window });
    expect(s.available).toBe(true);
    fail = true;
    expect(s.set('k', 'v')).toBe(false);
    expect(s.get('k')).toBeNull();
    expect(() => {
      s.remove('k');
    }).not.toThrow();
  });
});

describe('navigation', () => {
  const perf = (entries: unknown[]) => ({ getEntriesByType: () => entries }) as unknown as Performance;
  it('reads and validates the navigation type', () => {
    expect(createNavigationService({ performance: perf([{ type: 'reload' }]) }).navType()).toBe('reload');
    expect(createNavigationService({ performance: perf([]) }).navType()).toBeNull();
    expect(createNavigationService({ performance: perf([{ type: 'weird' }]) }).navType()).toBeNull();
    expect(createNavigationService({ performance: {} }).navType()).toBeNull();
    const throwing = {
      getEntriesByType: () => {
        throw new Error('x');
      },
    } as unknown as Performance;
    expect(createNavigationService({ performance: throwing }).navType()).toBeNull();
  });
  it('replaces params keeping path and hash', () => {
    history.replaceState(null, '', '/?level=3&seed=1#x');
    const n = createNavigationService();
    expect(n.params().get('level')).toBe('3');
    n.replaceParams(new URLSearchParams('a=1'));
    expect(location.search).toBe('?a=1');
    expect(location.hash).toBe('#x');
    n.replaceParams(new URLSearchParams());
    expect(location.search).toBe('');
    expect(n.href()).toContain('#x');
  });
  it('reload and framing', () => {
    const reload = vi.fn();
    const loc = { reload } as unknown as Location;
    const n = createNavigationService({ location: loc });
    n.reload();
    expect(reload).toHaveBeenCalled();
    expect(createNavigationService().isFramed()).toBe(false);
    expect(
      createNavigationService({
        window: { top: {}, self: {} } as unknown as Window,
        location: loc,
      }).isFramed(),
    ).toBe(true);
    const thrower = {
      get top(): Window {
        throw new Error('cross-origin');
      },
      self: {},
    } as unknown as Window;
    expect(createNavigationService({ window: thrower, location: loc }).isFramed()).toBe(true);
  });
});

describe('bus', () => {
  const hello = { type: 'ping', nonce: 'n', from: 'other' } as const;
  const storageEvent = (value: string | null, key: string = TABS.busKey) =>
    new StorageEvent('storage', { key, newValue: value });

  it('falls back to storage when BroadcastChannel is missing', () => {
    const bus = createBusService('me', { BroadcastChannel: undefined });
    expect(bus.transport).toBe('storage');
    bus.post({ type: 'bye', from: 'me' });
    const stored = JSON.parse(localStorage.getItem(TABS.busKey) ?? 'null') as Record<string, unknown>;
    expect(typeof stored.id).toBe('string');
    expect(typeof stored.t).toBe('number');
    bus.close();
  });

  it('receives valid foreign messages once and ignores junk', () => {
    const bus = createBusService('me', { BroadcastChannel: undefined });
    const got: string[] = [];
    bus.subscribe((m) => got.push(m.type));
    const env = encodeStorageEnvelope({ id: 'o:1', t: 1, msg: hello });
    window.dispatchEvent(storageEvent(env));
    window.dispatchEvent(storageEvent(env));
    window.dispatchEvent(
      storageEvent(encodeStorageEnvelope({ id: 'o:2', t: 1, msg: { ...hello, from: 'me' } })),
    );
    window.dispatchEvent(storageEvent('{bad'));
    window.dispatchEvent(storageEvent(env, 'other-key'));
    expect(got).toEqual(['ping']);
    bus.close();
    window.dispatchEvent(storageEvent(encodeStorageEnvelope({ id: 'o:3', t: 1, msg: hello })));
    bus.post({ type: 'bye', from: 'me' });
    expect(got).toEqual(['ping']);
  });

  it('forgets old ids after the window of seen ids', () => {
    const bus = createBusService('me', { BroadcastChannel: undefined });
    let n = 0;
    bus.subscribe(() => n++);
    for (let i = 0; i < TABS.seenIds + 2; i++) {
      window.dispatchEvent(storageEvent(encodeStorageEnvelope({ id: `o:${String(i)}`, t: 1, msg: hello })));
    }
    window.dispatchEvent(storageEvent(encodeStorageEnvelope({ id: 'o:0', t: 1, msg: hello })));
    expect(n).toBe(TABS.seenIds + 3);
    bus.close();
  });

  it('uses BroadcastChannel when available and drops invalid messages', () => {
    class FakeBC {
      static last: FakeBC | null = null;
      onmessage: ((e: MessageEvent) => void) | null = null;
      sent: unknown[] = [];
      closed = false;
      constructor(public name: string) {
        FakeBC.last = this;
      }
      postMessage(m: unknown): void {
        this.sent.push(m);
      }
      close(): void {
        this.closed = true;
      }
    }
    const bus = createBusService('me', { BroadcastChannel: FakeBC as unknown as typeof BroadcastChannel });
    expect(bus.transport).toBe('broadcast');
    const got: string[] = [];
    bus.subscribe((m) => got.push(m.type));
    const ch = FakeBC.last;
    ch?.onmessage?.({ data: { type: 'nope', from: 'o' } } as MessageEvent);
    ch?.onmessage?.({ data: hello } as MessageEvent);
    expect(got).toEqual(['ping']);
    bus.post({ type: 'bye', from: 'me' });
    expect(ch?.sent).toHaveLength(1);
    bus.close();
    bus.close();
    expect(ch?.closed).toBe(true);
  });

  it('is a no-op without BroadcastChannel or storage', () => {
    const bus = createBusService('me', { BroadcastChannel: undefined, storage: null });
    expect(bus.transport).toBe('none');
    expect(() => {
      bus.post({ type: 'bye', from: 'me' });
    }).not.toThrow();
  });

  it('survives a failing storage', () => {
    const bad = {
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    } as unknown as Storage;
    expect(createBusService('me', { BroadcastChannel: undefined, storage: bad }).transport).toBe('none');
  });
});

describe('visibility, lifecycle, viewport, clock', () => {
  const setVisibility = (v: 'hidden' | 'visible') => {
    Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('visibility follows visibilitychange', () => {
    const v = createVisibilityService();
    const seen: boolean[] = [];
    const off = v.onChange((h) => seen.push(h));
    setVisibility('hidden');
    expect(v.isHidden()).toBe(true);
    setVisibility('visible');
    off();
    setVisibility('hidden');
    expect(seen).toEqual([true, false]);
    setVisibility('visible');
  });

  it('lifecycle reports page hide and user looks', () => {
    const l = createLifecycleService();
    const hide = vi.fn();
    const look = vi.fn();
    const offHide = l.onPageHide(hide);
    const offLook = l.onUserLook(look);
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('pointerdown'));
    document.dispatchEvent(new KeyboardEvent('keydown'));
    setVisibility('hidden');
    setVisibility('visible');
    expect(hide).toHaveBeenCalledTimes(1);
    expect(look).toHaveBeenCalledTimes(4);
    offHide();
    offLook();
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('focus'));
    expect(hide).toHaveBeenCalledTimes(1);
    expect(look).toHaveBeenCalledTimes(4);
  });

  it('viewport debounces resize and reports sizes', () => {
    vi.useFakeTimers();
    const v = createViewportService({ clock: createClockService() });
    const seen: unknown[] = [];
    const off = v.onResize((s) => seen.push(s));
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(150);
    expect(seen).toHaveLength(1);
    window.dispatchEvent(new Event('resize'));
    off();
    vi.advanceTimersByTime(150);
    expect(seen).toHaveLength(1);
    expect(v.size()).toEqual({ w: window.innerWidth, h: window.innerHeight });
    expect(typeof v.screenAvail().w).toBe('number');
    expect(v.isFullscreen()).toBe(false);
  });

  it('clock after/every can be cancelled', () => {
    vi.useFakeTimers();
    const c = createClockService();
    const a = vi.fn();
    const e = vi.fn();
    c.after(10, a);
    const off = c.every(10, e);
    c.after(5, a)();
    vi.advanceTimersByTime(35);
    off();
    vi.advanceTimersByTime(30);
    expect(a).toHaveBeenCalledTimes(1);
    expect(e).toHaveBeenCalledTimes(3);
    expect(typeof c.now()).toBe('number');
  });
});

describe('createBrowserServices', () => {
  it('has every service and a 16 hex char tab id', () => {
    const s = createBrowserServices();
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
    expect(s.bus.tabId).toMatch(/^[0-9a-f]{16}$/);
    expect(createTabId()).toMatch(/^[0-9a-f]{16}$/);
    s.bus.close();
  });
});
