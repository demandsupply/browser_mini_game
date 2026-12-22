import { describe, expect, it } from 'vitest';
import { makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import type { LevelEvent } from '../../room';
import { createLevel9, type Level9 } from './logic';
import { newRouteMem, routeL9, type RouteObs } from './route';

interface Run {
  hits: number;
  ticks: number;
  phase: string;
  room: Level9;
  events: LevelEvent[];
}

/** Plays from a fresh start with the controller; the dialogues are closed at once. */
function play(seed: number, aid: boolean, maxTicks: number, stopAt: string, idle = 0): Run {
  const room = createLevel9({
    checkpoint: null,
    levelState: { entered: true },
    rng: createRng(seed).fork('l09'),
    bubbleTicks: () => 100,
  });
  const mem = newRouteMem();
  const events: LevelEvent[] = [];
  let prev = 0;
  let hits = 0;
  let n = 0;
  const feed = (ev: LevelEvent[]): void => {
    events.push(...ev);
    for (const e of ev) {
      if (e.t === 'dialogue') feed(room.dialogueDone());
      if (e.t === 'bubble' && e.key === 'l09.t1.hit') hits++;
    }
  };
  while (n < maxTicks && room.phase() !== stopAt) {
    room.setAid(aid);
    const p = room.pip();
    const obs: RouteObs = {
      phase: room.phase(),
      pip: { x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.grounded },
      bolts: (room.entity('bolts')?.list ?? []) as RouteObs['bolts'],
      shocks: (room.entity('shocks')?.list ?? []) as RouteObs['shocks'],
    };
    const mask = n < idle ? 0 : routeL9(obs, mem);
    feed(room.tick(makeInput(mask, prev)));
    prev = mask;
    n++;
  }
  return { hits, ticks: n, phase: room.phase(), room, events };
}

describe('routeL9', { timeout: 60_000 }, () => {
  it('dodges the three waves without a hit for seeds 1 to 5', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const r = play(seed, false, 2400, 'trial2');
      expect(r.hits, `seed ${String(seed)}`).toBe(0);
      expect(r.phase, `seed ${String(seed)}`).toBe('trial2');
      expect(r.ticks).toBeLessThan(2400);
    }
  });

  it('is stable whatever Pip does during the banner (walks on after 0 to 140 idle ticks)', () => {
    for (let idle = 0; idle <= 140; idle += 10) {
      const r = play(1, false, 2600, 'trial2', idle);
      expect(r.hits, `idle ${String(idle)}`).toBe(0);
      expect(r.phase).toBe('trial2');
    }
  }, 60_000);

  it('dodges them with the aid active from the start', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const r = play(seed, true, 2400, 'trial2');
      expect(r.hits, `seed ${String(seed)}`).toBe(0);
      expect(r.phase).toBe('trial2');
    }
  });

  it('then walks to the tube, opens the gate with the code and reaches the door of room 2', () => {
    const r = play(1, false, 3000, 'title');
    expect(r.phase).toBe('title');
    const room = r.room;
    room.keypadSubmit(room.code());
    const mem = newRouteMem();
    let prev = 0;
    for (let i = 0; i < 1500 && room.room() === 1; i++) {
      const p = room.pip();
      const mask = routeL9(
        {
          phase: room.phase(),
          pip: { x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.grounded },
          bolts: [],
          shocks: [],
        },
        mem,
      );
      room.tick(makeInput(mask, prev));
      prev = mask;
    }
    expect(room.room()).toBe(2);
  });
});
