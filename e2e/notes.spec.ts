import { expect, test } from '@playwright/test';
import { en } from './helpers/i18n';
import { collectErrors, open, step } from './helpers/app';

const api = (code: string): string => `window.__STILL_HERE_TEST__.${code}`;
const IDS = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'] as const;

// Overlay, date, text and save of every note, opened with the test API (N1-N5 are also reached on foot below, N6 in l09-r45.spec.ts).
for (const id of IDS) {
  test(`note ${id}: overlay with date and text, recorded in notesFound`, async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, '?level=1&manual=1&fast=1&lang=en');
    await page.evaluate(api(`openNote('${id}')`));
    await expect(page.getByTestId('note')).toBeVisible();
    await expect(page.getByTestId('note-date')).toHaveText(en(`note.${id}.date`));
    await expect(page.getByTestId('note-text')).toHaveText(en(`note.${id}.body`).replaceAll('\\n', '\n'));
    const found = await page.evaluate<string[]>(api('state().notesFound'));
    expect(found).toContain(id);
    await page.getByTestId('note-close').click();
    await expect(page.getByTestId('note')).toBeHidden();
    expect(errors).toEqual([]);
  });
}

test('notes: all six notes end up in notesFound', async ({ page }) => {
  await open(page, '?level=1&manual=1&fast=1');
  for (const id of IDS) {
    await page.evaluate(api(`openNote('${id}')`));
    await page.getByTestId('note-close').click();
  }
  expect(await page.evaluate<string[]>(api('state().notesFound'))).toEqual([...IDS]);
});

/** Where each note sits and how the bot reaches it from `?level=N` (N6: e2e/l09-r45.spec.ts walks to it). */
const PLACED = [
  { id: 'n1', level: 3, jump: false },
  { id: 'n2', level: 4, jump: false },
  { id: 'n3', level: 5, jump: true },
  { id: 'n4', level: 6, jump: true },
  { id: 'n5', level: 7, jump: true },
] as const;

for (const { id, level, jump } of PLACED) {
  test(`note ${id}: the bot walks to it in level ${String(level)} and the overlay opens`, async ({
    page,
  }) => {
    const errors = collectErrors(page);
    if (level === 4) {
      await page.addInitScript(() => {
        Object.defineProperty(window.screen, 'availWidth', { get: () => 1920 });
      });
      await page.setViewportSize({ width: 1280, height: 700 });
    }
    await open(page, `?level=${String(level)}&manual=1&fast=1&seed=1&lang=en`);
    if (level === 4) {
      await step(page, 100);
      await page.evaluate(api('skipDialogues()'));
      await page.setViewportSize({ width: 760, height: 700 });
      await expect
        .poll(async () => {
          await step(page, 1);
          return (await page.evaluate<{ w: number }>(api("entity('world')"))).w;
        })
        .toBe(347);
    }
    expect(await page.evaluate<string[]>(api('state().notesFound'))).not.toContain(id);
    let seen = false;
    for (let i = 0; i < 400 && !seen; i++) {
      await page.evaluate(api('skipDialogues()'));
      const actions = jump && i % 6 < 3 ? "'right', 'jump'" : "'right'";
      await page.evaluate(`${api('release()')}; ${api(`hold([${actions}])`)}`);
      await step(page, 5);
      seen = await page.getByTestId('note').isVisible();
    }
    await page.evaluate(api('release()'));
    expect(seen).toBe(true);
    await expect(page.getByTestId('note-date')).toHaveText(en(`note.${id}.date`));
    await expect(page.getByTestId('note-text')).toHaveText(en(`note.${id}.body`).replaceAll('\\n', '\n'));
    expect(await page.evaluate<string[]>(api('state().notesFound'))).toContain(id);
    expect(errors).toEqual([]);
  });
}
