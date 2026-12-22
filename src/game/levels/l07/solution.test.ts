import { describe, expect, it } from 'vitest';
import { Action, expandRle, makeInput, type Rle } from '../../../core/input';
import { createRng } from '../../../core/rng';
import type { LevelEvent } from '../../room';
import { GUIDED_A, GUIDED_B } from './data';
import { createLevel7, type Level7 } from './logic';

/** Pip walks to the plate A and stands there (the same inputs feed the guided echoes). */
const PATH_A: Rle = GUIDED_A;
/** Pip walks to the plate B and stands there. */
const PATH_B: Rle = GUIDED_B;
/** Pip climbs the platforms and reaches the door (found with a search on the physics). */
const PATH_DOOR: Rle = [
  [2, 7],
  [6, 1],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 3],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 3],
  [4, 1],
  [0, 1],
  [2, 4],
  [0, 1],
  [2, 5],
  [6, 1],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 3],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 3],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 1],
  [0, 1],
  [2, 6],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 1],
  [0, 1],
  [2, 5],
  [0, 1],
  [2, 2],
  [4, 1],
  [6, 2],
  [4, 1],
  [6, 2],
  [4, 1],
  [6, 1],
  [2, 1],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 4],
  [6, 1],
  [4, 1],
  [6, 2],
  [4, 1],
  [6, 3],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 1],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 1],
  [6, 2],
  [4, 2],
  [6, 4],
  [0, 1],
  [2, 5],
  [0, 1],
  [2, 3],
  [6, 1],
  [0, 2],
  [2, 3],
  [0, 2],
  [2, 4],
  [0, 1],
  [2, 2],
  [4, 1],
  [6, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 3],
  [4, 1],
  [6, 2],
  [4, 1],
  [6, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 1],
  [2, 2],
  [0, 2],
  [2, 4],
  [4, 1],
  [2, 2],
  [0, 1],
  [2, 3],
  [0, 1],
  [2, 1],
];

interface Run {
  room: Level7;
  events: LevelEvent[];
  ticks: number;
  prev: number;
}

function start(over: { checkpoint?: string | null; levelState?: unknown } = {}): Run {
  const room = createLevel7({
    checkpoint: over.checkpoint ?? null,
    levelState: over.levelState ?? {},
    ghosts: [],
    rng: createRng(9),
  });
  const r: Run = { room, events: [], ticks: 0, prev: 0 };
  r.events.push(...room.tick(makeInput(0, 0)));
  room.dialogueDone();
  return r;
}

function press(r: Run, mask: number): void {
  r.events.push(...r.room.tick(makeInput(mask, r.prev)));
  r.prev = mask;
  r.ticks++;
}

function play(r: Run, rle: Rle, pad = 0): void {
  for (let i = 0; i < pad; i++) press(r, 0);
  for (const m of expandRle(rle)) press(r, m);
}

function restart(r: Run): void {
  r.prev = 0;
  press(r, Action.Restart);
  r.prev = 0;
  r.ticks = 0;
  if (r.room.phase() === 'cycleIntro') {
    r.room.tick(makeInput(0, 0));
    r.room.dialogueDone();
  }
}

const kingEntered = (r: Run): boolean =>
  r.events.some((e) => e.t === 'dialogue' && e.keys[0] === 'l07.king.01');

function threeCycles(): Run {
  const r = start();
  play(r, PATH_A);
  restart(r);
  play(r, PATH_B);
  restart(r);
  return r;
}

