import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, state, step, waitReady } from './helpers/app';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const dialogueKey = (page: Page): Promise<string | null> =>
  ev<{ key: string | null }>(page, `${api}.dialogue()`).then((d) => d.key);
const events = (page: Page): Promise<string[]> => ev<string[]>(page, `${api}.events()`);
const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const full = (
  page: Page,
): Promise<{ ending: string; checkpoint: string | null; screen: string; level: number | null }> =>
  state(page) as unknown as Promise<{
    ending: string;
    checkpoint: string | null;
    screen: string;
    level: number | null;
  }>;

/** Steps until the dialogue opens. */
async function untilDialogue(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      await step(page, 60);
      return dialogueKey(page);
    })
    .not.toBeNull();
}

/** Advances the dialogue until `key` is the current line. */
async function advanceTo(page: Page, key: string): Promise<void> {
  for (let i = 0; i < 60 && (await dialogueKey(page)) !== key; i++) {
    await ev(page, `${api}.advanceDialogue()`);
    await step(page, 1);
  }
  expect(await dialogueKey(page)).toBe(key);
}

async function reopenAfterClose(page: Page, query: string): Promise<Page> {
  const context = page.context();
  await page.close({ runBeforeUnload: true });
  const next = await context.newPage();
  await open(next, query);
  // WebKit may still deliver the closed tab's last heartbeat: the new tab then asks to take over.
  await expect.poll(async () => (await state(next)).tab, { timeout: 15000 }).not.toBe('probing');
  if ((await state(next)).tab === 'duplicate') await next.getByTestId('dup-here').click();
  return next;
}

test('level 10: dialogue, arming, reload keeps the game, closing finishes it', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, `?level=10&${QUERY}`);
  await ev(page, `${api}.setName('Ada')`);
  await untilDialogue(page);
  expect(await dialogueKey(page)).toBe('l10.01');
  await advanceTo(page, 'l10.09');
  await expect(page.getByTestId('dialog-text')).toContainText('Ada');
  await shot(page, 'l10-talk');
  await advanceTo(page, 'l10.12');
  expect((await full(page)).ending).toBe('armed');
  expect((await full(page)).checkpoint).toBe('armed');
  await ev(page, `${api}.skipDialogues()`);
  await step(page, 30);
  await shot(page, 'l10-armed');
  await expect.poll(() => page.title()).toBe('Ciao, Ada');

  await page.reload();
  await waitReady(page);
  expect(await full(page)).toMatchObject({ screen: 'level', level: 10 });
  await untilDialogue(page);
  expect(await dialogueKey(page)).toBe('l10.reloaded.01');
  await expect.poll(() => page.title()).toBe('Ciao, Ada');
  expect(((await state(page)) as unknown as { audio: { theme: string | null } }).audio.theme).toBeNull();

  const next = await reopenAfterClose(page, `?${QUERY.replace('&lang=it', '')}`);
  await expect.poll(async () => (await full(next)).screen).toBe('post');
  expect((await full(next)).ending).toBe('done');
  const meta = await next.evaluate(() => localStorage.getItem('still-here.meta.v1'));
  expect(JSON.parse(meta ?? '{}')).toEqual({ completions: 1 });
  expect(errors).toEqual([]);
});

test('level 10: closing before the last line restarts with the early line', async ({ page }) => {
  await open(page, `?level=10&${QUERY}`);
  await untilDialogue(page);
  await advanceTo(page, 'l10.05');
  expect((await full(page)).ending).toBe('none');
  const next = await reopenAfterClose(page, `?${QUERY}`);
  await expect.poll(async () => (await full(next)).screen).toBe('title');
  await expect.poll(async () => next.getByTestId('menu-continue').isVisible()).toBe(true);
  await next.getByTestId('menu-continue').click();
  await waitReady(next);
  await untilDialogue(next);
  expect(await dialogueKey(next)).toBe('l10.early.01');
  await ev(next, `${api}.advanceDialogue()`);
  await advanceTo(next, 'l10.03');
  const meta = await next.evaluate(() => localStorage.getItem('still-here.meta.v1'));
  expect(meta === null || (JSON.parse(meta) as { completions: number }).completions === 0).toBe(true);
});

test('level 10: waiting lines, hints and title', async ({ page }) => {
  await open(page, `?level=10&checkpoint=armed&hintScale=0.01&${QUERY}`);
  await expect.poll(() => page.title()).toBe('Ciao, Tester');
  await step(page, 400);
  expect((await ev<{ step: string }>(page, `${api}.hints()`)).step).toBe('close');
  await step(page, 2700);
  expect(await events(page)).toContain('bubble:l10.wait.1');
  await step(page, 2700);
  expect(await events(page)).toContain('bubble:l10.wait.2');
});

test('level 10: the title follows the language', async ({ page }) => {
  await open(page, `?level=10&checkpoint=armed&${QUERY}`);
  await page.getByTestId('lang-toggle').getByText('EN').click();
  await expect.poll(() => page.title()).toBe('Bye, Tester');
});

test('level 10: before arming the title is the normal level title', async ({ page }) => {
  await open(page, `?level=10&${QUERY}`);
  await untilDialogue(page);
  await advanceTo(page, 'l10.11');
  expect((await full(page)).ending).toBe('none');
  await expect.poll(() => page.title()).not.toMatch(/^Ciao,/);
  await advanceTo(page, 'l10.12');
  await expect.poll(() => page.title()).toBe('Ciao, Tester');
});

test('level 10: navigating away in the same tab after arming counts as closing', async ({ page }) => {
  await open(page, `?level=10&checkpoint=armed&${QUERY}`);
  expect((await full(page)).ending).toBe('armed');
  await page.goto(`/?${QUERY.replace('&lang=it', '')}`);
  await waitReady(page);
  await expect.poll(async () => (await full(page)).screen).toBe('post');
  const meta = await page.evaluate(() => localStorage.getItem('still-here.meta.v1'));
  expect(JSON.parse(meta ?? '{}')).toEqual({ completions: 1 });
});
