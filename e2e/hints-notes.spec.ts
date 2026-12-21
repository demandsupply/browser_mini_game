import { expect, test } from '@playwright/test';
import { en, it } from './helpers/i18n';
import { collectErrors, open, step } from './helpers/app';

const api = (code: string): string => `window.__STILL_HERE_TEST__.${code}`;

test('hints: S1 appears after the scaled time, H repeats it, no hint before', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?level=1&manual=1&hintScale=0.01');
  await page.evaluate(api('startTestHints()'));
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('hint')).toHaveText(it('ui.hint.none'));
  await step(page, 36);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(1);
  await expect(page.getByTestId('hint')).toHaveText(`${it('ui.hint.label')}: ${it('l01.hint.s1')}`);
  await step(page, 1000);
  await expect(page.getByTestId('hint')).toBeHidden();
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('hint')).toContainText(it('l01.hint.s3'));
  expect(errors).toEqual([]);
});

test('notes: opening records the note, pauses the game and closes with Esc', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1&lang=en');
  await page.evaluate(api("openNote('n1')"));
  await expect(page.getByTestId('note')).toBeVisible();
  await expect(page.getByTestId('note-date')).toHaveText(en('note.n1.date'));
  await expect(page.getByTestId('note-text')).toHaveText(en('note.n1.body').replaceAll('\\n', '\n'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('note')).toBeHidden();
  await page.evaluate(api("openNote('n1')"));
  await page.getByTestId('note-close').click();
  await expect(page.getByTestId('note')).toBeHidden();
});

test('hints: an open note or dialogue does not advance the hint timer', async ({ page }) => {
  await open(page, '?level=1&manual=1&hintScale=0.01');
  await page.evaluate(api('startTestHints()'));
  await step(page, 30);
  await page.evaluate(api("openNote('n1')"));
  await step(page, 500);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(0);
  await page.getByTestId('note-close').click();
  await expect(page.getByTestId('note')).toBeHidden();
  await page.evaluate(api('openTestDialogue(false)'));
  await step(page, 500);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(0);
  await page.evaluate(api('skipDialogues()'));
  await step(page, 5);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(0);
  await step(page, 1);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(1);
});

test('hints: S2 and S3 follow S1 in order and H shows the latest', async ({ page }) => {
  await open(page, '?level=1&manual=1&hintScale=0.01');
  await page.evaluate(api('startTestHints()'));
  await step(page, 36 + 54);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(2);
  await step(page, 72);
  expect(await page.evaluate(api('hints().unlocked'))).toBe(3);
  const events = await page.evaluate<string[]>(api('events()'));
  expect(events.filter((e) => e.startsWith('hint:'))).toHaveLength(3);
});

test('notes: a note is recorded once in the event log', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1');
  await page.evaluate(api("openNote('n1')"));
  await page.keyboard.press('Escape');
  await page.evaluate(api("openNote('n1')"));
  const events = await page.evaluate<string[]>(api('events()'));
  expect(events.filter((e) => e === 'note-close:n1').length).toBe(1);
});

test('notes: Esc closes the note without opening the pause menu', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1');
  await page.evaluate(api("openNote('n1')"));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('note')).toBeHidden();
  await expect(page.getByTestId('panel-pause')).toBeHidden();
});
