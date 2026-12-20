import { expect, test, type Page } from '@playwright/test';
import { en, it } from './helpers/i18n';
import { collectErrors, open, state, waitReady } from './helpers/app';

const dict = { it, en };

async function visibleTexts(page: Page): Promise<string> {
  return page.getByTestId('stage').innerText();
}

test('first launch: language, warning, title; reduced glitches saved; reload goes straight to the title', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page);
  await expect(page.getByTestId('panel-lang')).toBeVisible();
  await page.getByTestId('lang-it').click();
  await expect(page.getByTestId('panel-photo')).toBeVisible();
  await expect(page.getByTestId('panel-photo')).toContainText(it('ui.photo.title'));
  await page.getByTestId('photo-reduced').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  expect((await state(page)).screen).toBe('title');
  expect((await state(page)).settings.reduceGlitch).toBe(true);
  expect((await state(page)).lang).toBe('it');
  await expect(page.getByTestId('menu-continue')).toHaveCount(0);
  await expect(page).toHaveTitle(it('titolo.menu'));

  await page.reload();
  await waitReady(page);
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  const s = await state(page);
  expect(s.screen).toBe('title');
  expect(s.settings.reduceGlitch).toBe(true);
  expect(s.lang).toBe('it');
  expect(errors).toEqual([]);
});

test('choosing "Continue" leaves glitches at full strength', async ({ page }) => {
  await open(page);
  await page.getByTestId('lang-en').click();
  await page.getByTestId('photo-continue').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  expect((await state(page)).settings.reduceGlitch).toBe(false);
});

test('the language button changes every visible text', async ({ page }) => {
  await open(page);
  await page.getByTestId('lang-it').click();
  await page.getByTestId('photo-continue').click();
  await expect(page.getByTestId('menu-new')).toHaveText(it('ui.menu.new'));

  for (const lang of ['en', 'it'] as const) {
    const d = dict[lang];
    await page.getByTestId('lang-toggle').click();
    await expect(page.getByTestId('menu-new')).toHaveText(d('ui.menu.new'));
    await expect(page.getByTestId('menu-settings')).toHaveText(d('ui.menu.settings'));
    await expect(page.getByTestId('menu-credits')).toHaveText(d('ui.menu.credits'));
    await expect(page.getByTestId('title-press')).toHaveText(d('ui.title.press'));
    await expect(page.getByTestId('site-header')).toContainText(d('sito.header'));
    await expect(page.getByTestId('site-header')).toContainText(d('sito.counter_small'));
    await expect(page).toHaveTitle(d('titolo.menu'));
    expect((await state(page)).lang).toBe(lang);
    const other = dict[lang === 'it' ? 'en' : 'it'];
    expect(await visibleTexts(page)).not.toContain(other('ui.menu.settings'));
  }
});

test('Esc opens the pause in a level and closes it again', async ({ page }) => {
  await open(page, '?level=0&manual=1&seed=1');
  await expect(page.getByTestId('panel-pause')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('panel-pause')).toBeVisible();
  await expect(page.getByTestId('pause-resume')).toHaveText(it('ui.menu.resume'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('panel-pause')).toHaveCount(0);
});

test('pause: settings are applied and saved immediately, back to the title keeps Continue', async ({
  page,
}) => {
  await open(page, '?level=0&manual=1&seed=1');
  await page.keyboard.press('Escape');
  await page.getByTestId('pause-settings').click();
  await page.getByTestId('setting-mute').click();
  await page.getByTestId('setting-fasthints').click();
  await page.getByTestId('setting-reduce').click();
  let s = await state(page);
  expect(s.settings.muted).toBe(true);
  expect(s.settings.fastHints).toBe(true);
  expect(s.settings.reduceGlitch).toBe(true);
  await page.getByTestId('setting-music').fill('20');
  s = await state(page);
  expect(s.settings.music).toBeCloseTo(0.2, 5);
  await page.getByTestId('settings-back').click();
  await page.getByTestId('pause-title').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  await expect(page.getByTestId('menu-continue')).toBeVisible();
  await page.getByTestId('menu-new').click();
  await expect(page.getByTestId('panel-confirm')).toContainText(it('ui.confirm.newgame'));
  await page.getByTestId('confirm-no').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  await page.getByTestId('menu-new').click();
  await page.getByTestId('confirm-yes').click();
  expect((await state(page)).screen).toBe('level');
  expect((await state(page)).level).toBe(1);
});

test('the menus can be used with the keyboard only', async ({ page }) => {
  await open(page);
  // Default browser language is English: the focus starts on "English".
  await expect(page.getByTestId('lang-en')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('lang-it')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('panel-photo')).toBeVisible();
  await expect(page.getByTestId('photo-continue')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('photo-reduced')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('menu-new')).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('menu-credits')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('panel-credits')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('menu-credits')).toBeVisible();

  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('menu-settings')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('panel-settings')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('setting-reduce')).toBeFocused();
  await page.keyboard.press('Enter');
  expect((await state(page)).settings.reduceGlitch).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('panel-menu')).toBeVisible();

  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('menu-new')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).screen).toBe('level');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-resume')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('panel-pause')).toHaveCount(0);
});

test('the photosensitivity warning can be read again from the settings', async ({ page }) => {
  await open(page, '?level=0&manual=1&seed=1');
  await page.keyboard.press('Escape');
  await page.getByTestId('pause-settings').click();
  await page.getByTestId('setting-photo').click();
  await expect(page.getByTestId('panel-photo')).toBeVisible();
  await page.getByTestId('photo-reduced').click();
  await expect(page.getByTestId('panel-settings')).toBeVisible();
  expect((await state(page)).settings.reduceGlitch).toBe(true);
});
