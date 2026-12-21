import { expect, test, type Page } from '@playwright/test';
import { L01_MAP } from '../src/game/levels/l01/data';
import { it, en } from './helpers/i18n';
import { collectErrors, open, state, step } from './helpers/app';

const api = 'window.__STILL_HERE_TEST__';

/**
 * In-page bot without hesitation: runs right and jumps before gaps, steps and Blobbos.
 * It stops when the flag sequence starts or after `maxTicks`. Returns the ticks spent.
 */
const BOT = `((maxTicks, map) => {
  const T = window.__STILL_HERE_TEST__;
  // Top row of the contiguous solid column (18 = hole).
  const top = (col) => {
    let r = 18;
    while (r > 0 && '#=?'.includes(map[r - 1][col] ?? '.')) r--;
    return r;
  };
  // Bunny-hop zones where the Blobbos walk towards Pip.
  const zones = [[17.5, 24.5], [44, 50.5], [60, 68]];
  let n = 0;
  let air = false;
  while (n < maxTicks) {
    const p = T.player();
    if (!p) break;
    if (T.events().some((e) => e.startsWith('dialogue:l01.twist') || e === 'flag')) break;
    const cur = Math.floor(p.x / 16);
    const dist = (cur + 1) * 16 - p.x;
    const next = top(cur + 1);
    let jump = (next === 18 && dist < 11) || (next < top(cur) && dist < 12);
    const col = p.x / 16;
    for (const [a, b] of zones) if (col > a && col < b) jump = true;
    T.release();
    if (jump && p.onGround) air = true;
    else if (p.onGround) air = false;
    T.hold(air ? ['right', 'jump'] : ['right']);
    T.step(1);
    n++;
  }
  T.release();
  return n;
})`;

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('[data-testid="canvas-host"] canvas').screenshot({ path: `e2e/__screenshots__/${name}.png` });

const dialogueKey = (page: Page): Promise<string | null> =>
  page.evaluate<string | null>(`${api}.dialogue().key`);

/** Runs the bot from the start of the level to the flag and returns the ticks it needed. */
async function runBot(page: Page): Promise<number> {
  return page.evaluate<number>(`${BOT}(4200, ${JSON.stringify(L01_MAP)})`);
}

/**
 * Steps and advances the dialogue until `key` is shown (calling `onKey` for every new key).
 * Fails after `maxTicks` ticks.
 */
async function playUntil(page: Page, key: string, maxTicks = 3000): Promise<void> {
  let spent = 0;
  let last: string | null = null;
  while (spent < maxTicks) {
    const k = await dialogueKey(page);
    if (k === key) return;
    if (k !== null && k !== last) {
      last = k;
      await page.evaluate(`${api}.advanceDialogue()`);
    } else if (k !== null) {
      await page.evaluate(`${api}.advanceDialogue()`);
      await step(page, 1);
      spent += 1;
    } else {
      await step(page, 5);
      spent += 5;
    }
  }
  throw new Error(`dialogue ${key} not reached`);
}

test('level 1: banner, start and walking draw without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?level=1&manual=1&fast=1');
  expect((await state(page)).level).toBe(1);
  await step(page, 30);
  await shot(page, 'l1-start');
  await page.evaluate(`${api}.hold(['right'])`);
  await step(page, 60);
  await page.evaluate(`${api}.release()`);
  const p = await page.evaluate(`${api}.player()`);
  expect((p as { x: number }).x).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test('level 1: bot from P to the flag, dialogue, name Ada, level 2', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?level=1&manual=1&fast=1&lang=it');
  const ticks = await runBot(page);
  expect(ticks).toBeLessThanOrEqual(4200);
  expect((await page.evaluate<string[]>(`${api}.events()`)).includes('flag')).toBe(true);
  await step(page, 120);
  await shot(page, 'l1-flag');
  await playUntil(page, 'l01.twist.05');
  await step(page, 20);
  await shot(page, 'l1-look');
  await playUntil(page, 'l01.twist.09');
  await page.evaluate(`(() => { for (let i = 0; i < 6; i++) ${api}.advanceDialogue(); })()`);
  await expect(page.getByTestId('name-input')).toBeFocused();
  await page.getByTestId('name-input').fill('Ada');
  await shot(page, 'l1-name');
  await page.getByTestId('name-input').press('Enter');
  await expect(page.getByTestId('dialog-text')).toHaveText(it('l01.twist.10').replaceAll('{name}', 'Ada'));
  await page.evaluate(`(() => { for (let i = 0; i < 12; i++) ${api}.advanceDialogue(); })()`);
  await expect.poll(async () => (await state(page)).level).toBe(2);
  expect((await state(page)) as unknown as { name: string }).toMatchObject({ name: 'Ada' });
  const log = await page.evaluate<string[]>(`${api}.events()`);
  const order = log.filter((e) => e.startsWith('dialogue:l01') || ['name-prompt', 'complete'].includes(e));
  expect(order.indexOf('name-prompt')).toBeGreaterThan(order.indexOf('dialogue:l01.twist.09'));
  expect(order.indexOf('complete')).toBeGreaterThan(order.indexOf('dialogue:l01.twist.13'));
  expect(errors).toEqual([]);
});

test('level 1: the twist (l01.twist.07) comes in less than 120 s of play with fast=0 @lungo', async ({
  page,
}) => {
  await open(page, '?level=1&manual=1&lang=it');
  const start = (await state(page)).tick;
  await runBot(page);
  await playUntil(page, 'l01.twist.07', 7200);
  const spent = (await state(page)).tick - start;
  expect(spent).toBeLessThan(7200);
});

test('level 1: the flag sequence shows the clear message', async ({ page }) => {
  await open(page, '?level=1&checkpoint=flag&manual=1&fast=1&lang=it');
  await step(page, 70);
  await shot(page, 'l1-flag-clear');
});

test('level 1: checkpoint=c1 starts Pip past the start, not at P', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1');
  const start = await page.evaluate<{ x: number }>(`${api}.player()`);
  await open(page, '?level=1&checkpoint=c1&manual=1&fast=1');
  const c1 = await page.evaluate<{ x: number }>(`${api}.player()`);
  expect(c1.x).toBeGreaterThan(start.x + 200);
});

for (const [lang, tr, expected] of [
  ['it', it, 'Giocatore'],
  ['en', en, 'Player'],
] as const) {
  test(`level 1: "prefer not to say" gives the default name (${lang})`, async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, `?level=1&checkpoint=flag&manual=1&fast=1&lang=${lang}`);
    await step(page, 400);
    await playUntil(page, 'l01.twist.09');
    await page.evaluate(`(() => { for (let i = 0; i < 6; i++) ${api}.advanceDialogue(); })()`);
    await page.getByTestId('name-skip').click();
    expect(tr('ui.name.default')).toBe(expected);
    await expect(page.getByTestId('dialog-text')).toHaveText(
      tr('l01.twist.10_skip').replaceAll('{name}', expected),
    );
    await page.evaluate(`(() => { for (let i = 0; i < 12; i++) ${api}.advanceDialogue(); })()`);
    await expect.poll(async () => (await state(page)).level).toBe(2);
    expect((await state(page)) as unknown as { name: string }).toMatchObject({ name: expected });
    expect(errors).toEqual([]);
  });
}
