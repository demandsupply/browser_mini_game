/** Shared steps of the level 9 specs (rooms 2-6), driven through the test API in manual mode. */
import { expect, type Page } from '@playwright/test';
import { state, step } from './app';

export const api = 'window.__STILL_HERE_TEST__';

export interface Player {
  x: number;
  y: number;
  onGround: boolean;
}

export const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
export const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
export const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
export const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
export const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
export const checkpoint = async (page: Page): Promise<string | null> =>
  ((await state(page)) as unknown as { checkpoint: string | null }).checkpoint;

export async function walkUntil(page: Page, cond: (p: Player) => boolean, max = 1500): Promise<void> {
  await ev(page, `${api}.hold(['right'])`);
  for (let i = 0; i < max; i += 4) {
    await step(page, 4);
    if (cond(await player(page))) break;
  }
  await ev(page, `${api}.release()`);
}

export async function press(page: Page, action: string): Promise<void> {
  await ev(page, `${api}.hold(['${action}'])`);
  await step(page, 2);
  await ev(page, `${api}.release()`);
}

/** Room 2: the window is made narrow, then wide again (the Royal Wall). */
export async function resizeTo(page: Page, width: number, w: number): Promise<void> {
  await page.setViewportSize({ width, height: 700 });
  await expect
    .poll(async () => {
      await step(page, 1);
      return (await entity<{ w: number }>(page, 'world')).w;
    })
    .toBe(w);
}

/** Room 2 (after the dialogue): narrow the beam, widen the rope, reach the door. */
export async function playRoom2(page: Page): Promise<void> {
  await resizeTo(page, 760, 347);
  await step(page, 30);
  const beam = await entity<{ x0: number; x1: number }>(page, 'beam');
  await walkUntil(page, (p) => p.x > beam.x1 + 1);
  await resizeTo(page, 1280, 585);
  const rope = await entity<{ x0: number; x1: number }>(page, 'rope');
  await walkUntil(page, (p) => p.x + 5 > (rope.x0 + rope.x1) / 2);
  const door = await entity<{ x: number }>(page, 'door');
  await walkUntil(page, (p) => Math.abs(p.x + 5 - door.x) <= 4);
  await press(page, 'interact');
  await step(page, 2);
}

/** Room 3: walks to the lever, pulls it, crosses the bridge and enters the door. */
export async function finishRoom3(page: Page): Promise<void> {
  await walkUntil(page, (p) => p.x + 5 >= 166);
  await step(page, 20);
  await press(page, 'interact');
  await expect.poll(async () => (await entity<{ full: boolean }>(page, 'bridge')).full).toBe(false);
  await step(page, 70);
  expect(await entity<{ full: boolean }>(page, 'bridge')).toMatchObject({ full: true });
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 2);
}

/** Room 4: dialogues, countdown to 1, last dialogue: the room is armed and saved. */
export async function armRoom4(page: Page): Promise<void> {
  await expect(page.getByTestId('dialog')).toBeVisible();
  await skip(page);
  await step(page, 2);
  await expect(page.getByTestId('l9-countdown')).toHaveText('10');
  await step(page, 60 * 9 + 5);
  await expect(page.getByTestId('l9-countdown')).toHaveText('1');
  await skip(page);
  await step(page, 2);
}

/** One hop to the right: jump held for `jumpTicks`, right released near `target` (centre x); returns y once landed. */
export async function hop(page: Page, target: number, jumpTicks: number): Promise<number> {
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

/** Room 5: walks to the base, waits for the ghosts, climbs the ladder and enters the door (the note is closed). */
export async function climbRoom5(page: Page, echoes: number): Promise<void> {
  await walkUntil(page, (p) => p.x + 5 >= 8 * 16 + 4);
  await step(page, 60 + 18 * 7 + 10);
  expect(await entity<{ count: number }>(page, 'ghosts')).toMatchObject({ count: 7, formed: true });
  const list = (await entity<{ list: { echo: boolean }[] }>(page, 'ghosts')).list;
  expect(list.map((g) => g.echo)).toEqual(Array.from({ length: 7 }, (_, i) => i < echoes));
  await skip(page);
  await step(page, 2);
  for (let i = 0; i < 8; i++) {
    const target = i < 7 ? (9 + 2 * i) * 16 + 8 : 22 * 16 + 8;
    const jumpTicks = i < 7 ? 5 : 22;
    const y = await hop(page, target, jumpTicks);
    const top = i < 7 ? (14 - i) * 16 : 6 * 16;
    expect(y, `hop ${String(i)}`).toBe(top - 15);
  }
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await expect(page.getByTestId('note')).toBeVisible();
  await page.getByTestId('note-close').click();
  await step(page, 2);
  await walkUntil(page, (p) => p.x + 5 >= 29 * 16 + 6);
  await press(page, 'interact');
  await step(page, 2);
}

/**
 * Room 6: climbs the step and the throne platform (right held, jump held for 30 of every 40 ticks near the step), waits
 * for the first dialogue and returns when the line of code is there.
 */
export async function climbThrone(page: Page): Promise<void> {
  await page.evaluate(() => {
    const t = (
      window as unknown as {
        __STILL_HERE_TEST__: {
          hold(a: string[]): void;
          release(): void;
          step(n: number): void;
          player(): { x: number } | null;
          entity(n: string): { state?: string } | null;
        };
      }
    ).__STILL_HERE_TEST__;
    for (let i = 0; i < 400 && t.entity('throne')?.state === 'climb'; i++) {
      const x = t.player()?.x ?? 0;
      const near = x + 10 > 272 - 14 && x < 340;
      t.release();
      t.hold(near && i % 40 < 30 ? ['right', 'jump'] : ['right']);
      t.step(1);
    }
    t.release();
  });
  await expect(page.getByTestId('dialog')).toBeVisible();
}

/** Room 6: walks left under the line and jumps until Pip lands on it (the value changes). */
export async function jumpOnLine(page: Page): Promise<void> {
  await page.evaluate(() => {
    const t = (
      window as unknown as {
        __STILL_HERE_TEST__: {
          hold(a: string[]): void;
          release(): void;
          step(n: number): void;
          player(): { x: number } | null;
          entity(n: string): { state?: string } | null;
        };
      }
    ).__STILL_HERE_TEST__;
    for (let i = 0; i < 400 && t.entity('throne')?.state === 'line'; i++) {
      const x = t.player()?.x ?? 0;
      t.release();
      t.hold(x > 330 ? ['left'] : i % 40 < 30 ? ['jump'] : []);
      t.step(1);
    }
    t.release();
  });
}
