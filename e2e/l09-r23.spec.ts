import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, state, step, waitReady } from './helpers/app';
import { it } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';

// `setViewportSize` also shrinks `screen.availWidth`, which would look like a small screen (GDD 8.4).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.screen, 'availWidth', { get: () => 1920 });
  });
});

interface Player {
  x: number;
  y: number;
  onGround: boolean;
}
interface Unwatched {
  ticks: number;
  moved: boolean;
  watched: boolean;
  eyes: boolean;
}

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const checkpoint = async (page: Page): Promise<string | null> =>
  ((await state(page)) as unknown as { checkpoint: string | null }).checkpoint;

async function walkUntil(page: Page, cond: (p: Player) => boolean, max = 1500): Promise<void> {
  await ev(page, `${api}.hold(['right'])`);
  for (let i = 0; i < max; i += 4) {
    await step(page, 4);
    if (cond(await player(page))) break;
  }
  await ev(page, `${api}.release()`);
}

async function press(page: Page, action: string): Promise<void> {
  await ev(page, `${api}.hold(['${action}'])`);
  await step(page, 2);
  await ev(page, `${api}.release()`);
}

async function resizeTo(page: Page, width: number, w: number): Promise<void> {
  await page.setViewportSize({ width, height: 700 });
  await expect
    .poll(async () => {
      await step(page, 1);
      return (await entity<{ w: number }>(page, 'world')).w;
    })
    .toBe(w);
}

/** Walks to the lever, pulls it, crosses the bridge and enters the door. */
async function finishRoom3(page: Page): Promise<void> {
  await walkUntil(page, (p) => p.x + 5 >= 166);
  await step(page, 20);
  await press(page, 'interact');
  await expect.poll(async () => (await entity<{ full: boolean }>(page, 'bridge')).full).toBe(false);
  await step(page, 70);
  expect(await entity<{ full: boolean }>(page, 'bridge')).toMatchObject({ full: true });
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 2);
}

test.describe('level 9, room 2 (the Royal Wall)', () => {
  test('narrow the beam, widen the rope, reach the door', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, `?level=9&checkpoint=r2&${QUERY}`);
    await step(page, 3);
    expect((await entity<{ w: number }>(page, 'world')).w).toBe(585);
    await expect(page.getByTestId('dialog')).toBeVisible();
    await skip(page);
    await step(page, 2);

    await resizeTo(page, 760, 347);
    await step(page, 30);
    const beam = await entity<{ x0: number; x1: number; arched: boolean }>(page, 'beam');
    expect(beam.arched).toBe(true);
    await walkUntil(page, (p) => p.x > beam.x1 + 1);
    await resizeTo(page, 1280, 585);
    expect((await entity<{ tight: boolean }>(page, 'rope')).tight).toBe(true);
    const rope = await entity<{ x0: number; x1: number }>(page, 'rope');
    await walkUntil(page, (p) => p.x + 5 > (rope.x0 + rope.x1) / 2);
    const door = await entity<{ x: number }>(page, 'door');
    await walkUntil(page, (p) => Math.abs(p.x + 5 - door.x) <= 4);
    await press(page, 'interact');
    await step(page, 2);
    expect((await entity<{ n: number }>(page, 'room')).n).toBe(3);
    expect(await checkpoint(page)).toBe('r3');
    expect(await page.evaluate(() => document.querySelector('#stage')?.classList.contains('free'))).toBe(
      false,
    );
    expect(errors).toEqual([]);
  });

  test('overlay below 480 px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, `?level=9&checkpoint=r2&${QUERY}`);
    await step(page, 2);
    await page.setViewportSize({ width: 470, height: 700 });
    await expect(page.getByTestId('small-overlay')).toBeVisible();
    await expect(page.getByTestId('small-overlay')).toContainText('480');
  });
});

