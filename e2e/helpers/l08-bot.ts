/** Level 8 bot shared by the level 8 spec and the full playthrough. */
import { type Page } from '@playwright/test';
import { step } from './app';

const api = 'window.__STILL_HERE_TEST__';

/** One stop of the bot: stand on [xa, xb] (centre of Pip) with the feet at y; jump from [ja, jb]. */
export interface Stop {
  xa: number;
  xb: number;
  y: number;
  ja: number;
  jb: number;
  /** Console shortcuts applied once there. */
  console?: string[];
}

export const STOPS: Stop[] = [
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
export function runBot(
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

export async function pressInteract(page: Page): Promise<void> {
  await page.evaluate(`${api}.hold(['interact'])`);
  await step(page, 1);
  await page.evaluate(`${api}.release()`);
  await step(page, 1);
}
