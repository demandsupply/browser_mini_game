import { expect, type Page } from '@playwright/test';

export interface TestState {
  screen: string;
  level: number | null;
  lang: 'it' | 'en';
  tick: number;
  tab: string;
  levelState: Record<string, unknown>;
  settings: { reduceGlitch: boolean; music: number; sfx: number; muted: boolean; fastHints: boolean };
}

/** Collects `pageerror` and `console.error` messages. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** Opens the test build and waits until the current scene is ready. */
export async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/${query}`);
  await waitReady(page);
}

interface Api {
  ready(): boolean;
  state(): TestState;
  step(n: number): void;
  hold(a: string[]): void;
  player(): { x: number; y: number; onGround: boolean } | null;
}
interface ApiWindow {
  __STILL_HERE_TEST__?: Api;
}

export async function waitReady(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as ApiWindow).__STILL_HERE_TEST__?.ready() ?? false), {
      timeout: 15000,
    })
    .toBe(true);
}

export function state(page: Page): Promise<TestState> {
  return page.evaluate(() => {
    const api = (window as unknown as ApiWindow).__STILL_HERE_TEST__;
    if (!api) throw new Error('no test api');
    return api.state();
  });
}

export function step(page: Page, n: number): Promise<void> {
  return page.evaluate((k) => {
    (window as unknown as ApiWindow).__STILL_HERE_TEST__?.step(k);
  }, n);
}

export function player(page: Page): Promise<{ x: number; y: number; onGround: boolean } | null> {
  return page.evaluate(() => (window as unknown as ApiWindow).__STILL_HERE_TEST__?.player() ?? null);
}

export function hold(page: Page, actions: string[]): Promise<void> {
  return page.evaluate((a) => {
    (window as unknown as ApiWindow).__STILL_HERE_TEST__?.hold(a);
  }, actions);
}

/** Collects the text of every `console.log` of the page (GDD 9.2 messages). */
export function captureLogs(page: Page): string[] {
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  return logs;
}
