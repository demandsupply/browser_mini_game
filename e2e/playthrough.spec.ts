import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { Action } from '../src/core/input';
import type { Rle } from '../src/core/input';
import { L01_MAP } from '../src/game/levels/l01/data';
import type { PipState } from '../src/game/entities/pip';
import { chainIndexOf, routeInput } from '../src/game/levels/l02/route';
import { newRouteMem, routeL3, type RouteMem, type RouteObs } from '../src/game/levels/l03/route';
import { GUIDED_A, GUIDED_B, SOLUTION_DOOR } from '../src/game/levels/l07/data';
import { collectErrors, open, state, step, waitReady } from './helpers/app';
import { BOT } from './helpers/l01-bot';
import { pressInteract, runBot, STOPS } from './helpers/l08-bot';
import { fullRun } from './helpers/l09-run';

/**
 * The whole game from a clean profile to the post-game, on every browser: menu, ten levels with the bots of the
 * level specs, and the closing of the tab at level 10 (PIANO F30). Real hint times (no `hintScale`), `fast=1`.
 */
const api = 'window.__STILL_HERE_TEST__';
const QUERY = 'manual=1&fast=1&seed=1&lang=it';
const CODE = /(\d) - (\d) - (\d) - (\d)/;

interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  where: string;
}
interface L6 {
  single?: boolean;
}

const ev = <T>(page: Page, expr: string): Promise<T> => page.evaluate<T>(expr);
const player = (page: Page): Promise<Player> => ev<Player>(page, `${api}.player()`);
const entity = <T>(page: Page, name: string): Promise<T> => ev<T>(page, `${api}.entity('${name}')`);
const skip = (page: Page): Promise<void> => ev(page, `${api}.skipDialogues()`);
const hold = (page: Page, a: string[]): Promise<void> => ev(page, `${api}.hold(${JSON.stringify(a)})`);
const release = (page: Page): Promise<void> => ev(page, `${api}.release()`);
const dialogueKey = (page: Page): Promise<string | null> =>
  ev<{ key: string | null }>(page, `${api}.dialogue()`).then((d) => d.key);
const levelOf = async (page: Page): Promise<number | null> => (await state(page)).level;

const names = (mask: number): string[] =>
  [
    mask & Action.Left ? 'left' : '',
    mask & Action.Right ? 'right' : '',
    mask & Action.Jump ? 'jump' : '',
  ].filter(Boolean);

async function expectLevel(page: Page, n: number): Promise<void> {
  await expect.poll(() => levelOf(page), { timeout: 15000 }).toBe(n);
}

/** Steps in small batches, closing notes and dialogues, until `cond` holds. */
async function until(page: Page, cond: () => Promise<boolean>, n = 4, max = 3000): Promise<void> {
  for (let i = 0; i < max; i += n) {
    if (await page.getByTestId('note-close').isVisible()) await page.getByTestId('note-close').click();
    await step(page, n);
    if (await cond()) return;
  }
  throw new Error('condition not reached');
}

async function walkUntil(page: Page, dir: string, cond: (p: Player) => boolean): Promise<void> {
  await hold(page, [dir]);
  await until(page, async () => cond(await player(page)));
  await release(page);
}

async function pressKey(page: Page, action: string, ticks = 2): Promise<void> {
  await hold(page, [action]);
  await step(page, ticks);
  await release(page);
  await step(page, 1);
}

/** Menu: language, photosensitivity warning, "New game". */
async function startNewGame(page: Page): Promise<void> {
  if (await page.getByTestId('panel-lang').isVisible()) await page.getByTestId('lang-it').click();
  await expect(page.getByTestId('panel-photo')).toBeVisible();
  await page.getByTestId('photo-continue').click();
  await expect(page.getByTestId('panel-menu')).toBeVisible();
  await page.getByTestId('menu-new').click();
  await expectLevel(page, 1);
}

