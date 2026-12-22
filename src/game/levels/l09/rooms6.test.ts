import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import type { LevelEvent } from '../../room';
import { createLevel9, type Level9 } from './logic';

interface Rig {
  room: Level9;
  run(n: number, mask?: number): LevelEvent[];
}

function make(extra: { aid?: boolean } = {}): Rig {
  const room = createLevel9({
    checkpoint: 'r6',
    levelState: { room: 6 },
    rng: createRng(1).fork('l09'),
    bubbleTicks: () => 100,
    manual: true,
  });
  if (extra.aid) room.setAid(true);
  let prev = 0;
  return {
    room,
    run(n, mask = 0) {
      const out: LevelEvent[] = [];
      for (let i = 0; i < n; i++) {
        out.push(...room.tick(makeInput(mask, prev)));
        prev = mask;
      }
      return out;
    },
  };
}

const keysOf = (ev: LevelEvent[]): string[] => ev.flatMap((e) => (e.t === 'dialogue' ? [...e.keys] : []));
const has = (ev: LevelEvent[], e: LevelEvent): boolean =>
  ev.some((x) => JSON.stringify(x) === JSON.stringify(e));

/** Walks right, jumping (held for 30 of 40 ticks) near the step and the platform, until Pip is on the throne. */
function climbThrone(t: Rig): LevelEvent[] {
  const out: LevelEvent[] = [];
  let prev = 0;
  for (let i = 0; i < 400 && t.room.entity('throne')?.state === 'climb'; i++) {
    const x = t.room.pip().x;
    const near = x + 10 > 272 - 14 && x < 340;
    const mask = Action.Right | (near && i % 40 < 30 ? Action.Jump : 0);
    out.push(...t.room.tick(makeInput(mask, prev)));
    prev = mask;
  }
  return out;
}

