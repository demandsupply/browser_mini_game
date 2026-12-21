import { expect, test, type Page } from '@playwright/test';
import { it } from './helpers/i18n';
import { collectErrors, open } from './helpers/app';

interface Api {
  state(): { tab: string };
  events(): string[];
}
const tabState = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { __STILL_HERE_TEST__: Api }).__STILL_HERE_TEST__.state().tab);
const events = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __STILL_HERE_TEST__: Api }).__STILL_HERE_TEST__.events());

test('duplicate tab: overlay, looking on click, "Play here" moves the game', async ({ context }) => {
  const p1 = await context.newPage();
  const errors = collectErrors(p1);
  await open(p1, '?lang=it');
  await expect.poll(() => tabState(p1)).toBe('active');
  const p2 = await context.newPage();
  await open(p2, '?lang=it');
  await expect(p2.getByTestId('dup-overlay')).toBeVisible();
  await expect(p1.getByTestId('dup-overlay')).toBeHidden();

  await p2.getByTestId('dup-overlay').click({ position: { x: 5, y: 5 } });
  await expect.poll(async () => (await events(p1)).includes('bus:looking')).toBe(true);

  await p2.getByTestId('dup-here').click();
  await expect(p2.getByTestId('dup-overlay')).toBeHidden();
  await expect(p1.getByTestId('dup-overlay')).toBeVisible();
  await expect(p1.getByTestId('dup-overlay')).toContainText(it('ui.dup.moved'));
  expect(errors).toEqual([]);
});