test.describe('level 9, room 3 (the lever)', () => {
  test('a second page looked at makes the king leave', async ({ context }) => {
    const p1 = await context.newPage();
    const errors = collectErrors(p1);
    await open(p1, `?level=9&checkpoint=r3&${QUERY}`);
    await step(p1, 3);
    await expect(p1.getByTestId('dialog')).toBeVisible();
    await skip(p1);
    await step(p1, 2);
    expect(await entity<{ moved: boolean }>(p1, 'king')).toMatchObject({ moved: false });
    await shot(p1, 'l9-lever');

    // The lever does not work with the king on it.
    await walkUntil(p1, (p) => p.x + 5 >= 166);
    await step(p1, 20);
    await press(p1, 'interact');
    await expect(p1.getByTestId('bubble')).toHaveText(it('l09.t4.block'));

    const p2 = await context.newPage();
    await open(p2, `?${QUERY}`);
    await expect(p2.getByTestId('dup-overlay')).toBeVisible();
    await p2.bringToFront();
    // The click goes on the overlay, not on "Play here".
    await p2.getByTestId('dup-overlay').click({ position: { x: 5, y: 5 } });
    await expect.poll(async () => (await entity<Unwatched>(p1, 'unwatched')).watched).toBe(false);
    await step(p1, 150);
    expect(await entity<Unwatched>(p1, 'unwatched')).toMatchObject({ moved: true });
    expect(await checkpoint(p1)).toBe('r3');
    expect(((await state(p1)).levelState as { kingMoved: boolean }).kingMoved).toBe(true);

    await p1.bringToFront();
    await p1.getByTestId('canvas-host').click({ position: { x: 20, y: 20 } });
    await expect.poll(async () => (await entity<Unwatched>(p1, 'unwatched')).watched).toBe(true);
    await step(p1, 2);
    await expect(p1.getByTestId('bubble')).toHaveText(it('l09.t4.03'));
    await finishRoom3(p1);
    expect((await entity<{ n: number }>(p1, 'room')).n).toBe(4);
    expect(await checkpoint(p1)).toBe('r4');
    expect(errors).toEqual([]);
  });

  test('the key C counts as not looking once the aid is out', async ({ page }) => {
    await open(page, `?level=9&checkpoint=r3&${QUERY}&hintScale=0.01`);
    await step(page, 3);
    await skip(page);
    for (let i = 0; i < 200; i++) {
      await step(page, 30);
      if ((await ev<{ unlocked: number }>(page, `${api}.hints()`)).unlocked === 3) break;
    }
    expect((await ev<{ unlocked: number }>(page, `${api}.hints()`)).unlocked).toBe(3);
    await ev(page, `${api}.hold(['eyes'])`);
    await step(page, 130);
    await ev(page, `${api}.release()`);
    expect(await entity<Unwatched>(page, 'unwatched')).toMatchObject({ moved: true });
    await step(page, 5);
    await finishRoom3(page);
    expect((await entity<{ n: number }>(page, 'room')).n).toBe(4);
  });

  test('after a reload the king stays away from the lever', async ({ page }) => {
    await open(page, `?level=9&checkpoint=r3&${QUERY}&hintScale=0.01`);
    await step(page, 3);
    await skip(page);
    for (let i = 0; i < 200; i++) {
      await step(page, 30);
      if ((await ev<{ unlocked: number }>(page, `${api}.hints()`)).unlocked === 3) break;
    }
    await ev(page, `${api}.hold(['eyes'])`);
    await step(page, 130);
    await ev(page, `${api}.release()`);
    expect(await entity<Unwatched>(page, 'unwatched')).toMatchObject({ moved: true });
    await page.reload();
    await waitReady(page);
    await step(page, 3);
    expect(await entity<Unwatched>(page, 'unwatched')).toMatchObject({ moved: true });
    expect(await checkpoint(page)).toBe('r3');
    await finishRoom3(page);
    expect((await entity<{ n: number }>(page, 'room')).n).toBe(4);
  });

  test('in real time the unwatched page moves the king without steps', async ({ context, browserName }) => {
    test.skip(browserName !== 'chromium', 'real-time two-page check runs on Chromium only');
    const p1 = await context.newPage();
    await open(p1, '?level=9&checkpoint=r3&seed=1&fast=1&lang=it');
    const p2 = await context.newPage();
    await open(p2, '?seed=1&fast=1&lang=it');
    await expect(p2.getByTestId('dup-overlay')).toBeVisible();
    await p2.bringToFront();
    await p2.getByTestId('dup-overlay').click({ position: { x: 5, y: 5 } });
    await expect
      .poll(async () => (await entity<Unwatched>(p1, 'unwatched')).moved, {
        timeout: 15000,
        intervals: [500],
      })
      .toBe(true);
  });
});
