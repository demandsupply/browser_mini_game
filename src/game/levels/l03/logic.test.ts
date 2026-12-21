import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import { createPip } from '../../entities/pip';
import type { LevelEvent } from '../../room';
import {
  createLevel3,
  inNook,
  isSeen,
  lightDir,
  lightX,
  onTube,
  validateL3State,
  type Level3,
} from './logic';

const BT = 100;

function make(
  checkpoint: string | null = null,
  levelState: unknown = { entered: true },
  seed = 1,
): { room: Level3; tick(mask?: number): LevelEvent[]; run(n: number, mask?: number): LevelEvent[] } {
  const room = createLevel3({
    checkpoint,
    levelState,
    rng: createRng(seed).fork('l03'),
    bubbleTicks: () => BT,
  });
  let prev = 0;
  const tick = (mask = 0): LevelEvent[] => {
    const out = room.tick(makeInput(mask, prev));
    prev = mask;
    return out;
  };
  return {
    room,
    tick,
    run(n, mask = 0) {
      const all: LevelEvent[] = [];
      for (let i = 0; i < n; i++) all.push(...tick(mask));
      return all;
    },
  };
}

const keys = (events: LevelEvent[], t: string): string[] =>
  events.flatMap((e) =>
    e.t === t ? [String('key' in e ? e.key : 'result' in e ? e.result : 'id' in e ? e.id : '')] : [],
  );

/** Plays the intro up to the start of the sneak phase. */
function toSneak(h: ReturnType<typeof make>): void {
  h.run(90 + 2 * BT + 5);
  expect(h.room.phase()).toBe('king');
  h.room.dialogueDone();
  h.run(60);
  expect(h.room.phase()).toBe('sneak');
}

describe('light and nooks', () => {
  it('moves as the GDD says', () => {
    expect(lightX(0)).toBeCloseTo(232, 9);
    expect(lightX(1.5)).toBeCloseTo(392, 9);
    expect(lightX(3)).toBeCloseTo(232, 9);
    expect(lightX(4.5)).toBeCloseTo(72, 9);
    expect(lightDir(1)).toBe(1);
    expect(lightDir(4)).toBe(-1);
  });

  it('runs 90 ticks to the right edge, and the aid halves the speed and the cone', () => {
    const h = make();
    toSneak(h);
    h.run(90);
    expect((h.room.entity('light') as unknown as { x: number }).x).toBeCloseTo(392, 6);
    const g = make();
    g.room.setAid(true);
    toSneak(g);
    g.run(180);
    expect(g.room.entity('light')).toMatchObject({ halfWidth: 14 });
    expect((g.room.entity('light') as { x: number }).x).toBeCloseTo(392, 6);
  });

  it('sees Pip depending on the distance and the nook', () => {
    const inside = { ...createPip(8, 14), x: 8 * 16 + 3 };
    const outside = { ...createPip(8, 11), x: 8 * 16 + 3 };
    expect(inNook(inside)).toBe(true);
    expect(isSeen(inside, 136, 25)).toBe(false);
    expect(isSeen(outside, 136, 25)).toBe(true);
    const p = createPip(2, 14);
    const cx = p.x + 5;
    expect(isSeen(p, cx + 24, 25)).toBe(true);
    expect(isSeen(p, cx + 25, 25)).toBe(false);
    expect(isSeen(p, cx + 19, 19)).toBe(false);
    expect(isSeen(p, cx + 18, 19)).toBe(true);
    expect(onTube(createPip(14, 14))).toBe(true);
    expect(onTube(createPip(13, 14))).toBe(false);
  });
});

