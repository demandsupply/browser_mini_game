import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, state, step, waitReady } from './helpers/app';
import { it } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';

interface Player {
  x: number;
  y: number;
  onGround: boolean;
}

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const checkpoint = async (page: Page): Promise<string | null> =>
  ((await state(page)) as unknown as { checkpoint: string | null }).checkpoint;
const SAVE_KEY = 'still-here.save.v1';

async function walkUntil(page: Page, cond: (p: Player) => boolean, max = 1500): Promise<void> {
  await ev(page, `${api}.hold(['right'])`);
  for (let i = 0; i < max; i += 2) {
    await step(page, 2);
    if (cond(await player(page))) break;
  }
  await ev(page, `${api}.release()`);
}

async function press(page: Page, action: string): Promise<void> {
  await ev(page, `${api}.hold(['${action}'])`);
  await step(page, 2);
  await ev(page, `${api}.release()`);
}

/** Dialogues, countdown to 1, last dialogue: the room is armed and saved. */
async function armRoom4(page: Page): Promise<void> {
  await expect(page.getByTestId('dialog')).toBeVisible();
  await skip(page);
  await step(page, 2);
  await expect(page.getByTestId('l9-countdown')).toHaveText('10');
  await step(page, 60 * 9 + 5);
  await expect(page.getByTestId('l9-countdown')).toHaveText('1');
  await skip(page);
  await step(page, 2);
}

test.describe('level 9, room 4 (the reset)', () => {
  test('countdown, reload, the room is solved', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, `?level=9&checkpoint=r4&${QUERY}`);
    await step(page, 3);
    await armRoom4(page);
    await step(page, 120);
    await expect(page.getByTestId('l9-countdown')).toHaveText('1');
    expect((await entity<{ phase: string }>(page, 'countdown')).phase).toBe('armed');
    expect((await state(page)).levelState).toMatchObject({ room: 4, r4armed: true });
    await shot(page, 'l9-countdown');

    await page.reload();
    await waitReady(page);
    await step(page, 3);
    await expect(page.getByTestId('dialog')).toBeVisible();
    await skip(page);
    await step(page, 3);
    await expect(page.getByTestId('l9-countdown')).toBeHidden();
    expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: true });
    await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
    await press(page, 'interact');
    await step(page, 2);
    expect((await entity<{ n: number }>(page, 'room')).n).toBe(5);
    expect(await checkpoint(page)).toBe('r5');
    expect(errors).toEqual([]);
  });

  test('the aid button reloads the room', async ({ page }) => {
    await open(page, `?level=9&checkpoint=r4&${QUERY}&hintScale=0.01`);
    await step(page, 3);
    await armRoom4(page);
    for (let i = 0; i < 200; i++) {
      await step(page, 30);
      if ((await ev<{ unlocked: number }>(page, `${api}.hints()`)).unlocked === 3) break;
    }
    await expect(page.getByTestId('l9-reload')).toBeVisible();
    await Promise.all([page.waitForEvent('load'), page.getByTestId('l9-reload').click()]);
    await waitReady(page);
    await step(page, 3);
    await expect(page.getByTestId('l9-countdown')).toBeHidden();
    expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: false });
    await skip(page);
    await step(page, 3);
    expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: true });
  });
});

/** One hop to the right: jump held for `jumpTicks`, right released near `target` (centre x); returns y once landed. */
async function hop(page: Page, target: number, jumpTicks: number): Promise<number> {
  return page.evaluate(
    ({ target, jumpTicks }) => {
      const t = (
        window as unknown as {
          __STILL_HERE_TEST__: {
            hold(a: string[]): void;
            release(): void;
            step(n: number): void;
            player(): { x: number; y: number; onGround: boolean } | null;
          };
        }
      ).__STILL_HERE_TEST__;
      let right = true;
      for (let k = 0; k < 120; k++) {
        const keys: string[] = [];
        if (right) keys.push('right');
        if (k < jumpTicks) keys.push('jump');
        t.release();
        t.hold(keys);
        t.step(1);
        const p = t.player();
        if (!p) break;
        if (p.x + 5 >= target - 2) right = false;
        if (k > 4 && p.onGround) {
          // Let the slide stop.
          t.release();
          t.step(30);
          return t.player()?.y ?? 0;
        }
      }
      t.release();
      return t.player()?.y ?? 0;
    },
    { target, jumpTicks },
  );
}

/** Walks to the base, waits for the ghosts, climbs the ladder hopping to the right and enters the door. */
async function climbRoom5(page: Page, echoes: number): Promise<void> {
  await walkUntil(page, (p) => p.x + 5 >= 8 * 16 + 4);
  await step(page, 60 + 18 * 7 + 10);
  expect(await entity<{ count: number }>(page, 'ghosts')).toMatchObject({ count: 7, formed: true });
  const list = (await entity<{ list: { echo: boolean }[] }>(page, 'ghosts')).list;
  expect(list.map((g) => g.echo)).toEqual(Array.from({ length: 7 }, (_, i) => i < echoes));
  await skip(page);
  await step(page, 2);
  await shot(page, 'l9-ghosts');
  // Ladder: seven hops (one tile up, two to the right), then the ledge (two tiles up).
  for (let i = 0; i < 8; i++) {
    const target = i < 7 ? (9 + 2 * i) * 16 + 8 : 22 * 16 + 8;
    const jumpTicks = i < 7 ? 5 : 22;
    const y = await hop(page, target, jumpTicks);
    const top = i < 7 ? (14 - i) * 16 : 6 * 16;
    expect(y, `hop ${String(i)}`).toBe(top - 15);
  }
  // The note N6 opens by itself when Pip walks over it.
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await expect(page.getByTestId('note')).toBeVisible();
  await expect(page.getByTestId('note-text')).toHaveText(it('note.n6.body').replaceAll('\\n', '\n'));
  expect(await ev<string[]>(page, `${api}.state().notesFound`)).toContain('n6');
  await page.getByTestId('note-close').click();
  await step(page, 2);
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 2);
}

test.describe('level 9, room 5 (the echoes)', () => {
  test('without saved echoes the ladder is made of ancestors', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, `?level=9&checkpoint=r5&${QUERY}`);
    await step(page, 3);
    await expect(page.getByTestId('dialog')).toBeVisible();
    await skip(page);
    await step(page, 2);
    await climbRoom5(page, 0);
    expect((await entity<{ n: number }>(page, 'room')).n).toBe(6);
    expect(await checkpoint(page)).toBe('r6');
    expect(errors).toEqual([]);
  });

  test('with saved echoes the first ghosts are echoes', async ({ page }) => {
    await open(page, `?level=9&checkpoint=r5&${QUERY}`);
    await step(page, 3);
    await page.evaluate((key) => {
      const s = JSON.parse(localStorage.getItem(key) ?? '{}') as { ghosts: unknown[] };
      s.ghosts = [
        { cycle: 1, ticks: 5, rle: [[1, 5]] },
        { cycle: 2, ticks: 5, rle: [[1, 5]] },
      ];
      localStorage.setItem(key, JSON.stringify(s));
    }, SAVE_KEY);
    await page.reload();
    await waitReady(page);
    await step(page, 3);
    await skip(page);
    await step(page, 2);
    await climbRoom5(page, 2);
    expect((await entity<{ n: number }>(page, 'room')).n).toBe(6);
  });
});
