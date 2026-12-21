import { expect, test } from '@playwright/test';
import { en, it } from './helpers/i18n';
import { collectErrors, open, state, step } from './helpers/app';

test('dialogue: two-step advance goes to the next line', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?level=1&manual=1');
  await page.evaluate('window.__STILL_HERE_TEST__.openTestDialogue(false)');
  await expect(page.getByTestId('dialog')).toBeVisible();
  await expect(page.getByTestId('dialog-speaker')).toHaveText(it('ui.speaker.pip'));
  expect(await page.evaluate('window.__STILL_HERE_TEST__.dialogue().key')).toBe('l01.twist.01');
  // First press completes the line, second goes on.
  await page.evaluate('window.__STILL_HERE_TEST__.advanceDialogue()');
  await expect(page.getByTestId('dialog-text')).toHaveText(it('l01.twist.01'));
  expect(await page.evaluate('window.__STILL_HERE_TEST__.dialogue().key')).toBe('l01.twist.01');
  await page.evaluate('window.__STILL_HERE_TEST__.advanceDialogue()');
  expect(await page.evaluate('window.__STILL_HERE_TEST__.dialogue().key')).toBe('l01.twist.02');
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('dialog')).toBeHidden();
  expect(errors).toEqual([]);
});

test('dialogue: typewriter progresses with ticks and the language switch rewrites the line', async ({
  page,
}) => {
  await open(page, '?level=1&manual=1');
  await page.evaluate('window.__STILL_HERE_TEST__.openTestDialogue(false)');
  await step(page, 6);
  await expect(page.getByTestId('dialog-text')).toHaveText(it('l01.twist.01').slice(0, 4));
  await page.getByTestId('lang-toggle').getByText('EN').click();
  await expect(page.getByTestId('dialog-text')).toHaveText(en('l01.twist.01'));
});

test('name window: the name shows up as text, not HTML', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1');
  await page.evaluate('window.__STILL_HERE_TEST__.openTestDialogue(true)');
  await page.getByTestId('dialog').click();
  await page.getByTestId('dialog').click();
  await expect(page.getByTestId('name-dialog')).toBeVisible();
  await expect(page.getByTestId('name-input')).toBeFocused();
  await expect(page.getByTestId('name-confirm')).toBeDisabled();
  await page.getByTestId('name-input').fill('<b>');
  await expect(page.getByTestId('name-confirm')).toBeDisabled();
  await page.getByTestId('name-input').fill('Ada');
  await page.getByTestId('name-input').press('Enter');
  await expect(page.getByTestId('name-dialog')).toBeHidden();
  await expect(page.getByTestId('dialog-text')).toHaveText(it('l01.twist.10').replaceAll('{name}', 'Ada'));
  expect(await page.locator('[data-testid="dialog-text"] *').count()).toBe(0);
  expect((await state(page)) as unknown as { name: string }).toMatchObject({ name: 'Ada' });
});

test('name window: "I would rather not say" uses the default name in the current language', async ({
  page,
}) => {
  await open(page, '?level=1&manual=1&fast=1&lang=en');
  await page.evaluate('window.__STILL_HERE_TEST__.openTestDialogue(true)');
  await page.getByTestId('dialog').click();
  await page.getByTestId('dialog').click();
  await page.getByTestId('name-skip').click();
  await expect(page.getByTestId('dialog-text')).toHaveText(
    en('l01.twist.10_skip').replaceAll('{name}', en('ui.name.default')),
  );
  expect((await state(page)) as unknown as { name: string }).toMatchObject({ name: 'Player' });
});

test('bubble appears and expires', async ({ page }) => {
  await open(page, '?level=1&manual=1');
  await page.evaluate("window.__STILL_HERE_TEST__.showBubble('l01.twist.01')");
  await expect(page.getByTestId('bubble')).toBeVisible();
  await step(page, 400);
  await expect(page.getByTestId('bubble')).toBeHidden();
});

test('name window: 17 characters or empty keep confirm disabled, 16 enable it', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1');
  await page.evaluate('window.__STILL_HERE_TEST__.openTestDialogue(true)');
  await page.getByTestId('dialog').click();
  await page.getByTestId('dialog').click();
  await page.getByTestId('name-input').fill('a'.repeat(17));
  await expect(page.getByTestId('name-confirm')).toBeDisabled();
  await page.getByTestId('name-input').fill('a'.repeat(16));
  await expect(page.getByTestId('name-confirm')).toBeEnabled();
  await page.getByTestId('name-input').fill('');
  await expect(page.getByTestId('name-confirm')).toBeDisabled();
});
