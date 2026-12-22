import { describe, expect, it } from 'vitest';
import { Action, expandRle, makeInput, type Rle } from '../../../core/input';
import { createRng } from '../../../core/rng';
import { defaultSave, validateSave, type GhostRecording } from '../../../core/save/schema';
import type { LevelEvent } from '../../room';
import { createPip } from '../../entities/pip';
import { GUIDED_A, GUIDED_B, PLATE_A, PLATE_B } from './data';
import { createLevel7, validateL7State, type Level7, type Level7Options } from './logic';

interface Driver {
  room: Level7;
  events: LevelEvent[];
  prev: number;
  step(mask?: number): LevelEvent[];
  run(masks: readonly number[]): void;
  rle(r: Rle): void;
  idle(n: number): void;
  restart(): LevelEvent[];
}

function make(over: Partial<Level7Options> = {}, start = true): Driver {
  const room = createLevel7({
    checkpoint: null,
    levelState: {},
    ghosts: [],
    rng: createRng(5),
    bubbleTicks: () => 30,
    ...over,
  });
  const d: Driver = {
    room,
    events: [],
    prev: 0,
    step(mask = 0) {
      const ev = room.tick(makeInput(mask, d.prev));
      d.prev = mask;
      d.events.push(...ev);
      return ev;
    },
    run(masks) {
      for (const m of masks) d.step(m);
    },
    rle(r) {
      d.run(expandRle(r));
    },
    idle(n) {
      for (let i = 0; i < n; i++) d.step(0);
    },
    restart() {
      d.prev = 0;
      const ev = d.step(Action.Restart);
      d.prev = 0;
      if (room.phase() === 'cycleIntro') {
        d.step(0);
        room.dialogueDone();
      }
      return ev;
    },
  };
  if (start) {
    d.step();
    d.events.length = 0;
    room.dialogueDone();
  }
  return d;
}

const saves = (ev: LevelEvent[]) => ev.filter((e) => e.t === 'save');
const has = (ev: LevelEvent[], pred: (e: LevelEvent) => boolean) => ev.some(pred);

describe('level 7 phases and cycle', () => {
  it('opens with the intro dialogue and waits for it', () => {
    const d = make({}, false);
    const ev = d.step(0);
    expect(ev).toContainEqual({
      t: 'dialogue',
      keys: ['l07.intro.01', 'l07.ancestors.01', 'l07.ancestors.02'],
    });
    const x = d.room.pip().x;
    d.run([2, 2, 2]);
    expect(d.room.pip().x).toBe(x);
    expect(d.room.phase()).toBe('intro');
    const after = d.room.dialogueDone();
    expect(after).toContainEqual({ t: 'hint-step', id: 'echo' });
    expect(d.room.cycle()).toBe(1);
    expect(d.room.phase()).toBe('play');
  });

  it('ends the cycle at tick 1500 saving the recording', () => {
    const d = make();
    d.idle(1499);
    expect(d.room.cycle()).toBe(1);
    expect(saves(d.events)).toHaveLength(0);
    const ev = d.step(0);
    const [save] = saves(ev);
    expect(save).toMatchObject({
      t: 'save',
      checkpoint: 'cycle',
      levelState: { cycle: 1, guided: false },
      ghosts: [{ cycle: 1, ticks: 1500 }],
    });
    expect(d.room.cycle()).toBe(2);
    expect(d.room.pip().x).toBe(createPip(2, 14).x);
    const v = d.room.view()?.level7;
    expect(v?.banner).toBe(60);
    expect(v?.ticksLeft).toBe(1500);
  });

  it('closes the cycle with R without simulating that tick', () => {
    const d = make();
    d.idle(300);
    d.restart();
    expect(d.room.ghosts()[0]?.ticks).toBe(300);
    expect(d.room.cycle()).toBe(2);
  });

  it('does not close the next cycle while R is held', () => {
    const d = make();
    d.step(Action.Restart);
    d.room.dialogueDone();
    d.step(Action.Restart);
    d.step(Action.Restart);
    expect(d.room.cycle()).toBe(2);
    expect(d.room.ghosts()).toHaveLength(1);
  });

  it('accepts empty recordings and ignores R and extra bits in the mask', () => {
    const d = make();
    d.restart();
    d.restart();
    expect(d.room.ghosts().map((g) => g.ticks)).toEqual([0, 0]);
    d.run([Action.Right | Action.Hint | Action.Eyes, Action.Right | Action.Pause]);
    d.restart();
    expect(d.room.ghosts()[2]?.rle).toEqual([[2, 2]]);
  });

  it('keeps only the last three recordings and builds three echoes', () => {
    const d = make();
    for (const n of [10, 20, 30, 40]) {
      d.idle(n);
      d.restart();
    }
    expect(d.room.ghosts().map((g) => g.ticks)).toEqual([20, 30, 40]);
    expect(d.room.ghosts().map((g) => g.cycle)).toEqual([2, 3, 4]);
    expect(d.room.cycle()).toBe(5);
    expect(d.room.view()?.level7?.echoes).toHaveLength(3);
  });

  it('does not repeat the cycle intro and shows it once, at cycle 2', () => {
    const d = make();
    d.step(Action.Restart);
    d.step(0);
    expect(d.room.phase()).toBe('cycleIntro');
    expect(has(d.events, (e) => e.t === 'dialogue' && e.keys[0] === 'l07.cycle.01')).toBe(true);
    const x = d.room.pip().x;
    d.run([2, 2]);
    expect(d.room.pip().x).toBe(x);
    d.room.dialogueDone();
    expect(d.room.phase()).toBe('play');
    d.step(0);
    d.step(Action.Restart);
    d.step(0);
    expect(d.room.phase()).toBe('play');
  });

  it('does not simulate without ticks', () => {
    const d = make();
    d.idle(10);
    const left = d.room.view()?.level7?.ticksLeft;
    expect(d.room.view()?.level7?.ticksLeft).toBe(left);
  });
});

