import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import type { LevelEvent } from '../../room';
import { createLevel9, type Level9 } from './logic';

interface Rig {
  room: Level9;
  run(n: number, mask?: number): LevelEvent[];
}

function make(
  checkpoint: string,
  levelState: unknown,
  extra: { echoes?: number; simulated?: boolean } = {},
): Rig {
  const room = createLevel9({
    checkpoint,
    levelState,
    rng: createRng(1).fork('l09'),
    bubbleTicks: () => 100,
    manual: true,
    ...extra,
  });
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

describe('level 9 room 4 (the reset)', () => {
  it('opens with the dialogue, then counts from 10 to 1 and freezes, saving r4armed after the dialogue', () => {
    const t = make('r4', { room: 4 });
    const ev = t.run(1);
    expect(keysOf(ev)).toEqual(['l09.t5.01']);
    expect(ev).toContainEqual({ t: 'hint-step', id: 'reset' });
    expect(t.room.view()?.level9?.countdown).toBeNull();
    t.room.dialogueDone();
    t.run(1);
    expect(t.room.view()?.level9?.countdown).toEqual({ n: 10, button: false });
    t.run(60 * 4);
    expect(t.room.entity('countdown')).toMatchObject({ n: 6 });
    const end = t.run(60 * 6);
    expect(end).toContainEqual({ t: 'sfx', key: 'sfx.reset_fail' });
    expect(keysOf(end)).toEqual(['l09.t5.02', 'l09.t5.03', 'l09.t5.04']);
    t.run(300);
    expect(t.room.entity('countdown')).toMatchObject({ n: 1 });
    const done = t.room.dialogueDone();
    const save = done.find((e) => e.t === 'save');
    expect(save).toMatchObject({ checkpoint: 'r4', levelState: { room: 4, r4armed: true } });
    expect(t.room.entity('door')).toMatchObject({ open: false });
  });

  it('reloaded with r4armed: no countdown, the three lines, then the door opens', () => {
    const t = make('r4', { room: 4, r4armed: true });
    const ev = t.run(1);
    expect(keysOf(ev)).toEqual(['l09.t5.05', 'l09.t5.06', 'l09.t5.07']);
    expect(t.room.view()?.level9?.countdown).toBeNull();
    expect(t.room.entity('door')).toMatchObject({ open: false });
    expect(t.room.dialogueDone()).toContainEqual({ t: 'sfx', key: 'sfx.door' });
    expect(t.room.entity('door')).toMatchObject({ open: true });
  });

  it('the aid shows the reload button once armed: real or simulated reload', () => {
    for (const simulated of [false, true]) {
      const t = make('r4', { room: 4 }, { simulated });
      t.run(1);
      t.room.dialogueDone();
      t.run(60 * 10);
      t.room.dialogueDone();
      t.room.setAid(true);
      expect(t.room.view()?.level9?.countdown).toEqual({ n: 1, button: true });
      expect(t.room.alertButton('reload')).toEqual([{ t: 'reload', mode: simulated ? 'simulated' : 'real' }]);
    }
  });

  it('without the aid the button does nothing', () => {
    const t = make('r4', { room: 4 });
    t.run(1);
    t.room.dialogueDone();
    t.run(60 * 10);
    t.room.dialogueDone();
    expect(t.room.alertButton('reload')).toEqual([]);
  });

  it('the solved door leads to room 5', () => {
    const t = make('r4', { room: 4, r4armed: true });
    t.run(1);
    t.room.dialogueDone();
    // Walk to the door (column 29) and press E.
    for (let i = 0; i < 600 && Math.floor((t.room.pip().x + 5) / 16) < 29; i++) t.run(1, Action.Right);
    const ev = t.run(2, Action.Interact);
    expect(ev).toContainEqual({
      t: 'save',
      checkpoint: 'r5',
      levelState: { room: 5, trial2Code: '', r4armed: false, kingMoved: false },
    });
    expect(t.room.room()).toBe(5);
  });
});

describe('level 9 room 5 (the echoes)', () => {
  it('stands 1 s on the base: seven ghosts arrive one every 0.3 s, the first ones are echoes', () => {
    const t = make('r5', { room: 5 }, { echoes: 2 });
    const ev = t.run(1);
    expect(keysOf(ev)).toEqual(['l09.t6.01', 'l09.t6.02']);
    expect(ev).toContainEqual({ t: 'hint-step', id: 'echo' });
    t.room.dialogueDone();
    // Walk to the base (column 8).
    for (let i = 0; i < 300 && Math.floor((t.room.pip().x + 5) / 16) < 8; i++) t.run(1, Action.Right);
    t.run(30);
    expect(t.room.entity('ghosts')).toMatchObject({ count: 0 });
    const ev1 = t.run(60);
    expect((t.room.entity('ghosts') as { count: number }).count).toBeGreaterThanOrEqual(1);
    const ev2 = [...ev1, ...t.run(18 * 8)];
    expect(ev2.filter((e) => e.t === 'sfx' && e.key === 'sfx.ghost')).toHaveLength(7);
    expect(keysOf(ev2)).toEqual(['l09.t6.03', 'l09.t6.04']);
    const list = (t.room.entity('ghosts') as { list: { col: number; row: number; echo: boolean }[] }).list;
    expect(list.map((g) => [g.col, g.row])).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => [9 + 2 * i, 14 - i]));
    expect(list.map((g) => g.echo)).toEqual([true, true, false, false, false, false, false]);
    const rects = t.room.world.oneWays({ x: 0, y: 0, w: 512, h: 288 });
    expect(rects).toHaveLength(7);
  });

  it('without echoes all seven are ancestors, drawn with alpha 0.45', () => {
    const t = make('r5', { room: 5 }, { echoes: 0 });
    t.run(1);
    for (let i = 0; i < 300 && Math.floor((t.room.pip().x + 5) / 16) < 8; i++) t.run(1, Action.Right);
    t.run(1, Action.Interact);
    t.run(18 * 8);
    const v = t.room.view()?.level9;
    expect(v?.ghosts?.every((g) => !g.echo)).toBe(true);
    expect(v?.ghosts).toHaveLength(7);
    expect(v?.ancestorAlpha).toBe(0.45);
  });
});