async function playLevel1(page: Page): Promise<void> {
  await step(page, 30);
  const ticks = await ev<number>(page, `${BOT}(4200, ${JSON.stringify(L01_MAP)})`);
  expect(ticks).toBeLessThanOrEqual(4200);
  for (let i = 0; i < 400 && !(await page.getByTestId('name-input').isVisible()); i++) {
    if ((await dialogueKey(page)) !== null) await ev(page, `${api}.advanceDialogue()`);
    await step(page, 5);
  }
  await expect(page.getByTestId('name-input')).toBeFocused();
  await page.getByTestId('name-input').fill('Ada');
  await page.getByTestId('name-input').press('Enter');
  await ev(page, `(() => { for (let i = 0; i < 14; i++) ${api}.advanceDialogue(); })()`);
  await expectLevel(page, 2);
  expect(await state(page)).toMatchObject({ name: 'Ada' });
}

async function climbL2(page: Page, until2: number, reachedStart = -1): Promise<void> {
  let reached = reachedStart;
  for (let ticks = 0; ticks < 2400; ticks++) {
    const s = await ev<{ p: Player; open: boolean }>(
      page,
      `({ p: ${api}.player(), open: ${api}.dialogue().open })`,
    );
    if (s.open) {
      await skip(page);
      continue;
    }
    const pip = { x: s.p.x, y: s.p.y, vy: s.p.vy, grounded: s.p.onGround } as unknown as PipState;
    const idx = chainIndexOf(pip);
    if (idx !== null && idx >= 0) reached = Math.max(reached, idx);
    if (idx === until2) {
      await release(page);
      return;
    }
    const mask = routeInput(pip, reached);
    await ev(
      page,
      `(() => { ${api}.release(); ${api}.hold(${JSON.stringify(names(mask))}); ${api}.step(1); })()`,
    );
  }
  throw new Error('level 2 climb did not finish');
}

async function playLevel2(page: Page): Promise<void> {
  await hold(page, ['right']);
  for (let i = 0; i < 60; i++) {
    await step(page, 10);
    if ((await player(page)).x >= 501) break;
  }
  await release(page);
  for (let c = 0; c < 3; c++) {
    await hold(page, ['right']);
    await step(page, 62);
    await release(page);
    await step(page, 2);
  }
  await step(page, 48);
  await skip(page);
  expect((await player(page)).where).toBe('page');
  await page.getByTestId('l2-link').click();
  await climbL2(page, 0);
  await skip(page);
  await climbL2(page, 5, 0);
  await skip(page);
  expect(await ev(page, `${api}.entity('link').armed`)).toBe(true);
  await page.getByTestId('l2-link').click();
  await skip(page);
  await step(page, 60);
  await expectLevel(page, 3);
}

/** Types the code that Pip reads in the tab title into the keypad. */
async function typeTitleCode(page: Page): Promise<void> {
  for (let i = 0; i < 160; i++) {
    const m = CODE.exec(await page.title());
    if (m) {
      await page.keyboard.type(`${m[1] ?? ''}${m[2] ?? ''}${m[3] ?? ''}${m[4] ?? ''}`);
      await page.keyboard.press('Enter');
      return;
    }
    await step(page, 15);
  }
  throw new Error('the code never appeared in the title');
}

async function playLevel3(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    await step(page, 60);
    await skip(page);
    if ((await entity<{ on: boolean }>(page, 'light')).on) break;
  }
  const mem: RouteMem = newRouteMem();
  let ticks = 0;
  for (; ticks < 3000; ticks++) {
    if (await page.getByTestId('note-close').isVisible()) {
      await page.getByTestId('note-close').click();
      continue;
    }
    const obs = await ev<RouteObs>(page, `({ pip: ${api}.player(), light: ${api}.entity('light') })`);
    if ((await player(page)).where === 'title') break;
    const mask = routeL3(obs, mem);
    await ev(
      page,
      `(() => { ${api}.release(); ${api}.hold(${JSON.stringify(names(mask))}); ${api}.step(1); })()`,
    );
  }
  await release(page);
  expect(ticks).toBeLessThan(3000);
  await expect(page.getByTestId('keypad')).toBeVisible();
  await typeTitleCode(page);
  await step(page, 130);
  expect(await ev(page, `${api}.entity('gate').open`)).toBe(true);
  await hold(page, ['right']);
  for (let i = 0; i < 120; i++) {
    await step(page, 1);
    if ((await player(page)).x + 5 >= 258) break;
  }
  await release(page);
  for (let i = 0; i < 60 && Math.abs((await player(page)).vx) >= 1; i++) await step(page, 1);
  await hold(page, ['right', 'jump']);
  for (let i = 0; i < 120; i++) {
    await step(page, 1);
    const p = await player(page);
    if (p.onGround && p.y <= 192 - 15 + 0.5) break;
  }
  await release(page);
  await hold(page, ['right']);
  for (let i = 0; i < 120; i++) {
    await step(page, 5);
    if ((await player(page)).x + 5 >= 30 * 16 + 4) break;
  }
  await release(page);
  await pressKey(page, 'interact', 5);
  await step(page, 5);
  await expectLevel(page, 4);
}