describe('solution of level 7 (GDD 8.7)', () => {
  it('opens the door with the two echoes within 6 s and Pip enters in cycle 3', () => {
    const r = threeCycles();
    expect(r.room.cycle()).toBe(3);
    expect(r.room.view()?.level7?.echoes).toHaveLength(2);
    let opened = -1;
    for (let i = 0; i < 360 && opened < 0; i++) {
      press(r, 0);
      if (r.room.entity('door')?.open === true) opened = i;
    }
    expect(opened).toBeGreaterThanOrEqual(0);
    // Pip, from the start of a new run of the same cycle.
    const q = start();
    play(q, PATH_A);
    restart(q);
    play(q, PATH_B);
    restart(q);
    play(q, PATH_DOOR, 100);
    expect(kingEntered(q)).toBe(true);
    expect(q.ticks).toBeLessThan(1500);
    expect(q.room.phase()).toBe('king');
    const done = q.room.dialogueDone();
    expect(done).toContainEqual({ t: 'complete' });
    expect(q.room.phase()).toBe('done');
  });

  it('lets the entry win over the end of the timer in the same tick', () => {
    const probe = start();
    play(probe, PATH_A);
    restart(probe);
    play(probe, PATH_B);
    restart(probe);
    play(probe, PATH_DOOR, 100);
    // the first run stopped at the end of the path: find the tick of the entry with a second probe
    const p2 = start();
    play(p2, PATH_A);
    restart(p2);
    play(p2, PATH_B);
    restart(p2);
    for (const m of [...Array.from({ length: 100 }, () => 0), ...expandRle(PATH_DOOR)]) {
      press(p2, m);
      if (kingEntered(p2)) break;
    }
    const entry = p2.ticks;
    const r = start();
    play(r, PATH_A);
    restart(r);
    play(r, PATH_B);
    restart(r);
    for (let i = 0; i < 1600 - entry; i++) press(r, 0);
    for (const m of expandRle(PATH_DOOR)) {
      press(r, m);
      if (kingEntered(r)) break;
    }
    expect(r.ticks).toBe(1500);
    expect(kingEntered(r)).toBe(true);
    expect(r.room.phase()).toBe('king');
    expect(r.room.cycle()).toBe(3);
  });

  it('works with the guided echoes fallback', () => {
    const r = start();
    r.room.setAid(true);
    restart(r);
    expect(r.room.view()?.level7?.echoes).toHaveLength(2);
    play(r, PATH_DOOR, 100);
    expect(kingEntered(r)).toBe(true);
    expect(r.room.dialogueDone()).toContainEqual({ t: 'complete' });
  });
});

describe('door and plates', () => {
  const sfx = (r: Run, key: string): number => r.events.filter((e) => e.t === 'sfx' && e.key === key).length;

  it('stays closed with only one plate pressed by an echo', () => {
    for (const path of [PATH_A, PATH_B]) {
      const r = start();
      play(r, path);
      restart(r);
      for (let i = 0; i < 400; i++) press(r, 0);
      expect(r.room.entity('door')).toEqual({ open: false, everOpened: false });
      expect(r.room.entity(path === PATH_A ? 'plateA' : 'plateB')).toEqual({ pressed: true });
    }
  });

  it('opens with an echo on A and Pip on B, and closes again when Pip leaves', () => {
    const r = start();
    play(r, PATH_A);
    restart(r);
    play(r, PATH_B);
    expect(r.room.entity('door')).toEqual({ open: true, everOpened: true });
    expect(sfx(r, 'sfx.door')).toBe(1);
    expect(r.events.filter((e) => e.t === 'say' && e.key === 'l07.open.01')).toHaveLength(1);
    const before = sfx(r, 'sfx.plate.release');
    for (let i = 0; i < 30; i++) press(r, Action.Left);
    expect(r.room.entity('door')).toEqual({ open: false, everOpened: true });
    expect(sfx(r, 'sfx.plate.release')).toBeGreaterThan(before);
    // coming back opens it again without repeating the bubble
    for (let i = 0; i < 80; i++) press(r, Action.Right);
    expect(r.events.filter((e) => e.t === 'say' && e.key === 'l07.open.01')).toHaveLength(1);
  });

  it('opens with an echo on A and an echo on B, and an echo on the door does not enter', () => {
    const r = start();
    play(r, PATH_DOOR);
    restart(r);
    play(r, PATH_A);
    restart(r);
    play(r, PATH_B);
    restart(r);
    for (let i = 0; i < 500; i++) press(r, 0);
    expect(r.room.entity('door')).toEqual({ open: true, everOpened: true });
    expect(kingEntered(r)).toBe(false);
    expect(r.room.phase()).toBe('play');
    expect(r.room.view()?.level7?.echoes).toHaveLength(3);
  });

  it('opens the note N5 once and again with E', () => {
    const r = start();
    const notes = (): number => r.events.filter((e) => e.t === 'note' && e.id === 'n5').length;
    for (let i = 0; i < 400 && r.room.pip().x < 380; i++) press(r, Action.Right);
    for (let i = 0; i < 40; i++) press(r, Action.Right | Action.Jump);
    for (let i = 0; i < 40; i++) press(r, Action.Right);
    while (r.room.pip().x > 450) press(r, Action.Left);
    for (let i = 0; i < 25; i++) press(r, Action.Jump);
    for (let i = 0; i < 40; i++) press(r, 0);
    expect(r.room.pip().y).toBeLessThan(200);
    expect(notes()).toBe(1);
    press(r, Action.Interact);
    expect(notes()).toBe(2);
  });
});
