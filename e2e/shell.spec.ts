import { expect, test } from '@playwright/test';
import { collectErrors, hold, open, player, state, step, waitReady } from './helpers/app';

test('shell: test room, input, scale, URL cleaning and resume after reload', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?level=0&manual=1&seed=1');

  const s = await state(page);
  expect(s.screen).toBe('level');
  expect(s.level).toBe(0);
  expect(page.url()).not.toContain('level=');
  expect(page.url()).toContain('manual=1');

  await step(page, 20);
  const p0 = await player(page);
  expect(p0?.onGround).toBe(true);
  await hold(page, ['right']);
  await step(page, 60);
  const p1 = await player(page);
  const dx = (p1?.x ?? 0) - (p0?.x ?? 0);
  expect(dx).toBeGreaterThanOrEqual(104);
  expect(dx).toBeLessThanOrEqual(107);

  // The canvas is 1024 x 576 CSS px times the stage scale (viewport 1280 x 720 by default).
  const vp = page.viewportSize();
  expect(vp).not.toBeNull();
  const scale = Math.min(Math.max(Math.min((vp?.width ?? 0) / 1024, (vp?.height ?? 0) / 640), 0.75), 2);
  const box = await page.locator('[data-testid="canvas-host"] canvas').boundingBox();
  expect(box?.width).toBeCloseTo(1024 * scale, 0);
  expect(box?.height).toBeCloseTo(576 * scale, 0);

  await page.reload();
  await waitReady(page);
  const after = await state(page);
  expect(after.screen).toBe('level');
  expect(after.tick).toBe(0);
  expect(errors).toEqual([]);
});

test('shell: the tab title follows the level and the pause', async ({ page }) => {
  await open(page, '?level=0&manual=1&seed=1');
  await expect(page).toHaveTitle('Super Jumpy Quest - Livello 1');
  await page.keyboard.press('Escape');
  await expect(page).toHaveTitle('(pausa) Super Jumpy Quest');
});
