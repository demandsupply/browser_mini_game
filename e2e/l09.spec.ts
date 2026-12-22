import { expect, test, type Page } from '@playwright/test';
import { newRouteMem } from '../src/game/levels/l09/route';
import { captureLogs, collectErrors, open, state, step, waitReady } from './helpers/app';
import { it, printed } from './helpers/i18n';
import { entity, shot, skip } from './helpers/l09';
import { drive, fullRun, playRoom6, readCode } from './helpers/l09-run';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1';
const where = (page: Page): Promise<string> => page.evaluate<string>(`${api}.player().where`);

test('level 9: the bot dodges the three waves, climbs, reads the code and reaches room 2', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page, `?level=9&${QUERY}&lang=it`);
  expect((await state(page)).level).toBe(9);
  await step(page, 1);
  expect(((await state(page)) as unknown as { checkpoint: string | null }).checkpoint).toBe('r1');
  for (let i = 0; i < 10; i++) {
    await step(page, 30);
    if ((await page.evaluate<string | null>(`${api}.dialogue().key`)) === 'l09.intro.01') break;
  }
  expect(await page.evaluate<string | null>(`${api}.dialogue().key`)).toBe('l09.intro.01');
  await skip(page);

  const mem = newRouteMem();
  let shotDone = false;
  let hits = 0;
  const ticks = await drive(
    page,
    mem,
    (sn) => sn.dlg !== null,
    3200,
    async (sn) => {
      if (sn.wave.phase === 'hit') hits++;
      if (!shotDone && sn.wave.n === 2 && sn.boltCount >= 2) {
        shotDone = true;
        await shot(page, 'l9-arena');
      }
    },
  );
  expect(ticks).toBeLessThan(3200);
  expect(hits).toBe(0);
  await skip(page);
  await step(page, 2);

  await drive(page, mem, (sn) => sn.where === 'title', 1500);
  expect(await where(page)).toBe('title');
  await expect(page.getByTestId('keypad')).toBeVisible({ timeout: 15000 });
  // The title scrolls: the string of level 9 shows up as RE BULLONE within a few windows.
  let king = false;
  for (let i = 0; i < 80 && !king; i++) {
    king = (await page.title()).includes('RE BULLONE');
    if (!king) await step(page, 15);
  }
  expect(king).toBe(true);
  const code = await readCode(page);
  expect(code).toMatch(/^[1-9]{4}$/);
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.right'));
  await step(page, 140);
  expect(await entity<{ open: boolean }>(page, 'gate')).toMatchObject({ open: true });
  expect(await where(page)).toBe('canvas');

  await drive(page, mem, (sn) => sn.roomN !== 1, 1500);
  const s = await state(page);
  expect((s as unknown as { checkpoint: string | null }).checkpoint).toBe('r2');
  expect((s.levelState as { room: number }).room).toBe(2);
  expect(errors).toEqual([]);
});

test('level 9: a wrong code is refused', async ({ page }) => {
  await open(page, `?level=9&checkpoint=r1t2&${QUERY}&lang=it`);
  await step(page, 5);
  const mem = newRouteMem();
  await drive(page, mem, (sn) => sn.where === 'title', 1500);
  expect(await where(page)).toBe('title');
  await page.keyboard.type('0000');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.wrong'));
});

test('level 9: reloading during trial 2 keeps the code', async ({ page }) => {
  await open(page, `?level=9&checkpoint=r1t2&${QUERY}&lang=it`);
  await step(page, 5);
  const code = ((await state(page)).levelState as { trial2Code: string }).trial2Code;
  expect(code).toMatch(/^[1-9]{4}$/);
  const mem = newRouteMem();
  await drive(page, mem, (sn) => sn.where === 'title', 1500);
  expect(await readCode(page)).toBe(code);
  await page.reload();
  await waitReady(page);
  expect(await where(page)).toBe('canvas');
  const s = await state(page);
  expect((s as unknown as { checkpoint: string | null }).checkpoint).toBe('r1t2');
  expect((s.levelState as { trial2Code: string }).trial2Code).toBe(code);
});

test('level 9: a still Pip is hit and the wave restarts without moving the checkpoint', async ({ page }) => {
  await open(page, `?level=9&${QUERY}&lang=it`);
  await step(page, 100);
  await skip(page);
  await step(page, 60 + 72 + 10);
  await expect(page.getByTestId('bubble')).toHaveText(it('l09.t1.hit'));
  expect(await entity<{ n: number }>(page, 'wave')).toMatchObject({ n: 1 });
  expect(((await state(page)) as unknown as { checkpoint: string }).checkpoint).toBe('r1');
});

test('level 9, room 6: the throne, the line, the bow and the exit to level 10', async ({ page }) => {
  const errors = collectErrors(page);
  const logs = captureLogs(page);
  await open(page, `?level=9&checkpoint=r6&${QUERY}&lang=it`);
  // GDD 9.2: console.l09 prints on entering room 6.
  await expect
    .poll(async () => {
      await step(page, 2);
      return printed(logs, it, 'console.l09');
    })
    .toBe(true);
  await playRoom6(page);
  expect((await state(page)).level).toBe(10);
  expect(errors).toEqual([]);
});

test.describe('level 9 complete run', () => {
  test.beforeEach(async ({ page }) => {
    // `setViewportSize` also shrinks `screen.availWidth`, which would look like a small screen (GDD 8.4).
    await page.addInitScript(() => {
      Object.defineProperty(window.screen, 'availWidth', { get: () => 1920 });
    });
  });

  test('from the start to level 10, with a reload in room 4', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'the long run of the other browsers is tagged @lungo');
    test.setTimeout(240_000);
    await fullRun(page, context);
  });

  test('from the start to level 10, with a reload in room 4 @lungo', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName === 'chromium', 'Chromium runs the untagged twin of this test');
    test.setTimeout(240_000);
    await fullRun(page, context);
  });
});
