import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import type { LevelEvent } from '../../room';
import { generateCode } from '../l03/title-scroll';
import { createLevel9, validateL9State, type Level9 } from './logic';

function make(checkpoint: string | null, levelState: unknown = { entered: true }): Level9 {
  return createLevel9({ checkpoint, levelState, rng: createRng(1).fork('l09'), bubbleTicks: () => 100 });
}
const idle = makeInput(0, 0);
function run(room: Level9, n: number): LevelEvent[] {
  const out: LevelEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...room.tick(idle));
  return out;
}
const has = (ev: LevelEvent[], t: string, key?: string): boolean =>
  ev.some((e) => e.t === t && (key === undefined || (e as { key?: string }).key === key));

describe('validateL9State', () => {
  it('falls back to the defaults field by field', () => {
    const def = { room: 1, trial2Code: '', r4armed: false, kingMoved: false };
    expect(validateL9State(null)).toEqual(def);
    expect(validateL9State({ entered: true })).toEqual(def);
    expect(validateL9State({ room: 9 })).toEqual(def);
    expect(validateL9State({ trial2Code: '1230' })).toEqual(def);
    const ok = { room: 3, trial2Code: '1234', r4armed: true, kingMoved: true };
    expect(validateL9State(ok)).toEqual(ok);
  });
});

describe('level 9 room 1', () => {
  it('saves r1 at the start and opens the intro dialogue at tick 90', () => {
    const room = make(null);
    const first = room.tick(idle);
    expect(first).toContainEqual({
      t: 'save',
      checkpoint: 'r1',
      levelState: { room: 1, trial2Code: '', r4armed: false, kingMoved: false },
    });
    const ev = run(room, 89);
    const d = ev.find((e) => e.t === 'dialogue');
    expect(d?.t === 'dialogue' ? d.keys : []).toEqual([
      'l09.intro.01',
      'l09.intro.02',
      'l09.intro.03',
      'l09.intro.04',
      'l09.intro.05',
    ]);
  });

  it('starts wave 1 after the dialogue, throws a bolt and hurts a still Pip without death', () => {
    const room = make(null);
    run(room, 90);
    const ev = room.dialogueDone();
    expect(has(ev, 'bubble', 'l09.t1.wave1')).toBe(true);
    expect(ev).toContainEqual({ t: 'hint-step', id: 'dodge' });
    const all = run(room, 60 + 72 + 5);
    expect(has(all, 'sfx', 'sfx.bolt')).toBe(true);
    expect(has(all, 'sfx', 'sfx.hurt')).toBe(true);
    expect(has(all, 'bubble', 'l09.t1.hit')).toBe(true);
    expect(has(all, 'death')).toBe(false);
    expect(room.entity('wave')).toMatchObject({ n: 1, thrown: 0 });
    expect(room.entity('bolts')?.count).toBe(0);
    const later = run(room, 200);
    expect(has(later, 'sfx', 'sfx.bolt')).toBe(true);
    expect(has(later, 'bubble', 'l09.t1.wave1')).toBe(false);
  });

  it('ignores the tube during the waves', () => {
    const room = make('r1');
    run(room, 95);
    room.tick(makeInput(Action.Jump, 0));
    expect(room.where()).toBe('canvas');
  });

  it('resumes from r1 without the intro', () => {
    const room = make('r1');
    const ev = run(room, 95);
    expect(has(ev, 'dialogue')).toBe(false);
    expect(has(ev, 'bubble', 'l09.t1.wave1')).toBe(true);
  });

  it('resumes from r1t2 with the same code and no bolts', () => {
    const code = generateCode(createRng(1).fork('l09').fork('l09.code'));
    const room = make('r1t2', { room: 1, trial2Code: '4321' });
    expect(room.phase()).toBe('trial2');
    expect(room.code()).toBe('4321');
    const ev = run(room, 600);
    expect(has(ev, 'sfx', 'sfx.bolt')).toBe(false);
    const fresh = make('r1t2', { room: 1, trial2Code: 'xx' });
    expect(fresh.code()).toBe(code);
    expect(fresh.tick(idle)).toContainEqual(expect.objectContaining({ t: 'save', checkpoint: 'r1t2' }));
  });

  it('runs the placeholder rooms 4 to 6', () => {
    for (let n = 4; n <= 6; n++) {
      const room = make(`r${String(n)}`, { room: n });
      expect(room.room()).toBe(n);
      expect(() => run(room, 120)).not.toThrow();
    }
  });

  it('is deterministic', () => {
    const a = make(null);
    const b = make(null);
    const ea = run(a, 600);
    a.dialogueDone();
    const eb = run(b, 600);
    b.dialogueDone();
    expect(ea).toEqual(eb);
    expect(run(a, 1000)).toEqual(run(b, 1000));
  });
});

describe('level 9 trial 2', () => {
  function toTrial2(): Level9 {
    const room = make('r1t2', { room: 1, trial2Code: '1234' });
    run(room, 5);
    return room;
  }
  function climb(room: Level9): void {
    const col = (): number => Math.floor((room.pip().x + 5) / 16);
    // Walk towards the tube column, then let Pip come to rest; repeat to correct the slide.
    for (let k = 0; k < 10 && col() !== 3; k++) {
      for (let i = 0; i < 200 && col() !== 3; i++) {
        room.tick(makeInput(col() > 3 ? Action.Left : Action.Right, 0));
      }
      run(room, 30);
    }
    room.tick(makeInput(Action.Interact, 0));
    run(room, 70);
  }

  it('climbs into the title, shows the keypad and the l09 scroll', () => {
    const room = toTrial2();
    climb(room);
    expect(room.where()).toBe('title');
    expect(room.titleView()).toEqual({
      scroll: true,
      keypad: true,
      code: '1234',
      scrollKey: 'titolo.l09.scroll',
      mirror: false,
      face: true,
    });
    room.setAid(true);
    expect(room.titleView()?.mirror).toBe(true);
  });

  it('rejects a wrong code and accepts the right one, opening the gate', () => {
    const room = toTrial2();
    climb(room);
    const wrong = room.keypadSubmit('0000');
    expect(wrong).toContainEqual({ t: 'keypad', result: 'wrong' });
    expect(has(wrong, 'bubble', 'l03.wrong.01')).toBe(true);
    const right = room.keypadSubmit('1234');
    expect(right).toContainEqual({ t: 'keypad', result: 'right' });
    expect(has(right, 'sfx', 'sfx.beep.ok')).toBe(true);
    expect(has(right, 'bubble', 'l09.t2.03')).toBe(true);
    run(room, 66);
    expect(room.entity('gate')?.open).toBe(true);
    run(room, 70);
    expect(room.where()).toBe('canvas');
    expect(room.phase()).toBe('exit');
  });

  it('says the keypad of the canvas is wrong during trial 2', () => {
    const room = toTrial2();
    let said = false;
    for (let i = 0; i < 400 && !said; i++) {
      const ev = room.tick(
        makeInput(Action.Right | (i % 2 ? Action.Interact : 0), i % 2 ? 0 : Action.Right | Action.Interact),
      );
      said = ev.some((e) => e.t === 'say' && e.key === 'ui.keypad.wrong');
    }
    expect(said).toBe(true);
  });
});
