import { expect, test, type Page } from '@playwright/test';
import { captureLogs, collectErrors, open, state, step, waitReady } from './helpers/app';
import { it, printed } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';

interface Player {
  x: number;
  y: number;
  onGround: boolean;
}
interface Key {
  state: 'ground' | 'carried';
}

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
const dialogueKey = (page: Page): Promise<string | null> =>
  ev<{ key: string | null }>(page, `${api}.dialogue()`).then((d) => d.key);
const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
const hold = (page: Page, a: string): Promise<void> => ev(page, `${api}.hold(['${a}'])`);
const release = (page: Page): Promise<void> => ev(page, `${api}.release()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const phase = async (page: Page): Promise<string> => (await entity<{ phase: string }>(page, 'level5')).phase;

/** Closes a note that opens by itself and steps in small batches until `cond`. */
async function until(page: Page, cond: () => Promise<boolean>, n = 4, max = 1500): Promise<void> {
  for (let i = 0; i < max; i += n) {
    if (await page.getByTestId('note-close').isVisible()) await page.getByTestId('note-close').click();
    await step(page, n);
    if (await cond()) return;
  }
}

async function walkUntil(page: Page, dir: string, cond: (p: Player) => boolean): Promise<void> {
  await hold(page, dir);
  await until(page, async () => cond(await player(page)));
  await release(page);
}

/** Waits for the banner, takes the key, lets the bridge fall and shows the window. */
async function takeKeyAndGetStuck(page: Page): Promise<void> {
  await step(page, 100);
  await hold(page, 'right');
  await until(page, async () => (await entity<Key>(page, 'key')).state === 'carried');
  await release(page);
  await until(page, async () => (await dialogueKey(page)) === 'l05.stuck.01', 10);
  await skip(page);
  await expect(page.getByTestId('l5-alert')).toBeVisible();
}

async function reachDoor(page: Page): Promise<void> {
  await walkUntil(page, 'left', (p) => p.x <= 70);
  await ev(page, `${api}.hold(['interact'])`);
  await step(page, 1);
  await release(page);
}

/** After the return scene: the dialogue is over, Pip goes to the door and the level ends. */
async function finishAtDoor(page: Page): Promise<void> {
  await skip(page);
  await reachDoor(page);
  await skip(page);
  await step(page, 10);
  expect((await state(page)).level).toBe(6);
}

async function expectBackScene(page: Page): Promise<void> {
  await until(page, async () => (await dialogueKey(page)) === 'l05.back.01', 10, 400);
  expect(await dialogueKey(page)).toBe('l05.back.01');
  await expect(page.getByTestId('dialog-text')).toContainText('Tester');
}

test('level 5: key, collapse, window, reload, return scene and door', async ({ page }) => {
  const errors = collectErrors(page);
  const logs = captureLogs(page);
  await open(page, `?level=5&${QUERY}`);
  expect(printed(logs, it, 'console.l05')).toBe(false);
  await takeKeyAndGetStuck(page);
  expect((await entity<{ fallen: number }>(page, 'bridge')).fallen).toBe(14);
  expect(await entity<{ open: boolean }>(page, 'alert')).toMatchObject({ open: true });
  const stuckAt = await player(page);
  await hold(page, 'right');
  await step(page, 30);
  await release(page);
  expect((await player(page)).x).toBe(stuckAt.x);
  await shot(page, 'l5-alert');
  await page.reload();
  await waitReady(page);
  // GDD 9.2: console.l05 prints after reloading level 5.
  await expect.poll(() => printed(logs, it, 'console.l05')).toBe(true);
  await expectBackScene(page);
  expect((await entity<{ fallen: number }>(page, 'bridge')).fallen).toBe(0);
  expect((await entity<Key>(page, 'key')).state).toBe('carried');
  await shot(page, 'l5-back');
  await finishAtDoor(page);
  const save = await page.evaluate(() => localStorage.getItem('still-here.save.v1'));
  expect((JSON.parse(save ?? '{}') as { stats: { reloads: number } }).stats.reloads).toBe(1);
  expect(errors).toEqual([]);
});

test('level 5: reloading again does not repeat the return scene', async ({ page }) => {
  await open(page, `?level=5&${QUERY}`);
  await takeKeyAndGetStuck(page);
  await page.reload();
  await waitReady(page);
  await expectBackScene(page);
  await skip(page);
  await page.reload();
  await waitReady(page);
  await step(page, 200);
  expect(await dialogueKey(page)).toBeNull();
  const p = await player(page);
  expect(p.x).toBeLessThan(10 * 16);
  expect((await entity<Key>(page, 'key')).state).toBe('carried');
  const save = await page.evaluate(() => localStorage.getItem('still-here.save.v1'));
  expect((JSON.parse(save ?? '{}') as { stats: { reloads: number } }).stats.reloads).toBe(2);
});

test('level 5: a new tab with "Continue" shows the return scene', async ({ context }) => {
  const p1 = await context.newPage();
  await open(p1, `?level=5&${QUERY}`);
  await takeKeyAndGetStuck(p1);
  await p1.close({ runBeforeUnload: true });
  const p2 = await context.newPage();
  await open(p2, `?${QUERY}`);
  // WebKit may still deliver the closed tab's last heartbeat: the new tab then asks to take over.
  await expect.poll(async () => (await state(p2)).tab, { timeout: 15000 }).not.toBe('probing');
  if ((await state(p2)).tab === 'duplicate') await p2.getByTestId('dup-here').click();
  await expect.poll(async () => (await state(p2)).tab).toBe('active');
  await p2.getByTestId('menu-continue').click();
  await waitReady(p2);
  await expectBackScene(p2);
  await finishAtDoor(p2);
});

test('level 5: reloading before the key only shows the early line', async ({ page }) => {
  await open(page, `?level=5&${QUERY}`);
  await step(page, 100);
  await page.reload();
  await waitReady(page);
  await step(page, 100);
  await expect(page.getByTestId('bubble')).toContainText(it('l05.early.01'));
  expect((await entity<{ mode: string }>(page, 'level5')).mode).toBe('early');
  expect(await dialogueKey(page)).toBeNull();
  expect((await entity<Key>(page, 'key')).state).toBe('ground');
});

test('level 5: the S3 aid shows the Reload button', async ({ page }) => {
  await open(page, `?level=5&hintScale=0.05&${QUERY}`);
  await takeKeyAndGetStuck(page);
  await page.getByTestId('l5-alert-ok').click();
  await skip(page);
  await expect(page.getByTestId('l5-alert')).toBeHidden();
  await until(page, async () => page.getByTestId('l5-alert-reload').isVisible(), 10, 3000);
  await expect(page.getByTestId('l5-alert-reload')).toBeVisible();
  await Promise.all([page.waitForEvent('load'), page.getByTestId('l5-alert-reload').click()]);
  await waitReady(page);
  await expectBackScene(page);
  await finishAtDoor(page);
});

test('level 5: without localStorage the reload is simulated', async ({ page }) => {
  await page.addInitScript(() => {
    const fail = (): never => {
      throw new Error('storage disabled');
    };
    Storage.prototype.setItem = fail;
    Storage.prototype.getItem = fail;
  });
  await open(page, `?level=5&${QUERY}`);
  if (await page.getByTestId('storage-warning').isVisible())
    await page.getByTestId('storage-warning').click();
  await takeKeyAndGetStuck(page);
  await expect(page.getByTestId('l5-alert-reload')).toBeVisible();
  const origin = await page.evaluate(() => performance.timeOrigin);
  const href = page.url();
  await page.getByTestId('l5-alert-reload').click();
  expect(await phase(page)).toBe('blackout');
  expect(page.url()).toBe(href);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  await expect(page.getByTestId('l5-alert')).toBeHidden();
  await step(page, 30);
  await expectBackScene(page);
  await finishAtDoor(page);
});