describe('level 9 edge cases (rooms 4 and 5)', () => {
  it('room 4: the barred door does nothing before the room is solved', () => {
    const t = make('r4', { room: 4 });
    t.run(1);
    t.room.dialogueDone();
    for (let i = 0; i < 600 && Math.floor((t.room.pip().x + 5) / 16) < 29; i++) t.run(1, Action.Right);
    const ev = t.run(3, Action.Interact);
    expect(ev.some((e) => e.t === 'save')).toBe(false);
    expect(t.room.room()).toBe(4);
  });

  it('room 5: leaving the base before 1 s resets the timer and starts nothing', () => {
    const t = make('r5', { room: 5 }, { echoes: 1 });
    t.run(1);
    t.room.dialogueDone();
    for (let i = 0; i < 300 && Math.floor((t.room.pip().x + 5) / 16) < 8; i++) t.run(1, Action.Right);
    t.run(40);
    t.run(40, Action.Right);
    t.run(40);
    expect(t.room.entity('ghosts')).toMatchObject({ count: 0, started: false });
  });

  it('room 5: pressing E away from the base does not start the ghosts', () => {
    const t = make('r5', { room: 5 });
    t.run(1);
    t.room.dialogueDone();
    t.run(2, Action.Interact);
    t.run(30);
    expect(t.room.entity('ghosts')).toMatchObject({ count: 0, started: false });
  });

  it('room 5: at most three saved echoes are used, the rest are ancestors', () => {
    const t = make('r5', { room: 5 }, { echoes: 5 });
    t.run(1);
    for (let i = 0; i < 300 && Math.floor((t.room.pip().x + 5) / 16) < 8; i++) t.run(1, Action.Right);
    t.run(1, Action.Interact);
    t.run(18 * 8);
    const list = (t.room.entity('ghosts') as { list: { echo: boolean }[] }).list;
    expect(list.map((g) => g.echo)).toEqual([true, true, true, false, false, false, false]);
  });
});
