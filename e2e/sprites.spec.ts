import { expect, test } from '@playwright/test';

test('diag=sprites renders every generated frame without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?diag=sprites');
  await expect(page.getByTestId('diag-sprites-ready')).toBeAttached({ timeout: 15000 });
  expect(Number(await page.getByTestId('diag-sprites-ready').textContent())).toBeGreaterThan(40);
  await expect(page.locator('#stage canvas').first()).toBeVisible();
  await page.locator('#stage canvas').first().screenshot({ path: 'e2e/__screenshots__/diag-sprites.png' });
  expect(errors).toEqual([]);
});
