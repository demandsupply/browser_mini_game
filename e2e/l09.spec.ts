import { expect, test, type Page } from '@playwright/test';
import { newRouteMem, routeL9, type RouteObs } from '../src/game/levels/l09/route';
import { Action } from '../src/core/input';
import { collectErrors, open, state, step, waitReady } from './helpers/app';
import { it } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1';
const CODE = /(\d) - (\d) - (\d) - (\d)/;

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const skip = (page: Page): Promise<void> => page.evaluate(`${api}.skipDialogues()`);
const where = (page: Page): Promise<string> => page.evaluate<string>(`${api}.player().where`);
const entity = <T>(page: Page, name: string): Promise<T> => page.evaluate<T>(`${api}.entity('${name}')`);

const names = (mask: number): string[] =>
  [
    mask & Action.Left ? 'left' : '',
    mask & Action.Right ? 'right' : '',
    mask & Action.Jump ? 'jump' : '',
    mask & Action.Interact ? 'interact' : '',
  ].filter(Boolean);

interface Snap extends RouteObs {
  dlg: string | null;
  wave: { n: number; phase: string };
  boltCount: number;
  where: string;
  roomN: number;
}

const SNAP = `({ phase: ${api}.entity('room').phase, roomN: ${api}.entity('room').n, pip: ${api}.player(),
  bolts: (${api}.entity('bolts') ?? {}).list ?? [], shocks: (${api}.entity('shocks') ?? {}).list ?? [], dlg: ${api}.dialogue().key,
  wave: ${api}.entity('wave') ?? { n: 0, phase: '' }, boltCount: (${api}.entity('bolts') ?? {}).count ?? 0, where: ${api}.player().where })`;

/** Observes the game; with a mask, first applies it and advances one tick (one round trip per tick). */
function observe(page: Page, mask: number | null): Promise<Snap> {
  const apply =
    mask === null ? '' : `${api}.release(); ${api}.hold(${JSON.stringify(names(mask))}); ${api}.step(1);`;
  return page.evaluate<Snap>(`(() => { ${apply} return ${SNAP}; })()`);
}

/** Drives the shared controller until `stop` is true; `each` sees every snapshot. Returns the tick count. */
async function drive(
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

async function readCode(page: Page): Promise<string> {
  for (let i = 0; i < 80; i++) {
    const m = CODE.exec(await page.title());
    if (m) return `${m[1] ?? ''}${m[2] ?? ''}${m[3] ?? ''}${m[4] ?? ''}`;
    await step(page, 15);
  }
  throw new Error('the code never appeared in the title');
}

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
