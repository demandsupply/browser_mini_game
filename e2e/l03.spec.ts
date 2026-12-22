import { expect, test, type Page } from '@playwright/test';
import { newRouteMem, routeL3, type RouteMem, type RouteObs } from '../src/game/levels/l03/route';
import { Action } from '../src/core/input';
import { captureLogs, collectErrors, open, state, step, waitReady } from './helpers/app';
import { en, it, printed } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1';

interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  where: string;
}
interface Light {
  x: number;
  dir: number;
  t: number;
  on: boolean;
  halfWidth: number;
}

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const player = (page: Page): Promise<Player> => page.evaluate<Player>(`${api}.player()`);
const light = (page: Page): Promise<Light> => page.evaluate<Light>(`${api}.entity('light')`);
const skip = (page: Page): Promise<void> => page.evaluate(`${api}.skipDialogues()`);
const events = (page: Page): Promise<string[]> => page.evaluate<string[]>(`${api}.events()`);
const favicon = (page: Page): Promise<string> =>
  page.evaluate(() => document.querySelector<HTMLLinkElement>('link[rel~="icon"]')?.href ?? '');
const CODE = /(\d) - (\d) - (\d) - (\d)/;

const names = (mask: number): string[] =>
  [
    mask & Action.Left ? 'left' : '',
    mask & Action.Right ? 'right' : '',
    mask & Action.Jump ? 'jump' : '',
  ].filter(Boolean);

/** Plays the introduction up to the lit searchlight. */
async function toLight(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    await step(page, 60);
    await skip(page);
    const l = await light(page);
    if (l.on) return;
  }
  throw new Error('the light never came on');
}

/** The route controller (pure code of the project) takes Pip from P to the title. */
async function toTitle(page: Page, mem: RouteMem = newRouteMem()): Promise<{ nook: boolean; ticks: number }> {
  let nook = false;
  let ticks = 0;
  for (; ticks < 3000; ticks++) {
    if (await page.getByTestId('note-close').isVisible()) {
      await page.getByTestId('note-close').click();
      continue;
    }
    const obs = await page.evaluate<RouteObs>(`({ pip: ${api}.player(), light: ${api}.entity('light') })`);
    if ((await page.evaluate<string>(`${api}.player().where`)) === 'title') break;
    const mask = routeL3(obs, mem);
    if (mem.stage === 'hide') nook = true;
    await page.evaluate(
      `(() => { ${api}.release(); ${api}.hold(${JSON.stringify(names(mask))}); ${api}.step(1); })()`,
    );
  }
  await page.evaluate(`${api}.release()`);
  expect(ticks).toBeLessThan(3000);
  return { nook, ticks };
}

/** Reads the code from the tab title only. */
async function readCode(page: Page): Promise<string> {
  for (let i = 0; i < 80; i++) {
    const m = CODE.exec(await page.title());
    if (m) return `${m[1] ?? ''}${m[2] ?? ''}${m[3] ?? ''}${m[4] ?? ''}`;
    await step(page, 15);
  }
  throw new Error('the code never appeared in the title');
}

test('level 3: the bot hides from the light, climbs, reads the code and leaves by the door', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const logs = captureLogs(page);
  await open(page, `?level=3&${QUERY}&lang=it`);
  expect((await state(page)).level).toBe(3);
  expect(printed(logs, it, 'console.l03')).toBe(false);
  expect(await page.title()).toBe(it('titolo.level').replace('{n}', '3'));
  const iconBefore = await favicon(page);

  for (let i = 0; i < 40; i++) {
    await step(page, 30);
    if ((await page.evaluate<string | null>(`${api}.dialogue().key`)) === 'l03.king.01') break;
  }
  expect(await page.evaluate<string | null>(`${api}.dialogue().key`)).toBe('l03.king.01');
  await shot(page, 'l3-king');
  await toLight(page);
  await shot(page, 'l3-light');

  const run = await toTitle(page);
  expect(run.nook).toBe(true);
  // GDD 9.2: console.l03 prints when Pip enters the tube.
  expect(printed(logs, it, 'console.l03')).toBe(true);
  expect((await player(page)).where).toBe('title');
  await expect(page.getByTestId('keypad')).toBeVisible();
  await shot(page, 'l3-keypad');
  expect(await favicon(page)).not.toBe(iconBefore);
  expect(await favicon(page)).toMatch(/^data:image\/png/);

  const code = await readCode(page);
  expect(code).toMatch(/^[1-9]{4}$/);
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.right'));
  expect(await events(page)).toContain('keypad:right');
  await step(page, 130);
  expect(await page.evaluate(`${api}.entity('gate').open`)).toBe(true);
  expect((await player(page)).where).toBe('canvas');
  expect(await page.title()).toBe(it('titolo.level').replace('{n}', '3'));

  // The second nook is a wall for walkers: stand still before it, then jump on its roof (as the route does).
  await page.evaluate(`${api}.hold(['right'])`);
  for (let i = 0; i < 120; i++) {
    await step(page, 1);
    if ((await player(page)).x + 5 >= 258) break;
  }
  await page.evaluate(`${api}.release()`);
  for (let i = 0; i < 60 && Math.abs((await player(page)).vx) >= 1; i++) await step(page, 1);
  await page.evaluate(`${api}.hold(['right', 'jump'])`);
  for (let i = 0; i < 120; i++) {
    await step(page, 1);
    const p = await player(page);
    if (p.onGround && p.y <= 192 - 15 + 0.5) break;
  }
  await page.evaluate(`${api}.release()`);
  await page.evaluate(`${api}.hold(['right'])`);
  for (let i = 0; i < 120; i++) {
    await step(page, 5);
    const p = await player(page);
    if (p.x + 5 >= 30 * 16 + 4) break;
  }
  await page.evaluate(`${api}.release()`);
  await page.evaluate(`${api}.hold(['interact'])`);
  await step(page, 5);
  await page.evaluate(`${api}.release()`);
  await step(page, 5);
  expect((await state(page)).level).toBe(4);
  expect(errors).toEqual([]);
});

