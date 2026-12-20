import { expect, test, type Page } from '@playwright/test';

const DIAG = '/?diag=services';

function watchErrors(page: Page, errors: string[]): void {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
}

async function pingRoundTrip(p1: Page, p2: Page): Promise<void> {
  await p1.getByTestId('diag-input').fill('abc');
  await p1.getByTestId('diag-send').click();
  await expect(p2.getByTestId('diag-log')).toContainText('ping:abc', { timeout: 2000 });
}

test('bus: two pages of one context exchange a message', async ({ context }) => {
  const errors: string[] = [];
  const p1 = await context.newPage();
  const p2 = await context.newPage();
  watchErrors(p1, errors);
  watchErrors(p2, errors);
  await p1.goto(DIAG);
  await p2.goto(DIAG);
  await expect(p1.getByTestId('diag-transport')).toHaveText('broadcast');
  await pingRoundTrip(p1, p2);
  expect(errors).toEqual([]);
});

test('bus: storage fallback without BroadcastChannel', async ({ context }) => {
  const errors: string[] = [];
  await context.addInitScript(() => {
    Object.defineProperty(window, 'BroadcastChannel', { value: undefined, configurable: true });
  });
  const p1 = await context.newPage();
  const p2 = await context.newPage();
  watchErrors(p1, errors);
  watchErrors(p2, errors);
  await p1.goto(DIAG);
  await p2.goto(DIAG);
  await expect(p1.getByTestId('diag-transport')).toHaveText('storage');
  await expect(p2.getByTestId('diag-transport')).toHaveText('storage');
  await pingRoundTrip(p1, p2);
  expect(errors).toEqual([]);
});

test('reload is reported as reload and sessionStorage survives', async ({ page }) => {
  const errors: string[] = [];
  watchErrors(page, errors);
  await page.goto(DIAG);
  await expect(page.getByTestId('diag-nav-type')).toHaveText('navigate');
  await expect(page.getByTestId('diag-session-before')).toHaveText('null');
  await page.reload();
  await expect(page.getByTestId('diag-nav-type')).toHaveText('reload');
  await expect(page.getByTestId('diag-session-before')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('a new page is a navigation with empty sessionStorage', async ({ context }) => {
  const errors: string[] = [];
  const first = await context.newPage();
  await first.goto(DIAG);
  const page = await context.newPage();
  watchErrors(page, errors);
  await page.goto(DIAG);
  await expect(page.getByTestId('diag-nav-type')).toHaveText('navigate');
  await expect(page.getByTestId('diag-session-before')).toHaveText('null');
  expect(errors).toEqual([]);
});

test('title service updates document.title', async ({ page }) => {
  const errors: string[] = [];
  watchErrors(page, errors);
  await page.goto(DIAG);
  await page.getByTestId('diag-input').fill('Ciao Pip');
  await page.getByTestId('diag-title-set').click();
  await expect(page).toHaveTitle('Ciao Pip');
  expect(errors).toEqual([]);
});

test('bus: the sender does not receive its own message; three pages all receive it', async ({ context }) => {
  const errors: string[] = [];
  const pages = [await context.newPage(), await context.newPage(), await context.newPage()];
  for (const p of pages) {
    watchErrors(p, errors);
    await p.goto(DIAG);
  }
  const [p1, p2, p3] = pages as [Page, Page, Page];
  const ids = await Promise.all(pages.map((p) => p.getByTestId('diag-tab-id').textContent()));
  expect(new Set(ids).size).toBe(3);
  await p1.getByTestId('diag-input').fill('xyz');
  await p1.getByTestId('diag-send').click();
  await expect(p2.getByTestId('diag-log')).toContainText('ping:xyz', { timeout: 2000 });
  await expect(p3.getByTestId('diag-log')).toContainText('ping:xyz', { timeout: 2000 });
  await expect(p1.getByTestId('diag-log')).toHaveText('');
  expect(errors).toEqual([]);
});

test('bus (storage fallback): junk in the bus key is ignored and later messages still arrive', async ({
  context,
}) => {
  const errors: string[] = [];
  await context.addInitScript(() => {
    Object.defineProperty(window, 'BroadcastChannel', { value: undefined, configurable: true });
  });
  const p1 = await context.newPage();
  const p2 = await context.newPage();
  watchErrors(p1, errors);
  watchErrors(p2, errors);
  await p1.goto(DIAG);
  await p2.goto(DIAG);
  await p1.evaluate(() => {
    localStorage.setItem('still-here.bus', '{not json');
    localStorage.setItem('still-here.bus', JSON.stringify({ id: 'x:1', t: 0, msg: { type: 'nope' } }));
  });
  await expect(p2.getByTestId('diag-log')).toHaveText('');
  await pingRoundTrip(p1, p2);
  expect(errors).toEqual([]);
});

test('title service: a later title replaces the previous one', async ({ page }) => {
  await page.goto(DIAG);
  await page.getByTestId('diag-input').fill('Uno');
  await page.getByTestId('diag-title-set').click();
  await expect(page).toHaveTitle('Uno');
  await page.getByTestId('diag-input').fill('Due');
  await page.getByTestId('diag-title-set').click();
  await expect(page).toHaveTitle('Due');
});
