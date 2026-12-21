import { expect, test, type Page } from '@playwright/test';
import { Action } from '../src/core/input';
import type { PipState } from '../src/game/entities/pip';
import { chainIndexOf, routeInput } from '../src/game/levels/l02/route';
import { en, it } from './helpers/i18n';
import { collectErrors, open, state, step, waitReady } from './helpers/app';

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

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });

const player = (page: Page): Promise<Player> => page.evaluate<Player>(`${api}.player()`);
const skip = (page: Page): Promise<void> => page.evaluate(`${api}.skipDialogues()`);
const events = (page: Page): Promise<string[]> => page.evaluate<string[]>(`${api}.events()`);

/** Walks to the right edge of the canvas. */
async function toEdge(page: Page): Promise<void> {
  await page.evaluate(`${api}.hold(['right'])`);
  for (let i = 0; i < 60; i++) {
    await step(page, 10);
    if ((await player(page)).x >= 501) break;
  }
  await page.evaluate(`${api}.release()`);
}

/** One push cycle: hold right for 62 ticks, release, 2 ticks. */
async function pushCycle(page: Page): Promise<void> {
  await page.evaluate(`${api}.hold(['right'])`);
  await step(page, 62);
  await page.evaluate(`${api}.release()`);
  await step(page, 2);
}

/** Part A: three pushes, then the break dialogue (closed). */
async function breakEdge(page: Page): Promise<void> {
  await toEdge(page);
  for (let i = 0; i < 3; i++) await pushCycle(page);
  await step(page, 48);
  await skip(page);
}

/** Part B: the route controller (pure code of the project) climbs until Pip stands on chain element `until`. */
async function climb(page: Page, until: number, reachedStart = -1): Promise<number> {
  let reached = reachedStart;
  let ticks = 0;
  for (; ticks < 2400; ticks++) {
    const s = await page.evaluate<{ p: Player; open: boolean }>(
      `({ p: ${api}.player(), open: ${api}.dialogue().open })`,
    );
    if (s.open) {
      await skip(page);
      continue;
    }
    expect(s.p.where).toBe('page');
    const pip = { x: s.p.x, y: s.p.y, vy: s.p.vy, grounded: s.p.onGround } as unknown as PipState;
    const idx = chainIndexOf(pip);
    if (idx !== null && idx >= 0) reached = Math.max(reached, idx);
    if (idx === until) break;
    const mask = routeInput(pip, reached);
    const names = [
      mask & Action.Left ? 'left' : '',
      mask & Action.Right ? 'right' : '',
      mask & Action.Jump ? 'jump' : '',
    ].filter(Boolean);
    await page.evaluate(
      `(() => { ${api}.release(); ${api}.hold(${JSON.stringify(names)}); ${api}.step(1); })()`,
    );
  }
  await page.evaluate(`${api}.release()`);
  expect(ticks).toBeLessThan(2400);
  return ticks;
}

/** The whole level without asserting on the way; returns the climb ticks and Pip's final position. */
async function playToTop(page: Page): Promise<{ ticks: number; end: Player }> {
  await breakEdge(page);
  const ticks = await climb(page, 5);
  return { ticks, end: await player(page) };
}

test('level 2: the bot breaks the frame, climbs the site and clicks the link', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, `?level=2&${QUERY}&lang=it`);
  expect((await state(page)).level).toBe(2);
  await expect(page.getByTestId('frame-crack')).toHaveAttribute('data-cracks', '0');
  await toEdge(page);
  await pushCycle(page);
  await pushCycle(page);
  await expect(page.getByTestId('frame-crack')).toHaveAttribute('data-cracks', '2');
  await shot(page, 'l2-crack');
  await pushCycle(page);
  await step(page, 48);
  await skip(page);
  const p = await player(page);
  expect(p.where).toBe('page');
  expect([p.x, p.y]).toEqual([542, 594]);
  await shot(page, 'l2-page');
  const box = await page.getByTestId('canvas-host').boundingBox();
  const stage = await page.locator('#stage').boundingBox();
  if (!box || !stage) throw new Error('no boxes');
  expect(Math.abs(box.width - 512 * (stage.width / 1024))).toBeLessThan(1.5);

  await page.getByTestId('l2-link').click();
  const early = await events(page);
  expect(early).toContain('link:wait');
  expect(early).toContain('bubble:l02.wait.01');
  expect((await state(page)).level).toBe(2);

  await climb(page, 0);
  await skip(page);
  await expect(page.getByTestId('site-e2')).toContainText('000004');
  await climb(page, 5, 0);
  expect((await player(page)).where).toBe('page');
  await skip(page);
  expect(await page.evaluate(`${api}.entity('link').armed`)).toBe(true);
  await shot(page, 'l2-top');

  await page.getByTestId('l2-link').click();
  expect(await events(page)).toContain('link:ok');
  await skip(page);
  await step(page, 60);
  expect((await state(page)).level).toBe(3);
  expect(errors).toEqual([]);
});