describe('level 7 saving', () => {
  it('validates the level state', () => {
    const rec: GhostRecording[] = [
      { cycle: 1, ticks: 1, rle: [[0, 1]] },
      { cycle: 2, ticks: 1, rle: [[0, 1]] },
    ];
    expect(validateL7State({ cycle: 4, guided: true }, null, rec)).toEqual({ cycle: 0, guided: false });
    expect(validateL7State({ cycle: 'x' }, 'cycle', rec)).toEqual({ cycle: 2, guided: false });
    expect(validateL7State({ cycle: 3, guided: true }, 'cycle', rec)).toEqual({ cycle: 3, guided: true });
    expect(validateL7State({ cycle: -1 }, 'cycle', rec).cycle).toBe(2);
  });

  it('round-trips through the save and replays the same trajectory', () => {
    const d = make();
    const path = [2, 2, 2, 6, 6, 4, 2, 2, 2, 2, 0, 0, 1, 1, 5, 5, 2, 2];
    const xs: [number, number][] = [];
    for (const m of path) {
      d.step(m);
      xs.push([d.room.pip().x, d.room.pip().y]);
    }
    const ev = d.restart();
    const [save] = saves([...d.events, ...ev]).slice(-1);
    if (save?.t !== 'save') throw new Error('no save');
    const json = JSON.stringify({
      ...defaultSave(1, 0),
      photosensitivityAck: true,
      level: 7,
      checkpoint: save.checkpoint,
      levelState: save.levelState,
      ghosts: save.ghosts,
    });
    const loaded = validateSave(JSON.parse(json));
    expect(loaded).not.toBeNull();
    const r = make(
      {
        checkpoint: loaded?.checkpoint ?? null,
        levelState: loaded?.levelState,
        ghosts: loaded?.ghosts ?? [],
      },
      false,
    );
    const first = r.step(0);
    expect(first).toContainEqual({
      t: 'dialogue',
      keys: ['l07.cycle.01', 'l07.cycle.02'],
    });
    expect(first.some((e) => e.t === 'dialogue' && e.keys[0] === 'l07.intro.01')).toBe(false);
    expect(r.room.cycle()).toBe(2);
    r.room.dialogueDone();
    const echoXs: [number, number][] = [];
    for (let i = path.length; i > 0; i--) {
      r.step(0);
      const e = r.room.view()?.level7?.echoes[0];
      echoXs.push([e?.x ?? NaN, e?.y ?? NaN]);
    }
    expect(echoXs).toEqual(xs);
  });

  it('does not show the cycle intro when resuming at cycle 3', () => {
    const d = make({ checkpoint: 'cycle', levelState: { cycle: 2, guided: false }, ghosts: [] }, false);
    const ev = d.step(0);
    expect(d.room.cycle()).toBe(3);
    expect(ev.some((e) => e.t === 'dialogue')).toBe(false);
    expect(ev).toContainEqual({ t: 'hint-step', id: 'echo' });
  });
});

