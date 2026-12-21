import { expect, test } from '@playwright/test';
import { en, it } from './helpers/i18n';
import { collectErrors, open } from './helpers/app';

test('console: boot messages in the current language', async ({ page }) => {
  const errors = collectErrors(page);
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await open(page, '?lang=it');
  expect(logs.some((l) => l.includes(it('console.boot.marco')))).toBe(true);
  expect(logs.some((l) => l.includes('SUPER JUMPY QUEST'))).toBe(true);
  expect(errors).toEqual([]);
});

test('console: pip is frozen and pip.torna() outside the post-game says not now', async ({ page }) => {
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await open(page, '?lang=en');
  expect(await page.evaluate('Object.isFrozen(window.pip)')).toBe(true);
  await page.evaluate('window.pip.torna()');
  await expect.poll(() => logs.some((l) => l.includes(en('console.notnow')))).toBe(true);
  await page.evaluate('window.pip.aiuto()');
  await expect.poll(() => logs.some((l) => l.includes(en('console.aiuto.help')))).toBe(true);
});
