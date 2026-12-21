import { expect, test } from '@playwright/test';
import { hold, open, player, state, step } from './helpers/app';

const room = '?level=0&manual=1&seed=1';

test('shell: real keyboard keys move Pip only while stepping', async ({ page }) => {
  await open(page, room);
  await step(page, 20);
  const p0 = await player(page);
  await page.keyboard.down('ArrowRight');
  await step(page, 30);
  const p1 = await player(page);
  expect((p1?.x ?? 0) - (p0?.x ?? 0)).toBeGreaterThan(40);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('KeyA');
  await step(page, 30);
  const p2 = await player(page);
  expect(p2?.x ?? 0).toBeLessThan(p1?.x ?? 0);
  await page.keyboard.up('KeyA');
});

test('shell: manual mode does not advance without step, and the tick counts steps', async ({ page }) => {
  await open(page, room);
  const t0 = (await state(page)).tick;
  const x0 = (await player(page))?.x;
  await hold(page, ['right']);
  // Let real browser frames pass: a round trip through the page, with no step.
  await page.evaluate(
    () =>
      new Promise<void>((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            r();
          }),
        ),
      ),
  );
  expect((await state(page)).tick).toBe(t0);
  expect((await player(page))?.x).toBe(x0);
  await step(page, 7);
  expect((await state(page)).tick).toBe(t0 + 7);
});

test('shell: release stops movement; left goes the other way', async ({ page }) => {
  await open(page, room);
  await step(page, 20);
  await page.evaluate(() => {
    const api = (
      window as unknown as { __STILL_HERE_TEST__: { hold(a: string[]): void; release(a?: string[]): void } }
    ).__STILL_HERE_TEST__;
    api.hold(['right']);
  });
  await step(page, 30);
  await page.evaluate(() => {
    (
      window as unknown as { __STILL_HERE_TEST__: { release(a?: string[]): void } }
    ).__STILL_HERE_TEST__.release();
  });
  await step(page, 60);
  const a = await player(page);
  await step(page, 30);
  const b = await player(page);
  expect(b?.x).toBe(a?.x);
  await hold(page, ['left']);
  await step(page, 30);
  expect((await player(page))?.x ?? 0).toBeLessThan(a?.x ?? 0);
});

test('shell: same seed gives the same trajectory', async ({ page }) => {
  const run = async (): Promise<unknown> => {
    await open(page, room);
    await step(page, 15);
    await hold(page, ['right', 'jump']);
    await step(page, 80);
    return player(page);
  };
  const a = await run();
  const b = await run();
  expect(b).toEqual(a);
});

test('shell: a too small window shows the overlay, resizing hides it', async ({ page }) => {
  await open(page, room);
  const overlay = page.getByTestId('small-overlay');
  await expect(overlay).toBeHidden();
  await page.setViewportSize({ width: 700, height: 480 });
  await expect(overlay).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(overlay).toBeHidden();
});

test('shell: the canvas scale follows the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, room);
  const box = await page.locator('[data-testid="canvas-host"] canvas').boundingBox();
  expect(box?.width).toBeCloseTo(1280, 0);
  expect(box?.height).toBeCloseTo(720, 0);
  await page.setViewportSize({ width: 768, height: 480 });
  await expect
    .poll(async () => (await page.locator('[data-testid="canvas-host"] canvas').boundingBox())?.width ?? 0)
    .toBeCloseTo(768, 0);
});