test('level 3: a wrong code is refused', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  await step(page, 5);
  await expect(page.getByTestId('keypad')).toBeVisible();
  await page.keyboard.type('0000');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keypad-display')).toHaveText(it('ui.keypad.wrong'));
  await expect(page.getByTestId('bubble')).toHaveText(it('l03.wrong.01'));
  expect((await state(page)).level).toBe(3);
  const log = await events(page);
  expect(log.filter((e) => e === 'keypad:wrong')).toHaveLength(1);
  expect(log).not.toContain('keypad:right');
});

test('level 3: the favicon becomes the face of Pip and blinks', async ({ page }) => {
  await open(page, `?level=3&${QUERY}&lang=it`);
  await step(page, 2);
  const coin = await favicon(page);
  await toLight(page);
  const run = await toTitle(page);
  expect(run.ticks).toBeLessThan(3000);
  const face = await favicon(page);
  expect(face).toMatch(/^data:image\/png/);
  expect(face).not.toBe(coin);
  await step(page, 180);
  expect(await favicon(page)).not.toBe(face);
});

test('level 3: reloading in the title keeps the code', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  const first = await readCode(page);
  const saved = (await state(page)).levelState as unknown as { code: string };
  expect(saved.code).toBe(first);
  await page.reload();
  await waitReady(page);
  await expect(page.getByTestId('keypad')).toBeVisible();
  expect((await player(page)).where).toBe('title');
  expect(await readCode(page)).toBe(first);
  expect(((await state(page)).levelState as unknown as { code: string }).code).toBe(first);
});

test('level 3: the title follows the language one step later', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&${QUERY}&lang=it`);
  await step(page, 20);
  const before = await page.title();
  await page.getByTestId('lang-toggle').getByText('EN').click();
  expect(await page.title()).toBe(before);
  let found = false;
  for (let i = 0; i < 80 && !found; i++) {
    await step(page, 15);
    const t = await page.title();
    found = t.includes('code is') || t.includes('Pip is here');
  }
  expect(found).toBe(true);
  expect(en('ui.keypad.clear')).toBe('Clear');
  await expect(page.getByTestId('keypad-clear')).toHaveText('Clear');
});

test('level 3: with the S3 aid the title is copied under the keypad', async ({ page }) => {
  await open(page, `?level=3&checkpoint=title&hintScale=0.01&${QUERY}&lang=it`);
  for (let i = 0; i < 200; i++) {
    await step(page, 30);
    if ((await page.evaluate<{ unlocked: number }>(`${api}.hints()`)).unlocked === 3) break;
  }
  expect((await page.evaluate<{ unlocked: number }>(`${api}.hints()`)).unlocked).toBe(3);
  const mirror = page.getByTestId('title-mirror');
  await expect(mirror).toBeVisible();
  expect(await mirror.textContent()).toBe(await page.title());
});

test('level 3: the light sends Pip back to the start', async ({ page }) => {
  await open(page, `?level=3&${QUERY}&lang=it`);
  await toLight(page);
  const before = (await state(page)).levelState;
  const start = await player(page);
  await page.evaluate(`${api}.hold(['right'])`);
  let died = false;
  for (let i = 0; i < 600 && !died; i++) {
    if (await page.getByTestId('note-close').isVisible()) {
      await page.getByTestId('note-close').click();
      continue;
    }
    await step(page, 1);
    if ((await player(page)).x + 5 >= 96) await page.evaluate(`${api}.release()`);
    died = (await events(page)).includes('death');
  }
  await page.evaluate(`${api}.release()`);
  expect(died).toBe(true);
  await step(page, 31);
  const p = await player(page);
  expect(p.x).toBeCloseTo(start.x, 3);
  expect((await state(page)).levelState).toEqual(before);
});
