import type { NavType, Services } from './types';
import { createFakeStorage, type FakeKeyValueStore } from './storage.fake';
import { createFakeClock, type FakeClock } from './clock.fake';
import { createFakeBusNetwork, type FakeBus, type FakeBusNetwork } from './bus.fake';
import { createFakeTitle, type FakeTitle } from './title.fake';
import { createFakeFavicon, type FakeFavicon } from './favicon.fake';
import { createFakeConsole, type FakeConsole } from './console.fake';
import { createFakeVisibility, type FakeVisibility } from './visibility.fake';
import { createFakeViewport, type FakeViewport } from './viewport.fake';
import { createFakeNavigation, type FakeNavigation } from './navigation.fake';
import { createFakeLifecycle, type FakeLifecycle } from './lifecycle.fake';
import { createTitleService } from './title.browser';
import { createFaviconService } from './favicon.browser';
import { createConsoleService } from './console.browser';
import { createBrowserStorage } from './storage.browser';
import { createBusService } from './bus.browser';
import { createVisibilityService } from './visibility.browser';
import { createViewportService } from './viewport.browser';
import { createNavigationService } from './navigation.browser';
import { createLifecycleService } from './lifecycle.browser';
import { createClockService } from './clock.browser';

export type { Services } from './types';

/** 16 hex characters from `crypto.getRandomValues` (randomUUID needs a secure context). */
export function createTabId(c: Pick<Crypto, 'getRandomValues'> = globalThis.crypto): string {
  const bytes = c.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createBrowserServices(): Services {
  const clock = createClockService();
  return {
    title: createTitleService(),
    favicon: createFaviconService(),
    console: createConsoleService(),
    local: createBrowserStorage('local'),
    session: createBrowserStorage('session'),
    bus: createBusService(createTabId()),
    visibility: createVisibilityService(),
    viewport: createViewportService({ clock }),
    nav: createNavigationService(),
    lifecycle: createLifecycleService(),
    clock,
  };
}

export interface FakeServicesOptions {
  tabId?: string;
  network?: FakeBusNetwork;
  clock?: FakeClock;
  local?: FakeKeyValueStore;
  hidden?: boolean;
  size?: { w: number; h: number };
  navType?: NavType | null;
  params?: string;
}

export interface FakeServices extends Services {
  title: FakeTitle;
  favicon: FakeFavicon;
  console: FakeConsole;
  local: FakeKeyValueStore;
  session: FakeKeyValueStore;
  bus: FakeBus;
  visibility: FakeVisibility;
  viewport: FakeViewport;
  nav: FakeNavigation;
  lifecycle: FakeLifecycle;
  clock: FakeClock;
  network: FakeBusNetwork;
}

let fakeCounter = 0;

/** Fake services for one "tab". Tabs share `network`, `clock` and `local`; `session` is always separate. */
export function createFakeServices(opts: FakeServicesOptions = {}): FakeServices {
  const network = opts.network ?? createFakeBusNetwork();
  const tabId = opts.tabId ?? `fake-tab-${String(++fakeCounter)}`;
  return {
    title: createFakeTitle(),
    favicon: createFakeFavicon(),
    console: createFakeConsole(),
    local: opts.local ?? createFakeStorage(),
    session: createFakeStorage(),
    bus: network.createBus(tabId),
    visibility: createFakeVisibility(opts.hidden ?? false),
    viewport: createFakeViewport(opts.size),
    nav: createFakeNavigation({
      ...(opts.navType !== undefined ? { navType: opts.navType } : {}),
      ...(opts.params !== undefined ? { params: opts.params } : {}),
    }),
    lifecycle: createFakeLifecycle(),
    clock: opts.clock ?? createFakeClock(),
    network,
  };
}