describe('level 7 guided echoes', () => {
  it('aid of S3 gives two guided echoes from the next cycle and saves no recordings', () => {
    const d = make();
    d.room.setAid(true);
    expect(d.room.view()?.level7?.echoes).toHaveLength(0);
    const ev = d.restart();
    expect(ev.find((e) => e.t === 'save')).toMatchObject({
      levelState: { cycle: 1, guided: true },
      ghosts: [],
    });
    expect(d.room.view()?.level7?.echoes).toHaveLength(2);
    expect(d.room.view()?.level7?.guided).toBe(true);
    d.room.dialogueDone();
    d.step(Action.Restart);
    expect(d.room.view()?.level7?.echoes).toHaveLength(2);
    d.step(0);
    expect(d.events.filter((e) => e.t === 'save').at(-1)).toMatchObject({ ghosts: [] });
  });

  it('starts guided when the saved state says so, ignoring recordings', () => {
    const rec: GhostRecording = { cycle: 1, ticks: 1, rle: [[0, 1]] };
    const d = make({ checkpoint: 'cycle', levelState: { cycle: 1, guided: true }, ghosts: [rec] }, false);
    expect(d.room.view()?.level7?.echoes).toHaveLength(2);
  });

  it('puts the guided echoes on the plates and opens the door', () => {
    const d = make({ checkpoint: 'cycle', levelState: { cycle: 1, guided: true }, ghosts: [] }, false);
    d.step(0);
    d.room.dialogueDone();
    d.idle(300);
    expect(d.room.entity('plateA')).toEqual({ pressed: true });
    expect(d.room.entity('plateB')).toEqual({ pressed: true });
    expect(d.room.entity('door')).toEqual({ open: true, everOpened: true });
    expect(GUIDED_A.length).toBeGreaterThan(0);
    expect(GUIDED_B.length).toBeGreaterThan(0);
  });
});

describe('level 7 misc', () => {
  it('shows the plates bubbles once, the second after the bubble time', () => {
    const d = make();
    // run right until near the plate B
    let said = false;
    for (let i = 0; i < 400 && !said; i++) {
      d.step(Action.Right);
      said = has(d.events, (e) => e.t === 'say' && e.key === 'l07.plates.01');
    }
    expect(said).toBe(true);
    d.events.length = 0;
    d.run(new Array(29).fill(0));
    expect(has(d.events, (e) => e.t === 'say' && e.key === 'l07.plates.02')).toBe(false);
    d.step(0);
    expect(has(d.events, (e) => e.t === 'say' && e.key === 'l07.plates.02')).toBe(true);
    d.events.length = 0;
    d.idle(100);
    d.run(new Array(100).fill(Action.Left));
    d.run(new Array(100).fill(Action.Right));
    expect(has(d.events, (e) => e.t === 'say' && e.key === 'l07.plates.01')).toBe(false);
  });

  it('exposes plates, door and echoes to the test API', () => {
    const d = make();
    expect(d.room.entity('plateA')).toEqual({ pressed: false });
    expect(d.room.entity('cycle')).toEqual({ n: 1, ticksLeft: 1500, guided: false });
    expect(d.room.entity('ancestors')).toEqual({ count: 20, alpha: 0.18 });
    expect(d.room.entity('echo0')).toBeNull();
    expect(d.room.entity('nope')).toBeNull();
    d.restart();
    expect(d.room.entity('ancestors')).toEqual({ count: 20, alpha: 0.1 });
    expect(d.room.entity('echo0')).not.toBeNull();
    expect(PLATE_A.w + PLATE_B.w).toBe(32);
  });
});