for (const size of [
  { width: 900, height: 600 },
  { width: 1600, height: 1000 },
]) {
  test(`level 2: same ticks and position at ${String(size.width)} x ${String(size.height)}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await open(page, `?level=2&${QUERY}&lang=it`);
    const result = await playToTop(page);
    expect(result.ticks).toBeLessThan(2400);
    expect(result.end.where).toBe('page');
    await skip(page);
    const stage = await page.locator('#stage').boundingBox();
    const e7 = await page.getByTestId('site-e7').boundingBox();
    if (!stage || !e7) throw new Error('no boxes');
    const s = stage.width / 1024;
    expect(Math.abs(e7.x - stage.x - 820 * s)).toBeLessThanOrEqual(1);
    expect(Math.abs(e7.y - stage.y - 152 * s)).toBeLessThanOrEqual(1);
    // The simulation does not depend on the scale: the reference run is the first viewport.
    test.info().annotations.push({
      type: 'result',
      description: `${String(result.ticks)} ${String(result.end.x)} ${String(result.end.y)}`,
    });
  });
}

test('level 2: ticks and final position are identical at every scale', async ({ browser }) => {
  const runs: string[] = [];
  for (const size of [
    { width: 900, height: 600 },
    { width: 1600, height: 1000 },
  ]) {
    const ctx = await browser.newContext({ viewport: size });
    const page = await ctx.newPage();
    await open(page, `?level=2&${QUERY}&lang=it`);
    const r = await playToTop(page);
    runs.push(`${String(r.ticks)} ${String(r.end.x)} ${String(r.end.y)}`);
    await ctx.close();
  }
  expect(runs[1]).toBe(runs[0]);
});

test('level 2: reload on the page resumes with Pip on the footer and the counter at 4', async ({ page }) => {
  await open(page, `?level=2&checkpoint=page&${QUERY}&lang=it`);
  expect((await player(page)).where).toBe('page');
  await climb(page, 0);
  await skip(page);
  await page.reload();
  await waitReady(page);
  const s = await state(page);
  expect(s.level).toBe(2);
  expect((s as unknown as { checkpoint: string }).checkpoint).toBe('page');
  const p = await player(page);
  expect(p.where).toBe('page');
  expect([p.x, p.y]).toEqual([542, 594]);
  await expect(page.getByTestId('site-e2')).toContainText('000004');
  expect((await events(page)).some((e) => e.startsWith('dialogue:l02.counter'))).toBe(false);
});

test('level 2: a crack is saved and survives a reload', async ({ page }) => {
  await open(page, `?level=2&${QUERY}&lang=it`);
  await toEdge(page);
  await pushCycle(page);
  await expect(page.getByTestId('frame-crack')).toHaveAttribute('data-cracks', '1');
  await page.reload();
  await waitReady(page);
  const s = (await state(page)) as unknown as { levelState: { cracks: number } };
  expect(s.levelState.cracks).toBe(1);
  await expect(page.getByTestId('frame-crack')).toHaveAttribute('data-cracks', '1');
});

test('level 2: the site texts follow the language', async ({ page }) => {
  await open(page, `?level=2&${QUERY}&lang=en`);
  await expect(page.getByTestId('site-e8')).toHaveText(en('sito.level2'));
  await expect(page.getByTestId('site-e7')).toHaveText(en('sito.nav'));
  expect(it('sito.level2')).not.toBe(en('sito.level2'));
});
