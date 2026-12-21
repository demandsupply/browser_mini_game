import { expect, test } from '@playwright/test';
import { collectErrors, open, step } from './helpers/app';

test('glitch level 9 effects run for 600 ticks without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?manual=1&level=9&lang=en');
  await step(page, 600);
  const g = await page.evaluate(
    () =>
      (
        window as unknown as { __STILL_HERE_TEST__: { state(): { glitch: { intensity: number } } } }
      ).__STILL_HERE_TEST__.state().glitch,
  );
  expect(g.intensity).toBeCloseTo(0.9);
  expect(errors).toEqual([]);
});

test('glitch level 2: frame-crack is shown on the canvas border', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?manual=1&level=2&checkpoint=page&lang=en');
  await step(page, 2);
  await expect(page.getByTestId('frame-crack')).toHaveAttribute('data-state', 'broken');
  const crack = await page.getByTestId('frame-crack').boundingBox();
  const canvas = await page.locator('[data-testid="canvas-host"] canvas').first().boundingBox();
  expect(crack).not.toBeNull();
  expect(canvas).not.toBeNull();
  if (crack && canvas) {
    expect(Math.abs(crack.x - canvas.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(crack.y - canvas.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(crack.height - canvas.height)).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

interface GlitchApi {
  state(): {
    glitch: {
      intensity: number;
      flash: string | null;
      jitterX: number;
      blocks: unknown[];
      frameCrack: string;
    };
  };
  setGlitchLevel(c: number | 'menu' | 'post'): void;
  triggerGlitch(t: 'flash' | 'turn'): void;
}
const api = (page: import('@playwright/test').Page) => ({
  glitch: () =>
    page.evaluate(
      () => (window as unknown as { __STILL_HERE_TEST__: GlitchApi }).__STILL_HERE_TEST__.state().glitch,
    ),
  level: (c: number | 'menu' | 'post') =>
    page.evaluate((v) => {
      (window as unknown as { __STILL_HERE_TEST__: GlitchApi }).__STILL_HERE_TEST__.setGlitchLevel(v);
    }, c),
  trigger: (t: 'flash' | 'turn') =>
    page.evaluate((v) => {
      (window as unknown as { __STILL_HERE_TEST__: GlitchApi }).__STILL_HERE_TEST__.triggerGlitch(v);
    }, t),
});

test('reduce glitch chosen at onboarding: level 9 never flashes, jitters or shows blocks', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page, '?manual=1&lang=en');
  await page.getByTestId('lang-en').click();
  await page.getByTestId('photo-reduced').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  const g = api(page);
  await g.level(9);
  for (let i = 0; i < 60; i++) {
    await g.trigger('flash');
    await g.trigger('turn');
    await step(page, 10);
    const f = await g.glitch();
    expect(f.flash).toBeNull();
    expect(f.jitterX).toBe(0);
    expect(f.blocks).toEqual([]);
    expect(f.intensity).toBeLessThanOrEqual(0.15);
  }
  expect(errors).toEqual([]);
});

test('full strength: level 9 shows a requested flash; post-game context has no effects', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?manual=1&level=9&lang=en');
  const g = api(page);
  await g.trigger('flash');
  await step(page, 1);
  expect((await g.glitch()).flash).not.toBeNull();
  await g.level('post');
  await step(page, 2);
  const f = await g.glitch();
  expect(f.intensity).toBe(0);
  expect(f.flash).toBeNull();
  expect(f.frameCrack).toBe('intact');
  await expect(page.getByTestId('frame-crack')).toHaveAttribute('data-state', 'intact');
  expect(errors).toEqual([]);
});
