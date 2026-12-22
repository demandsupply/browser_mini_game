import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, player, state, step } from './helpers/app';
import { en, it } from './helpers/i18n';
import { pressInteract, runBot, STOPS } from './helpers/l08-bot';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';
const st = (page: Page): Promise<{ checkpoint: string | null; level: number }> =>
  state(page) as unknown as Promise<{ checkpoint: string | null; level: number }>;
const entity = <T>(page: Page, name: string): Promise<T> => page.evaluate<T>(`${api}.entity('${name}')`);

test('level 8: the console setters change the values of the code', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only (F21 covers the three browsers)');
  const errors = collectErrors(page);
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  expect(await entity<{ value: number }>(page, 'gravity')).toEqual({ value: 1400 });
  await page.evaluate(() => {
    (window as unknown as { pip: { gravity: number } }).pip.gravity = 700;
  });
  await step(page, 2);
  expect(await entity<{ value: number }>(page, 'gravity')).toEqual({ value: 700 });
  await page.evaluate(() => {
    (window as unknown as { pip: { gravity: number } }).pip.gravity = 5;
  });
  await step(page, 1);
  expect(await entity<{ value: number }>(page, 'gravity')).toEqual({ value: 700 });
  await page.evaluate(() => {
    (window as unknown as { pip: { loop: boolean } }).pip.loop = false;
  });
  await step(page, 1);
  expect(await entity<{ open: boolean }>(page, 'cage')).toEqual({ open: true });
  expect(errors).toEqual([]);
});

/** Holds the jump from the floor for a while and returns the height reached (px). */
function apex(page: Page): Promise<number | string> {
  return page.evaluate(`(() => {
    const T = ${api};
    const y0 = T.player().y;
    let min = y0;
    T.hold(['jump']);
    for (let i = 0; i < 90; i++) { T.step(1); min = Math.min(min, T.player().y); }
    T.release();
    return y0 - min;
  })()`);
}

test('level 8: gravity 700 from the console really doubles the real jump of Pip', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only (F21 covers the three browsers)');
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await page.evaluate(`${api}.skipDialogues()`);
  await step(page, 30);
  await expect.poll(() => player(page).then((p) => p?.onGround)).toBe(true);
  const low = await apex(page);
  expect(low).toBeGreaterThan(55);
  expect(low).toBeLessThan(64);
  await step(page, 60);
  await page.evaluate('window.pip.gravity = 700');
  await step(page, 60);
  const high = await apex(page);
  expect(high).toBeGreaterThan(118);
  expect(high).toBeLessThan(128);
});

test('level 8: playerName opens the door, wrong values are refused with a console message', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only');
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await expect.poll(() => logs.some((l) => l.includes(it('console.l08.shortcut')))).toBe(true);
  expect(await entity(page, 'door')).toEqual({ open: false });
  await page.evaluate('window.pip.playerName = "zzz"');
  await page.evaluate('window.pip.loop = true');
  await page.evaluate('window.pip.gravity = "700"');
  await step(page, 2);
  await expect
    .poll(() => logs.filter((l) => l.includes(it('console.l08.badvalue'))).length)
    .toBeGreaterThanOrEqual(3);
  expect(await entity(page, 'door')).toEqual({ open: false });
  expect(await entity(page, 'cage')).toEqual({ open: false });
  expect(await entity(page, 'gravity')).toEqual({ value: 1400 });
  const name = await page.evaluate<string>(`${api}.state().name`);
  await page.evaluate(`window.pip.playerName = ${JSON.stringify(name || 'Marco')}`);
  await step(page, 2);
  expect(await entity(page, 'door')).toEqual({ open: true });
});

test('console: setters outside level 8 answer "not now" and change nothing', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only');
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await open(page, `?level=1&${QUERY}`);
  await step(page, 2);
  await page.evaluate('window.pip.gravity = 700');
  await expect.poll(() => logs.some((l) => l.includes(it('console.notnow')))).toBe(true);
  expect(await entity(page, 'gravity')).toBeNull();
});

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const skip = (page: Page): Promise<void> => page.evaluate(`${api}.skipDialogues()`);

test('level 8: the bot climbs the lines, changes the three values and leaves for level 9', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await skip(page);
  await shot(page, 'l8-start');
  expect(await runBot(page, STOPS.slice(0, 5), 0, null)).toBe(-1);
  expect(await entity(page, 'gravity')).toEqual({ value: 700 });
  expect(await entity(page, 'door')).toEqual({ open: true });
  await shot(page, 'l8-name');
  expect((await st(page)).checkpoint).toBe('door');
  expect(await runBot(page, STOPS.slice(5), 0, null)).toBe(-1);
  expect(await entity(page, 'cage')).toEqual({ open: true });
  await skip(page);
  await shot(page, 'l8-portrait');
  await pressInteract(page);
  await expect.poll(async () => (await st(page)).level).toBe(9);
  expect(errors).toEqual([]);
});

test('level 8: the three values can be set from the console alone', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the console setters are checked on Chromium (part A)');
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await skip(page);
  const name = await page.evaluate<string>(`${api}.state().name`);
  await page.evaluate(
    ({ n }) => {
      const w = window as unknown as { pip: Record<string, unknown> };
      w.pip.gravity = 700;
      w.pip.playerName = n || 'Marco';
      w.pip.loop = false;
    },
    { n: name },
  );
  await step(page, 2);
  expect(await entity(page, 'door')).toEqual({ open: true });
  expect(await entity(page, 'cage')).toEqual({ open: true });
  expect(await entity(page, 'gravity')).toEqual({ value: 700 });
  expect((await st(page)).checkpoint).toBe('cage');
});

test('level 8: the language changes the comments of Marco and not the code', async ({ page }) => {
  await open(page, `?level=8&${QUERY}`);
  await step(page, 3);
  await skip(page);
  const read = (): Promise<{ comments: string[]; code: string[] }> =>
    page.evaluate<{ comments: string[]; code: string[] }>(`${api}.level8Texts()`);
  const before = await read();
  expect(before.comments[0]).toBe(it('l08.c01'));
  await page.getByTestId('lang-toggle').getByText('EN').click();
  await step(page, 3);
  const after = await read();
  expect(after.comments[0]).toBe(en('l08.c01'));
  expect(after.comments[16]).toBe(en('l08.c15c'));
  expect(after.code).toEqual(before.code);
});
