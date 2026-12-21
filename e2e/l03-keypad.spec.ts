import { expect, test, type Page } from '@playwright/test';
import { open, state, step, waitReady } from './helpers/app';
import { en, it } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1';
const CODE = /(\d) - (\d) - (\d) - (\d)/;

const player = (page: Page): Promise<{ x: number; y: number; where: string }> =>
  page.evaluate(`${api}.player()`);
const events = (page: Page): Promise<string[]> => page.evaluate<string[]>(`${api}.events()`);

async function readCode(page: Page): Promise<string> {
  for (let i = 0; i < 80; i++) {
    const m = CODE.exec(await page.title());
    if (m) return `${m[1] ?? ''}${m[2] ?? ''}${m[3] ?? ''}${m[4] ?? ''}`;
    await step(page, 15);
  }
  throw new Error('the code never appeared in the title');
}

async function clickDigits(page: Page, digits: string): Promise<void> {
  for (const d of digits) await page.getByTestId(`keypad-${d}`).click();
}

test('level 3: the mouse keypad refuses a short code, then accepts the right one from the title', async ({
  page,
}) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  await step(page, 5);
  const code = await readCode(page);

  await clickDigits(page, code.slice(0, 2));
  await expect(page.getByTestId('keypad-display')).toHaveText(code.slice(0, 2));
  await page.getByTestId('keypad-ok').click();
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.wrong'));
  expect(await events(page)).toEqual(expect.arrayContaining(['keypad:wrong']));
  expect(await events(page)).not.toContain('keypad:right');
  expect((await state(page)).levelState).toMatchObject({ gateOpen: false });
  expect((await player(page)).where).toBe('title');

  // A digit typed while the error is shown clears the message.
  await page.getByTestId('keypad-clear').click();
  await clickDigits(page, code);
  await expect(page.getByTestId('keypad-display')).toHaveText(code);
  await page.getByTestId('keypad-ok').click();
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.right'));
  expect(await events(page)).toContain('keypad:right');
  await step(page, 130);
  await expect(page.getByTestId('keypad')).toBeHidden();
  expect(await page.evaluate(`${api}.entity('gate').open`)).toBe(true);
  expect(((await state(page)).levelState as { gateOpen: boolean }).gateOpen).toBe(true);
});

test('level 3: a code that is one digit off does not open the gate', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  await step(page, 5);
  const code = await readCode(page);
  const off = `${code.slice(0, 3)}${code[3] === '9' ? '8' : String(Number(code[3]) + 1)}`;
  await page.keyboard.type(off);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.wrong'));
  await step(page, 100);
  expect(await page.evaluate(`${api}.entity('gate').open`)).toBe(false);
  expect((await player(page)).where).toBe('title');
  await expect(page.getByTestId('keypad')).toBeVisible();
});

test('level 3: the title carries the code in English too', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=en`);
  await step(page, 5);
  const code = await readCode(page);
  expect(code).toMatch(/^[1-9]{4}$/);
  expect(en('ui.keypad.ok').length).toBeGreaterThan(0);
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keypad-display')).toHaveText(en('ui.keypad.right'));
});

test('level 3: the title scrolls while the tab is in the title, window of at most 28 characters', async ({
  page,
}) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  await step(page, 5);
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    seen.add(await page.title());
    await step(page, 15);
  }
  expect(seen.size).toBe(6);
  for (const s of seen) expect(Array.from(s).length).toBeLessThanOrEqual(28); // the browser trims edge spaces
  // Less than 15 ticks never moves it.
  let a = await page.title();
  let guard = 0;
  while ((await page.title()) === a && guard++ < 15) await step(page, 1);
  a = await page.title();
  await step(page, 14);
  expect(await page.title()).toBe(a);
  await step(page, 1);
  expect(await page.title()).not.toBe(a);
});

test('level 3: reloading after the gate opened resumes at the door with the gate open', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  await step(page, 5);
  const code = await readCode(page);
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await step(page, 130);
  await page.reload();
  await waitReady(page);
  await step(page, 5);
  await expect(page.getByTestId('keypad')).toBeHidden();
  expect(await page.evaluate(`${api}.entity('gate').open`)).toBe(true);
  expect((await player(page)).where).toBe('canvas');
  expect(await page.title()).toBe(it('titolo.level').replace('{n}', '3'));
  expect(((await state(page)).levelState as { code: string }).code).toBe(code);
});

test('level 3: E away from the door does not leave the level', async ({ page }) => {
  await open(page, `?level=3&checkpoint=gate&${QUERY}&lang=it`);
  await step(page, 5);
  await page.evaluate(`${api}.hold(['interact'])`);
  await step(page, 10);
  await page.evaluate(`${api}.release()`);
  await step(page, 5);
  expect((await state(page)).level).toBe(3);
});
