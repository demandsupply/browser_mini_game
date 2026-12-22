import { expect, test, type Page } from '@playwright/test';
import { open, step } from './helpers/app';

interface Perf {
  tickMsP95: number;
  activeObjects: number;
}
const perf = (page: Page): Promise<Perf> =>
  page.evaluate(
    () =>
      (window as unknown as { __STILL_HERE_TEST__: { state(): { perf: Perf } } }).__STILL_HERE_TEST__.state()
        .perf,
  );

const TICK_P95_MS = 2;
const MIN_FPS = 30;
const MAX_OBJECTS = 1500;

test.describe('performance @lungo', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'measured on Chromium only');

  const cases = [
    { name: 'level 7, cycle 3', query: '?level=7&checkpoint=cycle&manual=1&fast=1&seed=1&lang=it' },
    { name: 'level 9, room 1', query: '?level=9&checkpoint=r1&manual=1&fast=1&seed=1&lang=it' },
  ];
  for (const c of cases) {
    test(`${c.name}: tick p95 and objects`, async ({ page }) => {
      await open(page, c.query);
      await page.evaluate('window.__STILL_HERE_TEST__.skipDialogues()');
      await step(page, 600);
      const p = await perf(page);
      // Guard against a vacuous measurement: the neutral stub value 0 must not pass.
      expect(p.tickMsP95).toBeGreaterThan(0);
      expect(p.activeObjects).toBeGreaterThan(0);
      expect(p.tickMsP95).toBeLessThanOrEqual(TICK_P95_MS);
      expect(p.activeObjects).toBeLessThanOrEqual(MAX_OBJECTS);
    });
  }

  test('real time: median fps over 10 s', async ({ page }) => {
    await open(page, '?level=7&checkpoint=cycle&seed=1&lang=it');
    const median = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const deltas: number[] = [];
          let last = performance.now();
          const t0 = last;
          const frame = (now: number): void => {
            deltas.push(now - last);
            last = now;
            if (now - t0 >= 10000) {
              deltas.sort((a, b) => a - b);
              resolve(1000 / (deltas[Math.floor(deltas.length / 2)] ?? 1000));
            } else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }),
    );
    expect(median).toBeGreaterThanOrEqual(MIN_FPS);
  });
});
