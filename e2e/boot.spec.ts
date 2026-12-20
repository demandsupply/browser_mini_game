import { expect, test } from '@playwright/test';
import { collectErrors, open } from './helpers/app';

test('boots to the language screen with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect(page.getByTestId('panel-lang')).toBeVisible();
  expect(errors).toEqual([]);
});
