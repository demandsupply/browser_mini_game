import { expect, test, type Page } from '@playwright/test';
import { collectErrors, open, player, state, step } from './helpers/app';
import { en, it } from './helpers/i18n';

const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';
const st = (page: Page): Promise<{ checkpoint: string | null; level: number }> =>
  state(page) as unknown as Promise<{ checkpoint: string | null; level: number }>;
const entity = <T>(page: Page, name: string): Promise<T> => page.evaluate<T>(`${api}.entity('${name}')`);

test('level 8: the console setters change the values of the code', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only (F21 covers the three browsers)');
  const errors = collectErrors(page);
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  expect(await entity<{ value: number }>(page, 'gravity')).toEqual({ value: 1400 });
  await page.evaluate(() => {
    (window as unknown as { pip: { gravity: number } }).pip.gravity = 700;
  });
  await step(page, 2);
  expect(await entity<{ value: number }>(page, 'gravity')).toEqual({ value: 700 });
  await page.evaluate(() => {
    (window as unknown as { pip: { gravity: number } }).pip.gravity = 5;
  });
  await step(page, 1);
  expect(await entity<{ value: number }>(page, 'gravity')).toEqual({ value: 700 });
  await page.evaluate(() => {
    (window as unknown as { pip: { loop: boolean } }).pip.loop = false;
  });
  await step(page, 1);
  expect(await entity<{ open: boolean }>(page, 'cage')).toEqual({ open: true });
  expect(errors).toEqual([]);
});

/** Holds the jump from the floor for a while and returns the height reached (px). */
function apex(page: Page): Promise<number | string> {
  return page.evaluate(`(() => {
    const T = ${api};
    const y0 = T.player().y;
    let min = y0;
    T.hold(['jump']);
    for (let i = 0; i < 90; i++) { T.step(1); min = Math.min(min, T.player().y); }
    T.release();
    return y0 - min;
  })()`);
}

test('level 8: gravity 700 from the console really doubles the real jump of Pip', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only (F21 covers the three browsers)');
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await page.evaluate(`${api}.skipDialogues()`);
  await step(page, 30);
  await expect.poll(() => player(page).then((p) => p?.onGround)).toBe(true);
  const low = await apex(page);
  expect(low).toBeGreaterThan(55);
  expect(low).toBeLessThan(64);
  await step(page, 60);
  await page.evaluate('window.pip.gravity = 700');
  await step(page, 60);
  const high = await apex(page);
  expect(high).toBeGreaterThan(118);
  expect(high).toBeLessThan(128);
});

test('level 8: playerName opens the door, wrong values are refused with a console message', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only');
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await expect.poll(() => logs.some((l) => l.includes(it('console.l08.shortcut')))).toBe(true);
  expect(await entity(page, 'door')).toEqual({ open: false });
  await page.evaluate('window.pip.playerName = "zzz"');
  await page.evaluate('window.pip.loop = true');
  await page.evaluate('window.pip.gravity = "700"');
  await step(page, 2);
  await expect
    .poll(() => logs.filter((l) => l.includes(it('console.l08.badvalue'))).length)
    .toBeGreaterThanOrEqual(3);
  expect(await entity(page, 'door')).toEqual({ open: false });
  expect(await entity(page, 'cage')).toEqual({ open: false });
  expect(await entity(page, 'gravity')).toEqual({ value: 1400 });
  const name = await page.evaluate<string>(`${api}.state().name`);
  await page.evaluate(`window.pip.playerName = ${JSON.stringify(name || 'Marco')}`);
  await step(page, 2);
  expect(await entity(page, 'door')).toEqual({ open: true });
});

test('console: setters outside level 8 answer "not now" and change nothing', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'part A runs on Chromium only');
  const logs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'log') logs.push(m.text());
  });
  await open(page, `?level=1&${QUERY}`);
  await step(page, 2);
  await page.evaluate('window.pip.gravity = 700');
  await expect.poll(() => logs.some((l) => l.includes(it('console.notnow')))).toBe(true);
  expect(await entity(page, 'gravity')).toBeNull();
});

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.locator('#stage').screenshot({ path: `e2e/__screenshots__/${name}.png` });
const skip = (page: Page): Promise<void> => page.evaluate(`${api}.skipDialogues()`);

/** One stop of the bot: stand on [xa, xb] (centre of Pip) with the feet at y; jump from [ja, jb]. */
interface Stop {
  xa: number;
  xb: number;
  y: number;
  ja: number;
  jb: number;
  /** Console shortcuts applied once there. */
  console?: string[];
}

const STOPS: Stop[] = [
  { xa: 32, xb: 216, y: 960, ja: 40, jb: 200 },
  { xa: 64, xb: 216, y: 912, ja: 70, jb: 210 },
  { xa: 64, xb: 216, y: 816, ja: 70, jb: 210 },
  { xa: 96, xb: 328, y: 704, ja: 100, jb: 210 },
  { xa: 272, xb: 360, y: 656, ja: 280, jb: 322 },
  { xa: 388, xb: 500, y: 576, ja: 335, jb: 358 },
  { xa: 320, xb: 432, y: 528, ja: 392, jb: 428 },
  { xa: 224, xb: 352, y: 480, ja: 330, jb: 349 },
  { xa: 192, xb: 320, y: 384, ja: 230, jb: 316 },
  { xa: 280, xb: 500, y: 304, ja: 225, jb: 250 },
  { xa: 180, xb: 262, y: 256, ja: 282, jb: 300 },
];

