import { expect, test } from '@playwright/test';
import { open } from './helpers/app';
import { en, it, keysOf } from './helpers/i18n';

for (const lang of ['it', 'en'] as const) {
  test(`credits in ${lang}: every ui.credits key, both fonts and the OFL licence`, async ({ page }) => {
    await open(page);
    await page.getByTestId(`lang-${lang}`).click();
    await page.getByTestId('photo-continue').click();
    await page.getByTestId('menu-credits').click();
    const tr = lang === 'it' ? it : en;
    const panel = page.getByTestId('panel-credits');
    await expect(panel).toBeVisible();
    const keys = keysOf(lang, 'ui.credits.');
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      for (const line of tr(key).split('\\n')) {
        await expect(panel).toContainText(line);
      }
    }
    await expect(panel).toContainText('Press Start 2P');
    await expect(panel).toContainText('VT323');
    await expect(panel).toContainText('SIL OFL 1.1');
  });
}