async function resizeTo(page: Page, width: number, w: number): Promise<void> {
  await page.setViewportSize({ width, height: 700 });
  await expect
    .poll(async () => {
      await step(page, 1);
      return (await entity<{ w: number }>(page, 'world')).w;
    })
    .toBe(w);
}

async function playLevel4(page: Page): Promise<void> {
  await step(page, 100);
  await skip(page);
  await step(page, 2);
  await resizeTo(page, 760, 347);
  await step(page, 30);
  const beam = await entity<{ x0: number; x1: number }>(page, 'beam');
  await walkUntil(page, 'right', (p) => p.x > beam.x1 + 1);
  const cp = await entity<{ x: number }>(page, 'cp');
  await walkUntil(page, 'right', (p) => p.x + 5 > cp.x + 2);
  await resizeTo(page, 1280, 585);
  const rope = await entity<{ x0: number; x1: number }>(page, 'rope');
  await walkUntil(page, 'right', (p) => p.x + 5 > (rope.x0 + rope.x1) / 2);
  const door = await entity<{ x: number }>(page, 'door');
  await walkUntil(page, 'right', (p) => Math.abs(p.x + 5 - door.x) <= 4);
  await pressKey(page, 'interact');
  await skip(page);
  await step(page, 40);
  await expectLevel(page, 5);
}

async function playLevel5(page: Page): Promise<void> {
  await step(page, 100);
  await hold(page, ['right']);
  await until(page, async () => (await entity<{ state: string }>(page, 'key')).state === 'carried');
  await release(page);
  await until(page, async () => (await dialogueKey(page)) === 'l05.stuck.01', 10);
  await skip(page);
  await expect(page.getByTestId('l5-alert')).toBeVisible();
  await page.reload();
  await waitReady(page);
  await until(page, async () => (await dialogueKey(page)) === 'l05.back.01', 10, 400);
  await skip(page);
  await walkUntil(page, 'left', (p) => p.x <= 70);
  await pressKey(page, 'interact', 1);
  await skip(page);
  await step(page, 10);
  await expectLevel(page, 6);
}

/** Level 6 on a single tab: the "eyes" key replaces the second tab (GDD 8.6 fallback). */
async function playLevel6(page: Page): Promise<void> {
  await step(page, 100);
  for (let i = 0; i < 400 && !(await page.getByTestId('l6-single').isVisible()); i++) {
    await skip(page);
    await step(page, 100);
  }
  await expect(page.getByTestId('l6-single')).toBeVisible();
  await page.getByTestId('l6-single').click();
  await step(page, 100);
  expect((await entity<L6>(page, 'level6')).single).toBe(true);
  await hold(page, ['eyes']);
  await step(page, 300);
  await release(page);
  expect(await entity<{ open: boolean }>(page, 'gate')).toMatchObject({ open: true });
  expect(await entity<{ full: boolean }>(page, 'bridge')).toMatchObject({ full: true });
  await step(page, 20);
  await hold(page, ['right']);
  for (let i = 0; i < 1600; i += 4) {
    await skip(page);
    await step(page, 4);
    if ((await player(page)).x >= 60 * 16 - 6) break;
  }
  await release(page);
  await step(page, 15);
  await pressKey(page, 'interact', 1);
  await skip(page);
  await step(page, 5);
  await expectLevel(page, 7);
}

const ACTIONS = ['left', 'right', 'jump', 'interact'] as const;

async function playRle(page: Page, rle: Rle, pad = 0): Promise<void> {
  await skip(page);
  await page.evaluate(
    ({ rle: r, pad: p, names: n }) => {
      const t = (
        window as unknown as Record<
          string,
          { step(k: number): void; hold(a: string[]): void; release(): void }
        >
      ).__STILL_HERE_TEST__;
      if (!t) throw new Error('no test api');
      if (p > 0) t.step(p);
      for (const [mask, count] of r) {
        t.release();
        t.hold(n.filter((_, i) => (mask & (1 << i)) !== 0));
        t.step(count);
      }
      t.release();
    },
    { rle, pad, names: [...ACTIONS] as string[] },
  );
}

