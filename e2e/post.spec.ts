import { expect, test, type Page } from '@playwright/test';
import { L01_MAP } from '../src/game/levels/l01/data';
import { it } from './helpers/i18n';
import { BOT } from './helpers/l01-bot';
import { collectErrors, open, state, step, waitReady } from './helpers/app';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';

/** Reaches the post-game: level 10 armed, then navigating away counts as closing (GDD 8.10). */
async function toPost(page: Page, query = QUERY): Promise<void> {
  await open(page, `?level=10&checkpoint=armed&${query}`);
  await page.goto(`/?${query.replace('&lang=it', '')}`);
  await waitReady(page);
  await expect.poll(async () => (await state(page)).screen).toBe('post');
}

test('post-game: title, empty favicon, scene, Marco in the console', async ({ page }) => {
  const errors = collectErrors(page);
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await toPost(page);
  expect((await state(page)) as unknown as { ending: string }).toMatchObject({ ending: 'done' });
  await expect.poll(() => page.title()).toBe(it('titolo.post'));
  await expect(page.getByTestId('post-note')).toBeVisible();
  await expect(page.getByTestId('panel-menu')).toHaveCount(0);
  await page
    .locator('[data-testid="canvas-host"] canvas')
    .screenshot({ path: 'e2e/__screenshots__/post.png' });
  expect(logs.some((l) => l.includes(it('console.post.marco').split('\\n')[0] ?? ''))).toBe(true);
  expect(logs.some((l) => l.includes(it('console.post.reset').split('\\n')[0] ?? ''))).toBe(true);
  expect(errors).toEqual([]);
});

test('post-game: the note opens with the name, plays the music box and closes', async ({ page }) => {
  await toPost(page);
  await page.getByTestId('post-note').click();
  await expect(page.getByTestId('post-note-overlay')).toBeVisible();
  await expect(page.getByTestId('post-note-text')).toContainText('Tester');
  await expect(page.getByTestId('post-note-text')).toContainText(it('post.note.body').split('\\n')[1] ?? '');
  expect(((await state(page)) as unknown as { audio: { theme: string | null } }).audio.theme).toBe('ticket');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('post-note-overlay')).toBeHidden();
  // The language button changes the language of the scene.
  await page.getByTestId('lang-toggle').getByText('EN').click();
  await page.getByTestId('post-note').click();
  await expect(page.getByTestId('post-note-text')).toContainText('Dear Tester');
});

test('post-game: Esc opens the reduced menu', async ({ page }) => {
  await toPost(page);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('panel-settings')).toBeVisible();
  await expect(page.getByTestId('setting-music')).toHaveCount(0);
  await page.getByTestId('settings-back').click();
  await expect(page.getByTestId('panel-settings')).toHaveCount(0);
});

test('post-game: pip.torna() resets, back to the language screen, the twist repeats', async ({ page }) => {
  await toPost(page);
  const logs: string[] = [];
  page.on('console', (m) => logs.push(m.text()));
  await Promise.all([page.waitForEvent('load'), page.evaluate('window.pip.torna()')]);
  await expect.poll(() => logs.some((l) => l.includes(it('console.reset.done')))).toBe(true);
  await waitReady(page);
  await expect.poll(async () => (await state(page)).screen).toBe('lang');
  expect(await page.evaluate(() => localStorage.getItem('still-here.save.v1'))).toBeNull();
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('still-here.meta.v1'))) ?? '{}')).toEqual(
    {
      completions: 1,
    },
  );
  await open(page, '?level=1&manual=1&fast=1&lang=it');
  await page.evaluate(`${BOT}(4200, ${JSON.stringify(L01_MAP)})`);
  const seen = async (): Promise<string | null> => page.evaluate<string | null>(`${api}.dialogue().key`);
  for (let i = 0; i < 400 && (await seen()) !== 'l01.twist.07_again'; i++) {
    if ((await seen()) === null) await step(page, 5);
    else {
      await page.evaluate(`${api}.advanceDialogue()`);
      await step(page, 1);
    }
  }
  expect(await seen()).toBe('l01.twist.07_again');
});

test('?reset wipes the save, keeps the meta and drops the parameter', async ({ page }) => {
  await toPost(page);
  await page.goto('/?manual=1&fast=1&seed=1&reset');
  await waitReady(page);
  await expect.poll(async () => (await state(page)).screen).toBe('lang');
  expect(page.url()).not.toContain('reset');
  expect(await page.evaluate(() => localStorage.getItem('still-here.meta.v1'))).not.toBeNull();
});