describe('level 9 room 6 (the throne)', () => {
  it('prints the console message and starts the throne hints on entry', () => {
    const t = make();
    const ev = t.run(1);
    expect(has(ev, { t: 'console', key: 'console.l09' })).toBe(true);
    expect(has(ev, { t: 'hint-step', id: 'throne' })).toBe(true);
    expect(t.room.view()?.level9?.codeLine).toBeNull();
  });

  it('climbing on the throne starts the first four lines; the line appears afterwards', () => {
    const t = make();
    t.run(1);
    const ev = climbThrone(t);
    expect(keysOf(ev)).toEqual(['l09.t7.01', 'l09.t7.02', 'l09.t7.03', 'l09.t7.04']);
    expect(t.room.view()?.level9?.codeLine).toBeNull();
    const done = t.room.dialogueDone();
    expect(has(done, { t: 'sfx', key: 'sfx.glitch' })).toBe(true);
    expect(t.room.view()?.level9?.codeLine).toMatchObject({
      x: 160,
      y: 144,
      w: 216,
      text: 'const KING_MUST_WIN = true;',
    });
  });

  it('the king blocks the door until the bow; landing on the line turns true into false', () => {
    const t = make();
    t.run(1);
    climbThrone(t);
    t.room.dialogueDone();
    expect(t.room.entity('door')).toMatchObject({ open: false });
    // Walk left under the line and jump onto it.
    let landed: LevelEvent[] = [];
    let prev = 0;
    for (let i = 0; i < 400 && !has(landed, { t: 'sfx', key: 'sfx.toggle' }); i++) {
      const x = t.room.pip().x;
      const mask = x > 330 ? Action.Left : i % 40 < 30 ? Action.Jump : 0;
      landed = t.room.tick(makeInput(mask, prev));
      prev = mask;
    }
    expect(has(landed, { t: 'sfx', key: 'sfx.toggle' })).toBe(true);
    expect(keysOf(landed)).toEqual([
      'l09.t7.05',
      'l09.t7.06',
      'l09.t7.07',
      'l09.t7.08',
      'l09.t7.09',
      'l09.t7.10',
      'l09.t7.11',
      'l09.t7.12',
    ]);
    expect(t.room.view()?.level9?.codeLine?.text).toBe('const KING_MUST_WIN = false;');
    // The bow at l09.t7.10: music, calm glitch, door free.
    const bow = t.room.dialogueLine('l09.t7.10');
    expect(has(bow, { t: 'music', theme: 'major' })).toBe(true);
    expect(has(bow, { t: 'glitch', trigger: 'calm' })).toBe(true);
    expect(t.room.entity('door')).toMatchObject({ open: true });
    expect(t.room.view()?.level9?.king).toMatchObject({ x: 26 * 16 + 8 - 12, angle: 30 });
    t.room.dialogueLine('l09.t7.11');
    expect(t.room.view()?.level9?.king).toMatchObject({ x: 22 * 16 + 8 - 12, y: 192 });
    expect(t.room.view()?.level9?.king?.angle).toBeUndefined();
    t.room.dialogueDone();
    expect(t.room.entity('throne')).toMatchObject({ state: 'open' });
  });

  it('without the bow the door does nothing', () => {
    const t = make();
    t.run(1);
    climbThrone(t);
    t.room.dialogueDone();
    const ev = t.run(1, Action.Interact);
    expect(ev.some((e) => e.t === 'complete')).toBe(false);
  });

  it('after the bow the door leads to level 10 (complete)', () => {
    const t = make({ aid: true });
    t.run(1);
    climbThrone(t);
    t.room.dialogueDone();
    t.run(10);
    t.run(1, Action.Interact);
    t.room.dialogueLine('l09.t7.10');
    t.room.dialogueDone();
    let done = false;
    let prev = 0;
    for (let i = 0; i < 300 && !done; i++) {
      const col = Math.floor((t.room.pip().x + 5) / 16);
      const mask = col < 29 ? Action.Right : Action.Interact;
      done = t.room.tick(makeInput(mask, prev)).some((e) => e.t === 'complete');
      prev = mask;
    }
    expect(done).toBe(true);
  });

  it('E on the throne does nothing without the aid: the line stays true', () => {
    const t = make();
    t.run(1);
    climbThrone(t);
    t.room.dialogueDone();
    t.run(10);
    const ev = t.run(1, Action.Interact);
    expect(has(ev, { t: 'sfx', key: 'sfx.toggle' })).toBe(false);
    expect(t.room.view()?.level9?.codeLine?.text).toBe('const KING_MUST_WIN = true;');
    expect(t.room.entity('throne')).toMatchObject({ state: 'line' });
  });

  it('the line is not there while the first dialogue is open: jumping toggles nothing', () => {
    const t = make();
    t.run(1);
    climbThrone(t);
    expect(t.room.entity('throne')).toMatchObject({ state: 'talk1' });
    const ev: LevelEvent[] = [];
    let prev = 0;
    for (let i = 0; i < 60; i++) {
      const mask = i < 30 ? Action.Jump : 0;
      ev.push(...t.room.tick(makeInput(mask, prev)));
      prev = mask;
    }
    expect(has(ev, { t: 'sfx', key: 'sfx.toggle' })).toBe(false);
    expect(t.room.view()?.level9?.codeLine).toBeNull();
  });

  it('the king starts in front of the closed door', () => {
    const t = make();
    t.run(1);
    expect(t.room.entity('door')).toMatchObject({ col: 29, row: 11, open: false });
    expect(t.room.entity('king')).toMatchObject({ aside: false, bowing: false });
    expect(t.room.view()?.level9?.king).toMatchObject({ x: 26 * 16 + 8 - 12 });
  });

  it('with the aid, E on the throne changes the line', () => {
    const t = make({ aid: true });
    t.run(1);
    climbThrone(t);
    t.room.dialogueDone();
    t.run(10);
    const ev = t.run(1, Action.Interact);
    expect(has(ev, { t: 'sfx', key: 'sfx.toggle' })).toBe(true);
    expect(t.room.view()?.level9?.codeLine?.text).toBe('const KING_MUST_WIN = false;');
  });
});
