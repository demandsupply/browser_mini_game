import { expect, test } from '@playwright/test';
import { it } from './helpers/i18n';
import { collectErrors, open, state } from './helpers/app';

test('small window overlay follows the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 480 });
  await open(page, '?lang=it');
  await expect(page.getByTestId('small-overlay')).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 640 });
  await expect(page.getByTestId('small-overlay')).toBeHidden();
});

test('?reset wipes the save and goes back to the language screen', async ({ page }) => {
  await open(page);
  await page.getByTestId('lang-en').click();
  await page.getByTestId('photo-continue').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  await page.goto('/?reset');
  await expect(page.getByTestId('panel-lang')).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  expect((await state(page)).screen).toBe('lang');
});

test('unusable storage: warning shown and the game starts', async ({ page }) => {
  await page.addInitScript(() => {
    const boom = (): never => {
      throw new Error('denied');
    };
    Storage.prototype.setItem = boom;
    Storage.prototype.getItem = boom;
    Storage.prototype.removeItem = boom;
  });
  const errors = collectErrors(page);
  await open(page, '?lang=it');
  await expect(page.getByTestId('storage-warning')).toBeVisible();
  await expect(page.getByTestId('storage-warning')).toContainText(it('ui.storage.warning'));
  await expect(page.getByTestId('panel-lang')).toBeVisible();
  await page.getByTestId('lang-it').click();
  await expect(page.getByTestId('panel-photo')).toBeVisible();
  expect(errors).toEqual([]);
});

test('?reset also drops a corrupt save and keeps the game usable', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('still-here.save.v1', '{not json');
    }
  });
  await open(page, '?lang=it');
  expect(await page.evaluate(() => localStorage.getItem('still-here.save.corrupt'))).toBe('{not json');
  await page.goto('/?reset');
  await expect(page.getByTestId('panel-lang')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('still-here.save.corrupt'))).toBeNull();
  await expect(page.getByTestId('panel-lang')).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
});

test('framed page shows the iframe overlay with a new-tab link', async ({ page, baseURL }) => {
  await page.route(`${baseURL}/embed-host.html`, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<iframe id="g" src="${baseURL}/?lang=it" width="1024" height="640"></iframe>`,
    }),
  );
  await page.goto(`${baseURL}/embed-host.html`);
  const frame = page.frameLocator('#g');
  await expect(frame.getByTestId('iframe-overlay')).toBeVisible();
  await expect(frame.getByTestId('iframe-overlay')).toContainText(it('sys.iframe.01'));
  const link = frame.getByTestId('iframe-link');
  await expect(link).toHaveText(it('sys.iframe.link'));
  await expect(link).toHaveAttribute('target', '_blank');
});
