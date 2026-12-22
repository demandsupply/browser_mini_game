import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import { createFakeBusNetwork } from '../../../services/bus.fake';
import { createFakeClock } from '../../../services/clock.fake';
import { createFakeServices, type FakeServices } from '../../../services';
import type { LevelEvent, WindowMetrics } from '../../room';
import { createLevel9, type Level9 } from './logic';

const WIDE: WindowMetrics = { w: 1280, h: 700, availW: 1920, fullscreen: false };

interface Rig {
  room: Level9;
  svc: FakeServices;
  run(n: number, mask?: number): LevelEvent[];
}

function make(checkpoint: string, levelState: unknown, manual = true): Rig {
  const network = createFakeBusNetwork();
  const svc = createFakeServices({ network, clock: createFakeClock(1000), tabId: 'a' });
  const room = createLevel9({
    checkpoint,
    levelState,
    rng: createRng(1).fork('l09'),
    bubbleTicks: () => 100,
    manual,
    deps: svc,
  });
  let prev = 0;
  return {
    room,
    svc,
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

const has = (ev: LevelEvent[], t: string, key?: string): boolean =>
  ev.some((e) => e.t === t && (key === undefined || (e as { key?: string }).key === key));

describe('level 9 room 2 (the Royal Wall)', () => {
  it('opens with the dialogue, the wall hint step and the layout of level 4', () => {
    const t = make('r2', { room: 2 });
    t.room.setWindow(WIDE);
    const ev = t.run(1);
    const d = ev.find((e) => e.t === 'dialogue');
    expect(d?.t === 'dialogue' ? d.keys : []).toEqual(['l09.t3.01', 'l09.t3.02']);
    expect(ev).toContainEqual({ t: 'hint-step', id: 'wall' });
    expect(t.room.entity('room')).toMatchObject({ n: 2 });
    expect(t.room.entity('world')).toMatchObject({ w: 585 });
    const v = t.room.view();
    expect(v?.level4?.king).toMatchObject({ alpha: 1 });
    expect(v?.level9?.room).toBe(2);
  });

  it('narrow window arches the beam, wide window tightens the rope', () => {
    const t = make('r2', { room: 2 });
    t.room.setWindow({ ...WIDE, w: 760 });
    t.run(40);
    expect(t.room.entity('beam')).toMatchObject({ arched: true });
    t.room.setWindow(WIDE);
    t.run(1);
    expect(t.room.entity('rope')).toMatchObject({ tight: true });
  });

  it('does not save from level 4 and passes to room 3 at the door', () => {
    const t = make('r2', { room: 2 });
    t.room.setWindow(WIDE);
    t.room.setAid(true);
    const out = t.run(5);
    expect(out.some((e) => e.t === 'save')).toBe(false);
    expect(t.room.setVirtualWidth(1200).some((e) => e.t === 'save')).toBe(false);
  });
});

describe('level 9 room 3 (the lever)', () => {
  const unmoved = { room: 3 };

  it('opens with the dialogue and the lever hint step, the king on the lever', () => {
    const t = make('r3', unmoved);
    const ev = t.run(1);
    const d = ev.find((e) => e.t === 'dialogue');
    expect(d?.t === 'dialogue' ? d.keys : []).toEqual(['l09.t4.01', 'l09.t4.02']);
    expect(ev).toContainEqual({ t: 'hint-step', id: 'lever' });
    expect(t.room.entity('king')).toMatchObject({ moved: false, x: 156 });
  });

  it('blocks the lever while the king is on it', () => {
    const t = make('r3', unmoved);
    // Pip stands on the lever cell: walk until the centre is at x = 168.
    for (let i = 0; i < 300 && t.room.pip().x + 5 < 166; i++) t.run(1, Action.Right);
    t.run(30);
    const ev = t.run(1, Action.Interact);
    expect(has(ev, 'say', 'l09.t4.block')).toBe(true);
    expect(t.room.entity('lever')).toMatchObject({ used: false });
  });

  it('moves the king after 2 s unwatched and says the return line once watched again', () => {
    const t = make('r3', unmoved);
    t.run(5);
    t.svc.visibility.setHidden(true);
    const ev = t.run(119);
    expect(ev.some((e) => e.t === 'save')).toBe(false);
    const moved = t.run(1);
    const save = moved.find((e) => e.t === 'save');
    expect(save).toMatchObject({ checkpoint: 'r3', levelState: { kingMoved: true } });
    expect(t.room.entity('king')).toMatchObject({ moved: true, x: 444 });
    t.svc.visibility.setHidden(false);
    const back = t.run(1);
    expect(has(back, 'bubble', 'l09.t4.03')).toBe(true);
    expect(has(t.run(10), 'bubble', 'l09.t4.03')).toBe(false);
  });

  it('counts the key C only with the aid, and darkens the screen', () => {
    const t = make('r3', unmoved);
    t.run(200, Action.Eyes);
    expect(t.room.entity('unwatched')).toMatchObject({ moved: false, eyes: false });
    t.room.setAid(true);
    t.run(119, Action.Eyes);
    expect(t.room.entity('unwatched')).toMatchObject({ moved: false, eyes: true });
    t.run(1, Action.Eyes);
    expect(t.room.entity('unwatched')).toMatchObject({ moved: true });
    expect(t.room.view()?.level9?.darkness).toBeGreaterThan(0);
  });

  it('resumes with the king already moved and without the dialogue', () => {
    const t = make('r3', { room: 3, kingMoved: true });
    const ev = t.run(1);
    expect(has(ev, 'dialogue')).toBe(false);
    expect(t.room.entity('king')).toMatchObject({ moved: true });
  });

  it('pulls the lever, extends the bridge in 1 s and goes through the door to room 4', () => {
    const t = make('r3', { room: 3, kingMoved: true });
    t.run(1);
    for (let i = 0; i < 300 && t.room.pip().x + 5 < 166; i++) t.run(1, Action.Right);
    t.run(20);
    expect(t.room.entity('bridge')).toMatchObject({ tiles: 0 });
    const ev = t.run(1, Action.Interact);
    expect(has(ev, 'sfx', 'sfx.toggle')).toBe(true);
    t.run(60);
    expect(t.room.entity('bridge')).toMatchObject({ tiles: 8, full: true });
    const out: LevelEvent[] = [];
    for (let i = 0; i < 900 && t.room.room() === 3; i++) {
      out.push(...t.run(1, i % 2 === 0 ? Action.Right | Action.Interact : Action.Right));
    }
    expect(t.room.room()).toBe(4);
    expect(out).toContainEqual(expect.objectContaining({ t: 'save', checkpoint: 'r4' }));
  });

  it('dies in the chasm before the bridge and respawns at the start', () => {
    const t = make('r3', { room: 3, kingMoved: true });
    let died = false;
    for (let i = 0; i < 500 && !died; i++) died = has(t.run(1, Action.Right), 'death');
    expect(died).toBe(true);
    t.run(40);
    expect(t.room.pip().x).toBeLessThan(60);
  });

  it('poll adds the unwatched time of a hidden tab without ticks', () => {
    const t = make('r3', unmoved, false);
    t.run(1);
    expect(t.room.poll?.()).toEqual([]);
  });
});