describe('level 3 flow', () => {
  it('saves a code at the start and shows the intro', () => {
    const h = make();
    const first = h.tick();
    const save = first.find((e) => e.t === 'save');
    expect(save).toMatchObject({ t: 'save', checkpoint: null });
    const state = (save as unknown as { levelState: { code: string; gateOpen: boolean } }).levelState;
    expect(state.code).toMatch(/^[1-9]{4}$/);
    expect(state.gateOpen).toBe(false);
    const ev = h.run(89);
    expect(ev.find((e) => e.t === 'bubble')).toMatchObject({ key: 'l03.intro.01', at: 'pip' });
    expect(h.room.view()?.hudVisible).toBe(true);
    const ev2 = h.run(BT);
    expect(ev2.find((e) => e.t === 'bubble')).toMatchObject({ key: 'l03.coins.01', at: 'pip' });
    expect(h.room.view()?.hudVisible).toBe(false);
    const ev3 = h.run(BT + 1);
    expect(ev3.find((e) => e.t === 'dialogue')).toMatchObject({
      keys: ['l03.king.01', 'l03.king.02', 'l03.king.03', 'l03.king.04', 'l03.king.05', 'l03.king.06'],
    });
    expect(h.room.entity('king')).toMatchObject({ visible: true, x: 396 });
    h.room.dialogueLine('l03.king.01');
    expect(h.room.view()?.level3?.king?.talking).toBe(true);
    h.room.dialogueLine('l03.king.02');
    expect(h.room.view()?.level3?.king?.talking).toBe(false);
  });

  it('keeps a saved code', () => {
    const h = make(null, { code: '1234', gateOpen: false });
    expect(h.tick().some((e) => e.t === 'save')).toBe(false);
    expect(h.room.code()).toBe('1234');
  });

  it('sends the king away and lights the searchlight', () => {
    const h = make();
    h.run(90 + 2 * BT + 5);
    h.room.dialogueDone();
    const half = h.run(30);
    expect(half).toEqual([]);
    expect(h.room.view()?.level3?.king?.alpha).toBeCloseTo(0.5, 6);
    const end = h.run(30);
    expect(end.find((e) => e.t === 'say')).toMatchObject({ key: 'l03.light.01' });
    expect(end.find((e) => e.t === 'hint-step')).toMatchObject({ id: 'sneak' });
    expect(h.room.entity('light')).toMatchObject({ on: true });
    expect(h.room.entity('king')).toMatchObject({ visible: false });
  });

  it('the tube is inert in the intro', () => {
    const h = make();
    Object.assign(h.room.pip(), createPip(14, 14));
    h.tick();
    h.tick(Action.Jump);
    h.tick(Action.Jump);
    expect(h.room.pip().vy).toBeLessThan(0);
    expect(h.room.phase()).toBe('intro');
  });

  it('is spotted: hurt, death, bubble, and back to P after 30 ticks', () => {
    const h = make();
    toSneak(h);
    // Light at x 232 at t = 0; put Pip right under it.
    Object.assign(h.room.pip(), createPip(14, 14), { x: 227 });
    const ev = h.run(1);
    expect(ev.map((e) => e.t)).toEqual(expect.arrayContaining(['sfx', 'death', 'bubble']));
    expect(keys(ev, 'sfx')).toContain('sfx.hurt');
    const spot = keys(ev, 'bubble')[0] ?? '';
    expect(['l03.spot.1', 'l03.spot.2', 'l03.spot.3']).toContain(spot);
    expect(h.room.view()?.dead).toBe(true);
    h.run(29);
    expect(h.room.view()?.dead).toBe(true);
    h.run(1);
    expect(h.room.view()?.dead).toBe(false);
    expect(h.room.pip().x).toBeCloseTo(createPip(2, 14).x, 6);
    const again = make();
    toSneak(again);
    Object.assign(again.room.pip(), createPip(14, 14), { x: 227 });
    expect(keys(again.run(1), 'bubble')[0]).toBe(spot);
  });

  it('K before the tube makes a wrong beep', () => {
    const h = make();
    toSneak(h);
    Object.assign(h.room.pip(), createPip(25, 14));
    h.tick();
    const ev = h.tick(Action.Interact);
    expect(keys(ev, 'sfx')).toContain('sfx.beep.bad');
    expect(keys(ev, 'say')).toContain('ui.keypad.wrong');
    expect(h.room.entity('keypad')).toMatchObject({ open: false });
  });

  it('keeps the gate closed until the code is right', () => {
    const h = make('title', { code: '4719', gateOpen: false });
    expect(h.room.entity('gate')).toMatchObject({ open: false, solid: true });
  });

  it('shows the note once, and again with E', () => {
    const h = make();
    Object.assign(h.room.pip(), createPip(5, 14));
    const first = h.run(1);
    expect(first.filter((e) => e.t === 'note')).toHaveLength(1);
    expect(h.run(5).filter((e) => e.t === 'note')).toHaveLength(0);
    expect(h.tick(Action.Interact).filter((e) => e.t === 'note')).toHaveLength(1);
  });
});

