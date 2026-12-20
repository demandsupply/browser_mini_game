import { expect, test } from '@playwright/test';

test('boots with an empty stage and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect(page.getByTestId('stage')).toHaveText('Caricamento...');
  expect(errors).toEqual([]);
});
