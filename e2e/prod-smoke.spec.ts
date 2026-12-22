import { expect, test } from '@playwright/test';

test('production build has no test API and ignores ?level', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('./?level=5');
  await expect(page.getByTestId('stage')).toBeVisible();
  const api = await page.evaluate(() => (window as { __STILL_HERE_TEST__?: unknown }).__STILL_HERE_TEST__);
  expect(api).toBeUndefined();
  expect(new URL(page.url()).searchParams.get('level')).toBe('5');
  expect(errors).toEqual([]);
});

test('production page carries the CSP and the version meta', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /script-src 'self'/,
  );
  await expect(page.locator('meta[name="still-here-version"]')).toHaveAttribute('content', '1.0.0');
  await expect(page).toHaveTitle('Sono ancora qui');
});
