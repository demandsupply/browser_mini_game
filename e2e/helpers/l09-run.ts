/** Level 9 drivers shared by the level 9 specs and the full playthrough. */
import { expect, type BrowserContext, type Page } from '@playwright/test';
import { newRouteMem, routeL9, type RouteObs } from '../../src/game/levels/l09/route';
import { Action } from '../../src/core/input';
import { collectErrors, open, state, step, waitReady } from './app';
import {
  armRoom4,
  checkpoint as checkpointOf,
  climbRoom5,
  climbThrone,
  entity,
  finishRoom3,
  jumpOnLine,
  playRoom2,
  press,
  shot,
  skip,
  walkUntil,
} from './l09';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1';
const CODE = /(\d) - (\d) - (\d) - (\d)/;

export const names = (mask: number): string[] =>
  [
    mask & Action.Left ? 'left' : '',
    mask & Action.Right ? 'right' : '',
    mask & Action.Jump ? 'jump' : '',
    mask & Action.Interact ? 'interact' : '',
  ].filter(Boolean);

export interface Snap extends RouteObs {
  dlg: string | null;
  wave: { n: number; phase: string };
  boltCount: number;
  where: string;
  roomN: number;
}

export const SNAP = `({ phase: ${api}.entity('room').phase, roomN: ${api}.entity('room').n, pip: ${api}.player(),
  bolts: (${api}.entity('bolts') ?? {}).list ?? [], shocks: (${api}.entity('shocks') ?? {}).list ?? [], dlg: ${api}.dialogue().key,
  wave: ${api}.entity('wave') ?? { n: 0, phase: '' }, boltCount: (${api}.entity('bolts') ?? {}).count ?? 0, where: ${api}.player().where })`;

/** Observes the game; with a mask, first applies it and advances one tick (one round trip per tick). */
export function observe(page: Page, mask: number | null): Promise<Snap> {
  const apply =
    mask === null ? '' : `${api}.release(); ${api}.hold(${JSON.stringify(names(mask))}); ${api}.step(1);`;
  return page.evaluate<Snap>(`(() => { ${apply} return ${SNAP}; })()`);
}

/** Drives the shared controller until `stop` is true; `each` sees every snapshot. Returns the tick count. */
export async function drive(
  page: Page,
  mem: ReturnType<typeof newRouteMem>,
  stop: (s: Snap) => boolean,
  max: number,
  each?: (s: Snap) => Promise<void>,
): Promise<number> {
  let snap = await observe(page, null);
  let ticks = 0;
  for (; ticks < max && !stop(snap); ticks++) {
    if (each) await each(snap);
    snap = await observe(page, routeL9(snap, mem));
  }
  await page.evaluate(`${api}.release()`);
  return ticks;
}

export async function readCode(page: Page): Promise<string> {
  for (let i = 0; i < 80; i++) {
    const m = CODE.exec(await page.title());
    if (m) return `${m[1] ?? ''}${m[2] ?? ''}${m[3] ?? ''}${m[4] ?? ''}`;
    await step(page, 15);
  }
  throw new Error('the code never appeared in the title');
}

/** Room 1 from the banner to the door (the three waves, the title code, the walk to the door). */
export async function playRoom1(page: Page): Promise<void> {
  await step(page, 1);
  for (let i = 0; i < 10; i++) {
    await step(page, 30);
    if ((await page.evaluate<string | null>(`${api}.dialogue().key`)) === 'l09.intro.01') break;
  }
  await skip(page);
  const mem = newRouteMem();
  await drive(page, mem, (sn) => sn.dlg !== null, 3200);
  await skip(page);
  await step(page, 2);
  await drive(page, mem, (sn) => sn.where === 'title', 1500);
  await expect(page.getByTestId('keypad')).toBeVisible({ timeout: 15000 });
  const code = await readCode(page);
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await step(page, 140);
  await drive(page, mem, (sn) => sn.roomN !== 1, 1500);
}

/** Room 6 from the first step to the exit: throne, line, bow, door; ends in level 10. */
export async function playRoom6(page: Page): Promise<void> {
  await step(page, 2);
  await climbThrone(page);
  await skip(page);
  await step(page, 2);
  expect(await entity<{ visible: boolean; value: string }>(page, 'line')).toMatchObject({
    visible: true,
    value: 'true',
  });
  // The door is not usable while the king is there.
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 2);
  expect((await entity<{ n: number }>(page, 'room')).n).toBe(6);
  await jumpOnLine(page);
  await expect(page.getByTestId('dialog')).toBeVisible();
  expect(await entity<{ value: string }>(page, 'line')).toMatchObject({ value: 'false' });
  // Advance up to the line of the bow and take the picture.
  for (
    let i = 0;
    i < 20 && (await page.evaluate<string | null>(`${api}.dialogue().key`)) !== 'l09.t7.10';
    i++
  ) {
    await page.evaluate(`${api}.advanceDialogue()`);
  }
  expect(await entity<{ bowing: boolean }>(page, 'king')).toMatchObject({ bowing: true });
  await shot(page, 'l9-bow');
  await skip(page);
  await step(page, 2);
  expect(await entity<{ aside: boolean; angle: number }>(page, 'king')).toMatchObject({
    aside: true,
    angle: 0,
  });
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 4);
}

/** The whole level, bot included, from `?level=9` to level 10 with a reload in room 4. */
export async function fullRun(page: Page, context: BrowserContext, fresh = true, echoes = 0): Promise<void> {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  if (fresh) await open(page, `?level=9&${QUERY}&lang=it`);
  await playRoom1(page);
  expect(await checkpointOf(page)).toBe('r2');

  await expect(page.getByTestId('dialog')).toBeVisible();
  await skip(page);
  await step(page, 2);
  await playRoom2(page);
  expect(await checkpointOf(page)).toBe('r3');

  await expect(page.getByTestId('dialog')).toBeVisible();
  await skip(page);
  await step(page, 2);
  const other = await context.newPage();
  await open(other, `?${QUERY}&lang=it`);
  await expect(other.getByTestId('dup-overlay')).toBeVisible();
  await other.bringToFront();
  await other.getByTestId('dup-overlay').click({ position: { x: 5, y: 5 } });
  await expect.poll(async () => (await entity<{ watched: boolean }>(page, 'unwatched')).watched).toBe(false);
  await step(page, 150);
  await other.close();
  await page.bringToFront();
  await page.getByTestId('canvas-host').click({ position: { x: 20, y: 20 } });
  await expect.poll(async () => (await entity<{ watched: boolean }>(page, 'unwatched')).watched).toBe(true);
  await step(page, 2);
  await finishRoom3(page);
  expect(await checkpointOf(page)).toBe('r4');

  await step(page, 3);
  await armRoom4(page);
  await step(page, 120);
  await page.reload();
  await waitReady(page);
  await step(page, 3);
  await expect(page.getByTestId('dialog')).toBeVisible();
  await skip(page);
  await step(page, 3);
  expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: true });
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 2);
  expect(await checkpointOf(page)).toBe('r5');

  await expect(page.getByTestId('dialog')).toBeVisible();
  await skip(page);
  await step(page, 2);
  await climbRoom5(page, echoes);
  expect(await checkpointOf(page)).toBe('r6');

  await playRoom6(page);
  expect((await state(page)).level).toBe(10);
  expect(errors).toEqual([]);
}
