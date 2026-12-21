import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, state, step } from './helpers/app';
import { it } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = '?manual=1&fast=1&seed=1';

// `setViewportSize` also shrinks `screen.availWidth`, which would look like a small screen (GDD 8.4):
// the tests pin it to a large screen. The small-screen case is covered by the unit tests.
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
interface World {
  w: number;
  mode: string;
  n: number;
  ew: number;
}
interface Beam {
  x0: number;
  x1: number;
  arch: number;
  arched: boolean;
}
interface Rope {
  x0: number;
  x1: number;
  tight: boolean;
}
interface Handle {
  active: boolean;
  v: number;
}

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });

/** Waits until the level is in `play`: the banner is over and the dialogue is closed. */
async function toPlay(page: Page): Promise<void> {
  await step(page, 100);
  await skip(page);
  await step(page, 2);
}

/** Resizes the window and polls the width of the world, stepping the game so the resize is applied. */
async function resizeTo(page: Page, width: number, w: number): Promise<void> {
  await page.setViewportSize({ width, height: 700 });
  await expect
    .poll(async () => {
      await step(page, 1);
      return (await entity<World>(page, 'world')).w;
    })
    .toBe(w);
}

/** Holds right, stepping in small batches, until `cond` is true. */
async function walkUntil(page: Page, cond: (p: Player) => boolean, max = 1500): Promise<void> {
  await ev(page, `${api}.hold(['right'])`);
  for (let i = 0; i < max; i += 4) {
    if (await page.getByTestId('note-close').isVisible()) await page.getByTestId('note-close').click();
    await step(page, 4);
    if (cond(await player(page))) break;
  }
  await ev(page, `${api}.release()`);
}

test.describe('level 4, resizing the window', () => {
  test('beam, rope, door and back to the normal stage', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, `${QUERY}&level=4`);
    expect((await entity<World>(page, 'world')).w).toBe(585);
    await toPlay(page);

    await resizeTo(page, 760, 347);
    expect((await entity<World>(page, 'world')).mode).toBe('narrow');
    await step(page, 30);
    expect((await entity<Beam>(page, 'beam')).arched).toBe(true);
    const beam = await entity<Beam>(page, 'beam');
    await walkUntil(page, (p) => p.x > beam.x0 + 4);
    await shot(page, 'l4-narrow');
    await walkUntil(page, (p) => p.x > beam.x1 + 1);
    await expect.poll(async () => (await ev<{ step: string }>(page, `${api}.hints()`)).step).toBe('rope');
    const cp = await entity<{ x: number }>(page, 'cp');
    await walkUntil(page, (p) => p.x + 5 > cp.x + 2);
    expect(await ev<string[]>(page, `${api}.events()`)).toContain('save:c1');

    await resizeTo(page, 1280, 585);
    expect((await entity<Rope>(page, 'rope')).tight).toBe(true);
    const rope = await entity<Rope>(page, 'rope');
    await walkUntil(page, (p) => p.x + 5 > (rope.x0 + rope.x1) / 2);
    await shot(page, 'l4-wide');
    const door = await entity<{ x: number }>(page, 'door');
    await walkUntil(page, (p) => Math.abs(p.x + 5 - door.x) <= 4);
    await ev(page, `${api}.hold(['interact'])`);
    await step(page, 2);
    await ev(page, `${api}.release()`);
    await skip(page);
    await step(page, 40);
    expect((await state(page)).level).toBe(5);

    expect(await page.evaluate(() => document.querySelector('canvas')?.getAttribute('width'))).toBe('512');
    expect(await page.evaluate(() => document.querySelector('#stage')?.classList.contains('free'))).toBe(
      false,
    );
    expect(errors).toEqual([]);
  });
});

test.describe('level 4, handle', () => {
  test('drag the handle instead of resizing the window', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, `${QUERY}&hintScale=0.01&level=4`);
    await toPlay(page);
    await expect
      .poll(async () => {
        await step(page, 20);
        return (await entity<Handle>(page, 'handle')).active;
      })
      .toBe(true);
    const handle = page.getByTestId('l4-handle');
    await expect(handle).toBeVisible();
    expect(await handle.getAttribute('title')).toBe(it('l04.handle.label'));

    const hostLeft = await page.getByTestId('canvas-host').evaluate((n) => n.getBoundingClientRect().left);
    const drag = async (x: number): Promise<void> => {
      const box = await handle.boundingBox();
      if (!box) throw new Error('no handle');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(x, box.y + box.height / 2, { steps: 6 });
      await page.mouse.up();
    };

    await drag(hostLeft + 20);
    await expect
      .poll(async () => {
        await step(page, 1);
        return (await entity<World>(page, 'world')).mode;
      })
      .toBe('narrow');
    await step(page, 30);
    const beam = await entity<Beam>(page, 'beam');
    expect(beam.arched).toBe(true);
    await walkUntil(page, (p) => p.x > beam.x1 + 1);

    await page.setViewportSize({ width: 760, height: 700 });
    await step(page, 5);
    expect((await entity<World>(page, 'world')).mode).toBe('narrow');
    await page.setViewportSize({ width: 1280, height: 700 });
    await step(page, 5);

    await drag(1276);
    await expect
      .poll(async () => {
        await step(page, 1);
        return (await entity<World>(page, 'world')).mode;
      })
      .toBe('wide');
    const rope = await entity<Rope>(page, 'rope');
    expect(rope.tight).toBe(true);
    const door = await entity<{ x: number }>(page, 'door');
    await walkUntil(page, (p) => Math.abs(p.x + 5 - door.x) <= 4);
    await ev(page, `${api}.hold(['interact'])`);
    await step(page, 2);
    await ev(page, `${api}.release()`);
    await skip(page);
    await step(page, 40);
    expect((await state(page)).level).toBe(5);
  });
});

test.describe('level 4, small window and resume', () => {
  test('overlay below 480 px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, `${QUERY}&level=4`);
    await page.setViewportSize({ width: 470, height: 700 });
    await expect(page.getByTestId('small-overlay')).toBeVisible();
    await expect(page.getByTestId('small-overlay')).toContainText('480');
    const before = (await state(page)).tick;
    await step(page, 10);
    expect((await state(page)).tick).toBe(before);
    await page.setViewportSize({ width: 760, height: 700 });
    await expect(page.getByTestId('small-overlay')).toBeHidden();
  });

  test('resumes from the checkpoint', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, `${QUERY}&level=4&checkpoint=c1`);
    await step(page, 2);
    const cp = await entity<{ x: number }>(page, 'cp');
    expect(Math.abs((await player(page)).x - (cp.x - 5))).toBeLessThanOrEqual(1);
    expect((await ev<{ step: string }>(page, `${api}.hints()`)).step).toBe('rope');
    expect((await ev<{ open: boolean }>(page, `${api}.dialogue()`)).open).toBe(false);
  });
});
