import { expect, test } from '@playwright/test';
import { open, waitReady } from './helpers/app';

const api = 'window.__STILL_HERE_TEST__';

test('level 6 in real time: looking at B opens the gate of A without steps', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'real-time two-tab check runs on Chromium only');
  const a = await context.newPage();
  await open(a, '?level=6&seed=1&fast=1&lang=it');
  await expect(a.getByTestId('l6-link')).toBeVisible({ timeout: 15000 });
  const [b] = await Promise.all([context.waitForEvent('page'), a.getByTestId('l6-link').click()]);
  await waitReady(b);
  await b.bringToFront();
  await b.getByTestId('canvas-host').click({ position: { x: 20, y: 20 } });
  await expect
    .poll(() => a.evaluate<boolean>(`${api}.entity('gate').open`), { timeout: 15000, intervals: [500] })
    .toBe(true);
});