async function playLevel7(page: Page): Promise<void> {
  await step(page, 2);
  await skip(page);
  await step(page, 2);
  await playRle(page, GUIDED_A);
  expect(await entity<{ pressed: boolean }>(page, 'plateA')).toEqual({ pressed: true });
  await pressKey(page, 'restart', 1);
  await skip(page);
  await playRle(page, GUIDED_B);
  expect(await entity<{ open: boolean }>(page, 'door')).toMatchObject({ open: true });
  await pressKey(page, 'restart', 1);
  await skip(page);
  expect((await entity<{ n: number }>(page, 'cycle')).n).toBe(3);
  await playRle(page, SOLUTION_DOOR, 100);
  await skip(page);
  await step(page, 5);
  await expectLevel(page, 8);
}

async function playLevel8(page: Page): Promise<void> {
  await step(page, 2);
  await skip(page);
  expect(await runBot(page, STOPS.slice(0, 5), 0, null)).toBe(-1);
  expect(await runBot(page, STOPS.slice(5), 0, null)).toBe(-1);
  await skip(page);
  await pressInteract(page);
  await expectLevel(page, 9);
}

/** Level 10: the dialogue arms the closing, then the tab is closed and a new one shows the post-game. */
async function playLevel10(page: Page, context: BrowserContext): Promise<{ page: Page; errors: string[] }> {
  for (let i = 0; i < 100 && (await dialogueKey(page)) === null; i++) await step(page, 60);
  expect(await dialogueKey(page)).toBe('l10.01');
  for (let i = 0; i < 80 && (await dialogueKey(page)) !== 'l10.12'; i++) {
    await ev(page, `${api}.advanceDialogue()`);
    await step(page, 1);
  }
  expect(await dialogueKey(page)).toBe('l10.12');
  expect(await state(page)).toMatchObject({ ending: 'armed' });
  await skip(page);
  await step(page, 30);
  await expect.poll(() => page.title()).toBe('Ciao, Ada');
  await page.close({ runBeforeUnload: true });
  const next = await context.newPage();
  const nextErrors = collectErrors(next);
  await open(next, `?${QUERY.replace('&lang=it', '')}`);
  // WebKit may still deliver the closed tab's last heartbeat: the new tab then asks to take over.
  await expect.poll(async () => (await state(next)).tab, { timeout: 15000 }).not.toBe('probing');
  if ((await state(next)).tab === 'duplicate') await next.getByTestId('dup-here').click();
  await expect.poll(async () => (await state(next)).screen, { timeout: 15000 }).toBe('post');
  expect(await state(next)).toMatchObject({ ending: 'done' });
  return { page: next, errors: nextErrors };
}

test('the whole game, from the menu to the post-game @lungo', async ({ page, context }) => {
  test.setTimeout(15 * 60_000);
  // `setViewportSize` also shrinks `screen.availWidth`, which would look like a small screen (GDD 8.4).
  await context.addInitScript(() => {
    Object.defineProperty(window.screen, 'availWidth', { get: () => 1920 });
    document.addEventListener('securitypolicyviolation', (e) => {
      // eslint-disable-next-line no-console
      console.warn(`CSPVIOLATION ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  const violations: string[] = [];
  context.on('console', (m) => {
    if (m.text().startsWith('CSPVIOLATION')) violations.push(m.text());
  });
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  await open(page, `?${QUERY}`);

  await startNewGame(page);
  await playLevel1(page);
  await playLevel2(page);
  await playLevel3(page);
  await playLevel4(page);
  await playLevel5(page);
  await playLevel6(page);
  await playLevel7(page);
  await playLevel8(page);
  await fullRun(page, context, false, 2);
  expect(await levelOf(page)).toBe(10);
  const post = await playLevel10(page, context);
  await expect(post.page.getByTestId('post-note')).toBeVisible();

  expect(errors).toEqual([]);
  expect(post.errors).toEqual([]);
  expect(violations).toEqual([]);
});
