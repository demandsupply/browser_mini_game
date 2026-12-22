import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { collectErrors, open, state, step, waitReady } from './helpers/app';
import { it, printed } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';

interface Player {
  x: number;
  y: number;
  onGround: boolean;
}
interface L6 {
  role: 'A' | 'B';
  phase: string;
  status: string;
  pipIn: 'A' | 'B';
  pipHere: boolean;
  peer: string;
  watched: boolean;
  single?: boolean;
}

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
const l6 = (page: Page): Promise<L6> => ev<L6>(page, `${api}.entity('level6')`);
const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
const hold = (page: Page, a: string): Promise<void> => ev(page, `${api}.hold(['${a}'])`);
const release = (page: Page): Promise<void> => ev(page, `${api}.release()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });

/** "Looking" at a tab: it comes to the front and the player clicks its canvas. */
async function look(page: Page, other: Page): Promise<void> {
  await page.bringToFront();
  await page.getByTestId('canvas-host').click({ position: { x: 20, y: 20 } });
  await expect.poll(async () => (await l6(page)).watched).toBe(true);
  await expect.poll(async () => (await l6(other)).watched).toBe(false);
}

/** Steps in small batches (closing dialogues) until `cond`. */
async function until(page: Page, cond: () => Promise<boolean>, n = 4, max = 1600): Promise<void> {
  for (let i = 0; i < max; i += n) {
    await skip(page);
    await step(page, n);
    if (await cond()) return;
  }
  throw new Error('condition not reached');
}

async function walkTo(page: Page, dir: string, cond: (p: Player) => boolean): Promise<void> {
  await hold(page, dir);
  await until(page, async () => cond(await player(page)));
  await release(page);
}

/** Opens tab A, goes to the gate, clicks the link and returns both tabs. */
async function openBoth(context: BrowserContext, logs?: string[]): Promise<{ a: Page; b: Page }> {
  const a = await context.newPage();
  const tap = (p: Page): void => {
    p.on('console', (m) => {
      if (m.type() === 'log') logs?.push(m.text());
    });
  };
  tap(a);
  context.on('page', tap);
  await open(a, `?level=6&${QUERY}`);
  await step(a, 100);
  await walkTo(a, 'right', (p) => p.x >= 24 * 16 - 14);
  await shot(a, 'l6-a-gate');
  const [b] = await Promise.all([context.waitForEvent('page'), a.getByTestId('l6-link').click()]);
  await waitReady(b);
  await expect.poll(async () => (await l6(a)).peer).toBe('alive');
  return { a, b };
}

test('level 6: two tabs, gate, transfer, bridge, door and level 7', async ({ context }) => {
  const logs: string[] = [];
  const { a, b } = await openBoth(context, logs);
  // GDD 9.2: the first message from the other tab prints console.l06.
  await expect
    .poll(async () => {
      await step(a, 2);
      await step(b, 2);
      return printed(logs, it, 'console.l06');
    })
    .toBe(true);
  const errors = collectErrors(b);
  expect(new URL(b.url()).searchParams.get('scheda')).toBe('2');
  expect((await l6(b)).role).toBe('B');
  await expect(b.getByTestId('l6-text')).toContainText(it('l06.b.empty'));
  // Look at B: A is not watched and its gate rises.
  await look(b, a);
  await step(a, 300);
  expect(await entity<{ open: boolean }>(a, 'gate')).toMatchObject({ open: true });
  // Back in A: the gate is open, Pip goes through the right edge.
  await look(a, b);
  await step(a, 2);
  await skip(a);
  await hold(a, 'right');
  await until(a, async () => !(await l6(a)).pipHere, 2);
  await release(a);
  await expect.poll(async () => (await l6(a)).pipIn).toBe('B');
  await step(a, 2);
  await expect(a.getByTestId('l6-text')).toContainText(it('l06.left_a'));
  await shot(a, 'l6-a-left');
  // B receives Pip; the bridge is pulled back until B is looked at and A is not.
  await look(b, a);
  await expect.poll(async () => (await l6(b)).pipHere).toBe(true);
  await step(b, 5);
  await skip(b);
  expect(await entity<{ tiles: number }>(b, 'bridge')).toMatchObject({ tiles: 0 });
  await look(a, b);
  await step(b, 200);
  expect(await entity<{ full: boolean }>(b, 'bridge')).toMatchObject({ full: true });
  await look(b, a);
  await step(b, 5);
  await skip(b);
  await walkTo(b, 'right', (p) => p.x >= 12 * 16);
  await shot(b, 'l6-b-bridge');
  await walkTo(b, 'right', (p) => p.x >= 28 * 16 - 6);
  await step(b, 15);
  await hold(b, 'interact');
  await step(b, 1);
  await release(b);
  await skip(b);
  await step(b, 5);
  expect((await state(b)).level).toBe(7);
  expect(new URL(b.url()).searchParams.has('scheda')).toBe(false);
  await expect.poll(async () => (await l6(a)).status).toBe('doneOther');
  await step(a, 1);
  await expect(a.getByTestId('l6-text')).toContainText(it('l06.done_other'));
  expect(errors).toEqual([]);
});

test('level 6: the gate stays shut while A is the watched tab', async ({ context }) => {
  const { a, b } = await openBoth(context);
  await look(a, b);
  await step(a, 400);
  expect(await entity<{ open: boolean }>(a, 'gate')).toMatchObject({ open: false });
  // A short look at B is not enough either: 100 ticks only.
  await look(b, a);
  await step(a, 100);
  await look(a, b);
  await step(a, 100);
  expect(await entity<{ open: boolean }>(a, 'gate')).toMatchObject({ open: false });
});

test('level 6: closing B with Pip inside brings Pip back to A', async ({ context, browserName }) => {
  const { a, b } = await openBoth(context);
  await look(b, a);
  await step(a, 300);
  await look(a, b);
  await step(a, 2);
  await skip(a);
  await hold(a, 'right');
  await until(a, async () => !(await l6(a)).pipHere, 2);
  await release(a);
  await expect.poll(async () => (await l6(b)).pipHere).toBe(true);
  // WebKit does not always deliver `pagehide` when Playwright closes a page: leaving the page does.
  if (browserName === 'webkit') await b.goto('about:blank');
  await b.close({ runBeforeUnload: true });
  await a.bringToFront();
  await expect.poll(async () => (await l6(a)).pipHere, { timeout: 15000 }).toBe(true);
  await step(a, 2);
  const p = await player(a);
  expect(p.x).toBeGreaterThan(28 * 16);
  expect(p.x).toBeLessThan(31 * 16);
  await expect(a.getByTestId('bubble')).toContainText(it('l06.return.01'));
});

test('level 6 fallback: a single tab with the eyes key', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, `?level=6&hintScale=0.01&${QUERY}`);
  await step(page, 200);
  await expect(page.getByTestId('l6-single')).toBeVisible();
  await page.getByTestId('l6-single').click();
  await step(page, 100);
  expect((await l6(page)).single).toBe(true);
  await hold(page, 'eyes');
  await step(page, 300);
  await release(page);
  expect(await entity<{ open: boolean }>(page, 'gate')).toMatchObject({ open: true });
  expect(await entity<{ full: boolean }>(page, 'bridge')).toMatchObject({ full: true });
  await step(page, 20);
  await walkTo(page, 'right', (p) => p.x >= 60 * 16 - 6);
  await step(page, 15);
  await hold(page, 'interact');
  await step(page, 1);
  await release(page);
  await skip(page);
  await step(page, 5);
  expect((await state(page)).level).toBe(7);
  expect(errors).toEqual([]);
});
