import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, state, waitReady } from './helpers/app';

interface AudioState {
  audio: { state: string; theme: string | null; muted: boolean };
}

const audio = async (page: Page): Promise<AudioState['audio']> =>
  ((await state(page)) as unknown as AudioState).audio;

test('the audio context runs after choosing the language, with the title theme and no errors', async ({
  page,
  browserName,
}) => {
  // PIANO F08: the running check is Chromium-only (headless Firefox keeps the context suspended).
  test.skip(browserName !== 'chromium', 'AudioContext running is asserted on Chromium only');
  const errors = collectErrors(page);
  await open(page);
  expect((await audio(page)).state).not.toBe('running');
  await page.getByTestId('lang-it').click();
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  expect((await audio(page)).theme).toBe('T1');
  expect(errors).toEqual([]);
});

test('the M key toggles mute and the setting is saved', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.getByTestId('lang-en').click();
  await page.getByTestId('photo-continue').click();
  await expect.poll(async () => (await audio(page)).muted).toBe(false);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await audio(page)).muted).toBe(true);
  expect((await state(page)).settings.muted).toBe(true);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await audio(page)).muted).toBe(false);
  expect(errors).toEqual([]);
});

test('mute survives a reload and the context stays locked until a gesture', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.getByTestId('lang-it').click();
  await page.getByTestId('photo-continue').click();
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await audio(page)).muted).toBe(true);
  await page.reload();
  await waitReady(page);
  await expect.poll(async () => (await audio(page)).muted).toBe(true);
  expect((await audio(page)).state).not.toBe('running');
  expect(errors).toEqual([]);
});

for (const [level, theme] of [
  [1, 'T1'],
  [3, 'T2'],
  [6, 'T3'],
  [8, 'T4'],
  [9, 'T5'],
  [10, 'T6'],
] as const) {
  test(`level ${level} starts with theme ${theme} and no audio errors`, async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, `?level=${level}&manual=1&fast=1&seed=1&lang=it`);
    await expect.poll(async () => (await audio(page)).theme).toBe(theme);
    expect(errors).toEqual([]);
  });
}

test('level 10 armed: the music is silent', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?level=10&checkpoint=armed&manual=1&fast=1&seed=1&lang=it');
  await expect.poll(async () => (await audio(page)).theme).toBeNull();
  expect(errors).toEqual([]);
});