/** Plays the stops in the page; returns the number of the first stop that failed, or -1. */
function runBot(
  page: Page,
  stops: Stop[],
  from: number,
  consoleName: string | null,
): Promise<number | string> {
  return page.evaluate(
    ({ stops: S, from: f, name }) => {
      const T = (
        window as unknown as Record<
          string,
          {
            player(): { x: number; y: number; vy: number; onGround: boolean };
            skipDialogues(): void;
            release(): void;
            hold(a: string[]): void;
            step(n: number): void;
          }
        >
      ).__STILL_HERE_TEST__;
      if (!T) throw new Error('no test api');
      const pipApi = (window as unknown as { pip: Record<string, unknown> }).pip;
      const trace: string[] = [];
      for (let k = f; k < S.length; k++) {
        const s = S[k];
        if (!s) continue;
        let ok = false;
        for (let i = 0; i < 900; i++) {
          T.skipDialogues();
          const p = T.player();
          const cx = p.x + 5;
          const feet = p.y + 15;
          if (p.onGround && Math.abs(feet - s.y) < 1 && cx >= s.xa && cx <= s.xb) {
            ok = true;
            break;
          }
          const keys: string[] = [];
          if (p.onGround) {
            if (cx >= s.ja && cx <= s.jb) keys.push('jump');
            else keys.push(cx < s.ja ? 'right' : 'left');
          } else {
            if (p.vy < 0) keys.push('jump');
          }
          if (!p.onGround && feet <= s.y + 4) {
            if (cx < s.xa + 4) keys.push('right');
            else if (cx > s.xb - 4) keys.push('left');
          }
          if (i % 6 === 0)
            trace.push(`${Math.round(p.x)},${Math.round(p.y)},${p.onGround ? 'g' : 'a'}${keys.join('+')}`);
          T.release();
          T.hold(keys);
          T.step(1);
        }
        T.release();
        T.step(2);
        if (name !== null) {
          pipApi.gravity = 700;
          pipApi.playerName = name;
          pipApi.loop = false;
          T.step(1);
        }
        if (!ok) return `${String(k)}:${trace.slice(-60).join(' ')}`;
      }
      return -1;
    },
    { stops, from, name: consoleName },
  );
}

async function pressInteract(page: Page): Promise<void> {
  await page.evaluate(`${api}.hold(['interact'])`);
  await step(page, 1);
  await page.evaluate(`${api}.release()`);
  await step(page, 1);
}

test('level 8: the bot climbs the lines, changes the three values and leaves for level 9', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await skip(page);
  await shot(page, 'l8-start');
  expect(await runBot(page, STOPS.slice(0, 5), 0, null)).toBe(-1);
  expect(await entity(page, 'gravity')).toEqual({ value: 700 });
  expect(await entity(page, 'door')).toEqual({ open: true });
  await shot(page, 'l8-name');
  expect((await st(page)).checkpoint).toBe('door');
  expect(await runBot(page, STOPS.slice(5), 0, null)).toBe(-1);
  expect(await entity(page, 'cage')).toEqual({ open: true });
  await skip(page);
  await shot(page, 'l8-portrait');
  await pressInteract(page);
  await expect.poll(async () => (await st(page)).level).toBe(9);
  expect(errors).toEqual([]);
});

test('level 8: the three values can be set from the console alone', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the console setters are checked on Chromium (part A)');
  await open(page, `?level=8&${QUERY}`);
  await step(page, 2);
  await skip(page);
  const name = await page.evaluate<string>(`${api}.state().name`);
  await page.evaluate(
    ({ n }) => {
      const w = window as unknown as { pip: Record<string, unknown> };
      w.pip.gravity = 700;
      w.pip.playerName = n || 'Marco';
      w.pip.loop = false;
    },
    { n: name },
  );
  await step(page, 2);
  expect(await entity(page, 'door')).toEqual({ open: true });
  expect(await entity(page, 'cage')).toEqual({ open: true });
  expect(await entity(page, 'gravity')).toEqual({ value: 700 });
  expect((await st(page)).checkpoint).toBe('cage');
});

test('level 8: the language changes the comments of Marco and not the code', async ({ page }) => {
  await open(page, `?level=8&${QUERY}`);
  await step(page, 3);
  await skip(page);
  const read = (): Promise<{ comments: string[]; code: string[] }> =>
    page.evaluate<{ comments: string[]; code: string[] }>(`${api}.level8Texts()`);
  const before = await read();
  expect(before.comments[0]).toBe(it('l08.c01'));
  await page.getByTestId('lang-toggle').getByText('EN').click();
  await step(page, 3);
  const after = await read();
  expect(after.comments[0]).toBe(en('l08.c01'));
  expect(after.comments[16]).toBe(en('l08.c15c'));
  expect(after.code).toEqual(before.code);
});
