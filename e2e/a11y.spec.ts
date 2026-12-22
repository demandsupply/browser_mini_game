import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers/app';

const api = (code: string): string => `window.__STILL_HERE_TEST__.${code}`;

/** Runs axe on the whole page and fails on `serious`/`critical` violations (colour contrast included). */
async function expectNoSeriousViolations(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  const bad = result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact ?? ''}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(bad).toEqual([]);
}

/** Every visible button/input of the container can be reached with Tab. */
async function expectTabReachable(page: Page, scope: string): Promise<void> {
  const total = await page.locator(`${scope} button:visible:enabled, ${scope} input:visible:enabled`).count();
  expect(total).toBeGreaterThan(0);
  const seen = new Set<string>();
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  for (let i = 0; i < total + 12 && seen.size < total; i++) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate((sel) => {
      const el = document.activeElement;
      if (!el?.closest(sel)) return null;
      return el.getAttribute('data-testid');
    }, scope);
    if (id) seen.add(id);
  }
  expect(seen.size).toBe(total);
}

test.describe('accessibility', () => {
  test('language screen, photo screen and menu', async ({ page }) => {
    await open(page, '?lang=it');
    await expectNoSeriousViolations(page);
    await expectTabReachable(page, '[data-testid="panel-lang"]');
    await page.getByTestId('lang-it').click();
    await expectNoSeriousViolations(page);
    await page.getByTestId('photo-continue').click();
    await expect(page.getByTestId('panel-menu')).toBeVisible();
    await expectNoSeriousViolations(page);
    await expectTabReachable(page, '[data-testid="panel-menu"]');
  });

  test('settings panel', async ({ page }) => {
    await open(page, '?level=0&manual=1&seed=1');
    await page.keyboard.press('Escape');
    await page.getByTestId('pause-settings').click();
    await expect(page.getByTestId('panel-settings')).toBeVisible();
    await expectNoSeriousViolations(page);
    await expectTabReachable(page, '[data-testid="panel-settings"]');
  });

  test('storage warning', async ({ page }) => {
    await page.addInitScript(() => {
      const boom = (): never => {
        throw new Error('denied');
      };
      Storage.prototype.setItem = boom;
      Storage.prototype.getItem = boom;
    });
    await open(page, '?lang=it');
    await expect(page.getByTestId('storage-warning')).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('small-window overlay', async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 480 });
    await open(page, '?lang=it');
    await expect(page.getByTestId('small-overlay')).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('name window', async ({ page }) => {
    await open(page, '?level=1&manual=1&fast=1');
    await page.evaluate(api('openTestDialogue(true)'));
    await page.getByTestId('dialog').click();
    await page.getByTestId('dialog').click();
    await expect(page.getByTestId('name-dialog')).toBeVisible();
    await expectNoSeriousViolations(page);
    await expectTabReachable(page, '[data-testid="name-dialog"]');
  });

  test('keypad of level 3', async ({ page }) => {
    await open(page, '?level=3&checkpoint=title&manual=1&fast=1&seed=1&lang=it');
    await page.evaluate(api('step(5)'));
    await expect(page.getByTestId('keypad-ok')).toBeVisible();
    await expectNoSeriousViolations(page);
    await expectTabReachable(page, '[data-testid="keypad"]');
  });

  test('dialog panels are named by their title and no menu role is used', async ({ page }) => {
    await open(page, '?level=0&manual=1&seed=1&lang=en');
    await page.keyboard.press('Escape');
    const pause = page.getByTestId('panel-pause');
    await expect(pause).toBeVisible();
    await expect(pause).toHaveAttribute('role', 'dialog');
    const title = ((await pause.locator('h2').textContent()) ?? '').trim();
    expect(title).not.toBe('');
    await expect(pause).toHaveAccessibleName(title);
    await page.getByTestId('pause-settings').click();
    const settings = page.getByTestId('panel-settings');
    await expect(settings).toBeVisible();
    await expect(settings).toHaveAccessibleName(/\S/);
    expect(await page.locator('[role="menu"]').count()).toBe(0);
  });

  test('english menu has no serious violations', async ({ page }) => {
    await open(page, '?lang=en');
    await page.getByTestId('lang-en').click();
    await page.getByTestId('photo-continue').click();
    await expect(page.getByTestId('panel-menu')).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('notes', async ({ page }) => {
    await open(page, '?level=1&manual=1&fast=1&lang=it');
    await page.evaluate(api("openNote('n1')"));
    await expect(page.getByTestId('note')).toBeVisible();
    await expectNoSeriousViolations(page);
    await expectTabReachable(page, '[data-testid="note"]');
  });
});
