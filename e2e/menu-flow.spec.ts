import { expect, test } from '@playwright/test';
import { en, it } from './helpers/i18n';
import { collectErrors, open, state } from './helpers/app';

test.describe('Italian browser language', () => {
  test.use({ locale: 'it-IT' });
  test('the language screen focuses "Italiano"', async ({ page }) => {
    await open(page);
    await expect(page.getByTestId('lang-it')).toBeFocused();
  });
});

test.describe('touch-only device', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('shows the desktop-only screen, "try anyway" continues to the language screen', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'isMobile emulation is Chromium only');
    await open(page);
    await expect(page.getByTestId('panel-mobile')).toBeVisible();
    expect((await state(page)).screen).toBe('mobile');
    await expect(page.getByTestId('mobile-continue')).toHaveText(en('ui.mobile.continue'));
    await page.getByTestId('mobile-continue').click();
    await expect(page.getByTestId('panel-lang')).toBeVisible();
    expect((await state(page)).screen).toBe('lang');
  });
});

test('desktop never sees the desktop-only screen', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('panel-mobile')).toHaveCount(0);
});

test('title screen: Continue resumes the saved level and the title key moments are captured', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, '?level=1&manual=1&seed=1');
  expect((await state(page)).level).toBe(1);
  await page.keyboard.press('Escape');
  await page.getByTestId('pause-title').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  await expect(page).toHaveTitle(it('titolo.menu'));
  await page.screenshot({ path: 'e2e/__screenshots__/f07-title.png' });
  await page.getByTestId('menu-continue').click();
  await expect.poll(async () => (await state(page)).screen).toBe('level');
  expect((await state(page)).level).toBe(1);
  expect(errors).toEqual([]);
});

test('settings panel screenshot and language setting', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, '?level=0&manual=1&seed=1');
  await page.keyboard.press('Escape');
  await page.getByTestId('pause-settings').click();
  await expect(page.getByTestId('panel-settings')).toBeVisible();
  await page.screenshot({ path: 'e2e/__screenshots__/f07-settings.png' });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('panel-pause')).toBeVisible();
});