describe('from the tube to the exit', () => {
  /** Puts Pip in the tube column while the light is far (t = 4.5 s: x = 72) and presses up. */
  function climb(): ReturnType<typeof make> {
    const h = make();
    toSneak(h);
    for (let i = 0; i < 270; i++) h.tick();
    // The light is now at t = 4.5: far on the left.
    Object.assign(h.room.pip(), createPip(14, 14));
    h.tick();
    return h;
  }

  it('climbs, opens the keypad and sequences the title bubbles', () => {
    const h = climb();
    expect(h.room.phase()).toBe('sneak');
    expect(h.room.view()?.level3?.tubePrompt).toBe(true);
    const ev = h.tick(Action.Jump);
    expect(keys(ev, 'sfx')).toContain('sfx.whoosh');
    expect(ev.find((e) => e.t === 'save')).toMatchObject({ checkpoint: 'title' });
    expect(h.room.phase()).toBe('climb');
    expect(h.room.where()).toBe('canvas');
    const after = h.run(60);
    expect(h.room.where()).toBe('title');
    expect(h.room.titleView()).toMatchObject({ keypad: true, scroll: true, face: true });
    const bubbles = keys(after, 'bubble');
    expect(bubbles).toEqual(['l03.title.01']);
    expect(keys(h.run(BT), 'bubble')).toEqual(['l03.title.02']);
    expect(keys(h.run(BT), 'bubble')).toEqual(['l03.title.03']);
    expect(keys(h.run(BT), 'bubble')).toEqual(['l03.title.04']);
  });

  it('says the tube line only once', () => {
    const h = make();
    toSneak(h);
    for (let i = 0; i < 270; i++) h.tick();
    Object.assign(h.room.pip(), createPip(14, 14));
    const first = keys(h.run(1), 'say');
    expect(first).toEqual(['l03.tube.01']);
    expect(keys(h.run(5), 'say')).toEqual([]);
  });

  it('rejects wrong codes and ignores submissions outside the title', () => {
    const h = make();
    expect(h.room.keypadSubmit('1234')).toEqual([]);
    const t = make('title', { code: '4719', gateOpen: false });
    for (const d of ['0000', '12']) {
      const ev = t.room.keypadSubmit(d);
      expect(keys(ev, 'keypad')).toEqual(['wrong']);
      expect(keys(ev, 'bubble')).toEqual(['l03.wrong.01']);
      expect(keys(ev, 'sfx')).toEqual(['sfx.beep.bad']);
    }
    expect(t.room.phase()).toBe('title');
  });

  it('opens the gate with the right code and goes to the door', () => {
    const h = make('title', { code: '4719', gateOpen: false });
    h.tick();
    const ev = h.room.keypadSubmit('4719');
    expect(keys(ev, 'sfx')).toEqual(['sfx.beep.ok']);
    expect(keys(ev, 'keypad')).toEqual(['right']);
    expect(keys(ev, 'bubble')).toEqual(['l03.right.01']);
    expect(ev.find((e) => e.t === 'save')).toMatchObject({
      checkpoint: 'gate',
      levelState: { code: '4719', gateOpen: true },
    });
    const all: LevelEvent[] = [];
    for (let i = 0; i < 29; i++) all.push(...h.tick());
    expect(h.room.titleView()?.keypad).toBe(true);
    all.push(...h.tick());
    expect(h.room.titleView()?.keypad).toBe(false);
    for (let i = 0; i < 36; i++) all.push(...h.tick());
    expect(keys(all, 'sfx')).toEqual(['sfx.door']);
    expect(h.room.view()?.level3?.gateLift).toBe(1);
    expect(h.room.phase()).toBe('descend');
    expect(h.room.titleView()?.scroll).toBe(false);
    const end = h.run(60);
    expect(keys(end, 'say')).toEqual(['l03.right.02']);
    expect(end.find((e) => e.t === 'hint-step')).toMatchObject({ id: 'exit' });
    expect(h.room.phase()).toBe('exit');
    expect(h.room.entity('light')).toMatchObject({ on: false });
    // Walks through the open gate.
    Object.assign(h.room.pip(), createPip(26, 14));
    h.run(100, Action.Right);
    expect(h.room.pip().x).toBeGreaterThan(28 * 16 + 16);
    expect(h.room.pip().y).toBeCloseTo(createPip(14, 14).y, 6);
  });

  it('completes once on the door with E or down', () => {
    const h = make('gate', { code: '4719', gateOpen: true });
    h.tick();
    Object.assign(h.room.pip(), createPip(30, 14));
    h.tick(Action.Interact);
    const ev = h.tick(0);
    expect(ev.filter((e) => e.t === 'complete')).toHaveLength(0);
    expect(h.room.phase()).toBe('done');
    const g = make('gate', { code: '4719', gateOpen: true });
    g.tick();
    g.tick(Action.Interact);
    expect(g.room.phase()).toBe('exit');
    Object.assign(g.room.pip(), createPip(30, 14));
    g.tick(0);
    const first = g.tick(Action.Interact);
    expect(first.filter((e) => e.t === 'complete')).toHaveLength(1);
    expect(g.run(100, Action.Interact).filter((e) => e.t === 'complete')).toHaveLength(0);
  });

  it('resumes from the checkpoints', () => {
    const t = make('title', { code: '4719', gateOpen: false });
    const ev = t.tick();
    expect(t.room.where()).toBe('title');
    expect(t.room.titleView()?.keypad).toBe(true);
    expect(t.room.code()).toBe('4719');
    expect(keys(ev, 'sfx')).not.toContain('sfx.whoosh');
    const g = make('gate', { code: '4719', gateOpen: true });
    g.tick();
    expect(g.room.phase()).toBe('exit');
    expect(g.room.entity('gate')).toMatchObject({ open: true });
    expect(g.room.entity('light')).toMatchObject({ on: false });
    expect(g.room.view()?.hudVisible).toBe(false);
  });

  it('shows the mirror only in the title with the aid', () => {
    const t = make('title', { code: '4719', gateOpen: false });
    t.tick();
    expect(t.room.titleView()?.mirror).toBe(false);
    t.room.setAid(true);
    expect(t.room.titleView()?.mirror).toBe(true);
    const s = make();
    toSneak(s);
    s.room.setAid(true);
    expect(s.room.titleView()?.mirror).toBe(false);
  });
});

describe('validateL3State', () => {
  it('regenerates invalid codes', () => {
    for (const raw of [null, { code: '0123' }, { code: '12345' }, { code: 4719 }, { entered: true }]) {
      expect(validateL3State(raw).code).toBeNull();
    }
    expect(validateL3State({ code: '4719', gateOpen: 'x' })).toEqual({ code: '4719', gateOpen: false });
    const h = make(null, { code: 4719 });
    const ev = h.tick();
    expect(ev.find((e) => e.t === 'save')).toMatchObject({ t: 'save' });
    expect(h.room.code()).toMatch(/^[1-9]{4}$/);
  });
});
