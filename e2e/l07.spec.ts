import { expect, test, type Page } from '@playwright/test';
import { captureLogs, collectErrors, open, state, step, waitReady } from './helpers/app';
import { it, printed } from './helpers/i18n';
import { GUIDED_A, GUIDED_B, SOLUTION_DOOR } from '../src/game/levels/l07/data';
import type { Rle } from '../src/core/input';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';
const ACTIONS = ['left', 'right', 'jump', 'interact'] as const;

interface Cycle {
  n: number;
  ticksLeft: number;
  guided: boolean;
}

const st = (page: Page): Promise<{ checkpoint: string | null; ghosts: number; level: number }> =>
  state(page) as unknown as Promise<{ checkpoint: string | null; ghosts: number; level: number }>;
const entity = <T>(page: Page, name: string): Promise<T> => page.evaluate<T>(`${api}.entity('${name}')`);
const skip = (page: Page): Promise<void> => page.evaluate(`${api}.skipDialogues()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });

/** Feeds the inputs of a recording (mask, ticks) one run at a time. */
async function play(page: Page, rle: Rle, pad = 0): Promise<void> {
  await skip(page);
  await page.evaluate(
    ({ rle: r, pad: p, names }) => {
      const t = (
        window as unknown as Record<
          string,
          { step(n: number): void; hold(a: string[]): void; release(): void }
        >
      ).__STILL_HERE_TEST__;
      if (!t) throw new Error('no test api');
      if (p > 0) t.step(p);
      for (const [mask, count] of r) {
        t.release();
        t.hold(names.filter((_, i) => (mask & (1 << i)) !== 0));
        t.step(count);
      }
      t.release();
    },
    { rle, pad, names: [...ACTIONS] as string[] },
  );
}

async function pressR(page: Page): Promise<void> {
  await page.evaluate(`${api}.hold(['restart'])`);
  await step(page, 1);
  await page.evaluate(`${api}.release()`);
  await step(page, 1);
}

test('level 7: the bot plays the three cycles of the GDD and the echoes survive a reload', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const logs = captureLogs(page);
  await open(page, `?level=7&${QUERY}`);
  await step(page, 2);
  await expect
    .poll(async () => (await page.evaluate<{ open: boolean }>(`${api}.dialogue()`)).open)
    .toBe(true);
  await skip(page);
  await step(page, 2);
  expect(await entity<{ count: number }>(page, 'ancestors')).toMatchObject({ count: 20 });
  await shot(page, 'l7-ancestors');
  // Cycle 1: onto plate A.
  await play(page, GUIDED_A);
  expect(await entity<{ pressed: boolean }>(page, 'plateA')).toEqual({ pressed: true });
  // GDD 9.2: console.l07 prints at the start of each cycle with the number of echoes.
  expect(printed(logs, it, 'console.l07', 0)).toBe(true);
  await pressR(page);
  expect(printed(logs, it, 'console.l07', 1)).toBe(true);
  expect((await st(page)).checkpoint).toBe('cycle');
  expect(((await state(page)) as unknown as { ghosts: number }).ghosts).toBe(1);
  await skip(page);
  // Cycle 2: the echo goes to A, Pip to B.
  await play(page, GUIDED_B);
  expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: true });
  await pressR(page);
  await skip(page);
  expect((await entity<Cycle>(page, 'cycle')).n).toBe(3);
  // Reload in the middle of cycle 3: the echoes come back.
  await step(page, 300);
  await page.reload();
  await waitReady(page);
  await step(page, 2);
  await skip(page);
  expect(((await state(page)) as unknown as { ghosts: number }).ghosts).toBe(2);
  expect((await entity<Cycle>(page, 'cycle')).n).toBe(3);
  // Cycle 3: both echoes press the plates, Pip climbs to the door.
  await step(page, 100);
  await shot(page, 'l7-echo');
  await play(page, SOLUTION_DOOR, 100);
  await skip(page);
  await step(page, 5);
  expect((await st(page)).level).toBe(8);
  expect(errors).toEqual([]);
});

test('level 7 fallback: guided echoes with the forced aid', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, `?level=7&hintScale=0.01&${QUERY}`);
  await step(page, 2);
  await skip(page);
  await step(page, 600);
  await pressR(page);
  await skip(page);
  await step(page, 2);
  expect((await entity<Cycle>(page, 'cycle')).guided).toBe(true);
  await play(page, SOLUTION_DOOR, 100);
  await skip(page);
  await step(page, 5);
  expect((await state(page)).level).toBe(8);
  expect(errors).toEqual([]);
});

test('level 7: one plate alone does not open the door, and the aid is off by default', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, `?level=7&${QUERY}`);
  await step(page, 2);
  await skip(page);
  await play(page, GUIDED_A);
  await pressR(page);
  await skip(page);
  expect((await entity<Cycle>(page, 'cycle')).guided).toBe(false);
  // Cycle 2: Pip stays still; only the echo presses plate A.
  await step(page, 300);
  expect(await entity<{ pressed: boolean }>(page, 'plateA')).toEqual({ pressed: true });
  expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: false });
  expect((await st(page)).level).toBe(7);
  expect(errors).toEqual([]);
});
