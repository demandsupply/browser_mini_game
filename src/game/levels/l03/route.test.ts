import { describe, expect, it } from 'vitest';
import { makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import { createLevel3 } from './logic';
import { newRouteMem, routeL3 } from './route';

/** Runs the bot from `P` after `wait` ticks of sneak; returns the outcome. */
function run(
  wait: number,
  reckless: boolean,
): { deaths: number; ticks: number; where: string; nook: boolean } {
  const room = createLevel3({
    checkpoint: null,
    levelState: { code: '1234' },
    rng: createRng(1).fork('l03'),
    bubbleTicks: () => 100,
  });
  let prev = 0;
  const tick = (m: number): { t: string }[] => {
    const o = room.tick(makeInput(m, prev));
    prev = m;
    return o;
  };
  for (let i = 0; i < 90 + 205; i++) tick(0);
  room.dialogueDone();
  for (let i = 0; i < 60 + wait; i++) tick(0);
  const mem = newRouteMem(reckless);
  let deaths = 0;
  let nook = false;
  let n = 0;
  while (n < 1500 && room.where() === 'canvas' && room.phase() !== 'title') {
    const p = room.pip();
    const l = room.entity('light') as { x: number; dir: number; t: number; on: boolean };
    const mask = routeL3(
      { pip: { x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.grounded }, light: l },
      mem,
    );
    const ev = tick(mask);
    deaths += ev.filter((e) => e.t === 'death').length;
    if (mem.stage === 'hide') nook = true;
    n++;
  }
  return { deaths, ticks: n, where: room.where(), nook };
}

describe('routeL3', () => {
  it('reaches the title without dying from every phase of the light', () => {
    for (let w = 0; w < 360; w += 30) {
      const r = run(w, false);
      expect(r, `wait ${String(w)}`).toMatchObject({ deaths: 0, where: 'title', nook: true });
      expect(r.ticks).toBeLessThan(1500);
    }
  });

  it('dies without waiting in the nook for at least one phase', () => {
    let deaths = 0;
    for (let w = 0; w < 360; w += 30) deaths += run(w, true).deaths;
    expect(deaths).toBeGreaterThan(0);
  });
});
