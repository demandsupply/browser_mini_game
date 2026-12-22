import { expect, test, type Page } from '@playwright/test';
import { en } from './helpers/i18n';
import { open, step } from './helpers/app';

const api = 'window.__STILL_HERE_TEST__';

function capture(page: Page): string[] {
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  return logs;
}

/** First line of the English text of `key`, with `{n}` replaced. */
const line = (key: string, n?: number): string => {
  const first = en(key).split('\\n')[0] ?? '';
  return n === undefined ? first : first.replace('{n}', String(n));
};
const printed = (logs: string[], key: string, n?: number): boolean =>
  logs.some((l) => l.includes(line(key, n)));

test('console GDD 9.2: boot banner and Marco at startup', async ({ page }) => {
  const logs = capture(page);
  await open(page, '?lang=en');
  expect(printed(logs, 'console.boot.banner')).toBe(true);
  expect(printed(logs, 'console.boot.marco')).toBe(true);
});

test('console GDD 9.2: aiuto, notnow and the level 8 shortcut', async ({ page }) => {
  const logs = capture(page);
  await open(page, '?level=8&manual=1&fast=1&lang=en');
  await expect.poll(() => printed(logs, 'console.l08.shortcut')).toBe(true);
  await page.evaluate('window.pip.aiuto()');
  await expect.poll(() => printed(logs, 'console.aiuto.title')).toBe(true);
  expect(printed(logs, 'console.aiuto.help')).toBe(true);
  expect(printed(logs, 'console.aiuto.l08')).toBe(true);
  await page.evaluate('window.pip.torna()');
  await expect.poll(() => printed(logs, 'console.notnow')).toBe(true);
  await page.evaluate('window.pip.gravity = 5');
  await expect.poll(() => printed(logs, 'console.l08.badvalue')).toBe(true);
});

test('console GDD 9.2: level 4 prints innerWidth at the threshold', async ({ page }) => {
  const logs = capture(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  await open(page, '?level=4&manual=1&fast=1&lang=en');
  await step(page, 100);
  await page.setViewportSize({ width: 760, height: 700 });
  await expect
    .poll(async () => {
      await step(page, 1);
      return printed(logs, 'console.l04', 760);
    })
    .toBe(true);
});

test('console GDD 9.2: level 10 prints the closing line when the ending is armed', async ({ page }) => {
  const logs = capture(page);
  await open(page, '?level=10&manual=1&fast=1&seed=1&lang=en');
  const key = (): Promise<string | null> =>
    page.evaluate<{ key: string | null }>(`${api}.dialogue()`).then((d) => d.key);
  await expect
    .poll(async () => {
      await step(page, 60);
      return key();
    })
    .not.toBeNull();
  for (let i = 0; i < 60 && (await key()) !== 'l10.12'; i++) {
    await page.evaluate(`${api}.advanceDialogue()`);
    await step(page, 1);
  }
  await expect.poll(() => printed(logs, 'console.l10')).toBe(true);
});

test('console GDD 9.2: level 1 prints console.l01 after l01.twist.07', async ({ page }) => {
  const logs = capture(page);
  await open(page, '?level=1&manual=1&fast=1&seed=1&lang=en&checkpoint=flag');
  const key = (): Promise<string | null> =>
    page.evaluate<{ key: string | null }>(`${api}.dialogue()`).then((d) => d.key);
  await expect
    .poll(async () => {
      await step(page, 60);
      return key();
    })
    .not.toBeNull();
  expect(printed(logs, 'console.l01')).toBe(false);
  for (let i = 0; i < 40 && (await key()) !== 'l01.twist.08'; i++) {
    await page.evaluate(`${api}.advanceDialogue()`);
    await step(page, 1);
  }
  await expect.poll(() => printed(logs, 'console.l01')).toBe(true);
});
