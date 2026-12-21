import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import type { LevelEvent } from '../../room';
import { createLevel5, validateL5State, type Level5Options } from './logic';

function setup(over: Partial<Level5Options> = {}) {
  const level = createLevel5({
    checkpoint: null,
    levelState: { entered: true },
    start: { loaded: false, flicker: false },
    simulated: false,
    ...over,
  });
  let prev = 0;
  const run = (n: number, mask = 0): LevelEvent[] => {
    const out: LevelEvent[] = [];
    for (let i = 0; i < n; i++) {
      out.push(...level.tick(makeInput(mask, prev)));
      prev = mask;
    }
    return out;
  };
  const v = () => level.view()?.level5;
  const skipIntro = (): LevelEvent[] => run(90);
  /** Walks right until the key is taken; returns the events of the whole walk. */
  const takeKey = (): LevelEvent[] => {
    const out: LevelEvent[] = [];
    for (let i = 0; i < 600 && level.phase() !== 'collapse'; i++) out.push(...run(1, Action.Right));
    return out;
  };
  return { level, run, v, skipIntro, takeKey };
}

const has = (e: readonly LevelEvent[], pred: (x: LevelEvent) => boolean): number => e.filter(pred).length;
const says = (e: readonly LevelEvent[], key: string): number => has(e, (x) => x.t === 'say' && x.key === key);
const sfx = (e: readonly LevelEvent[], key: string): number => has(e, (x) => x.t === 'sfx' && x.key === key);

/** Takes the key and lets the bridge fall; returns the level standing in `alert` after `stuck.01`. */
function getStuck() {
  const t = setup();
  t.skipIntro();
  t.takeKey();
  t.run(310);
  t.level.dialogueDone();
  return t;
}

describe('saved state', () => {
  it('validates the level state', () => {
    expect(validateL5State(null, null)).toEqual({ hasKey: false, backShown: false });
    expect(validateL5State({ entered: true }, null)).toEqual({ hasKey: false, backShown: false });
    expect(validateL5State({ hasKey: 'yes' }, null)).toEqual({ hasKey: false, backShown: false });
    expect(validateL5State({ hasKey: true }, null)).toEqual({ hasKey: true, backShown: false });
    expect(validateL5State({ backShown: true }, null)).toEqual({ hasKey: false, backShown: false });
    expect(validateL5State({ entered: true }, 'key')).toEqual({ hasKey: true, backShown: false });
  });
});

describe('start', () => {
  it('fresh: Pip waits 90 ticks, then says the intro and plays', () => {
    const t = setup();
    const x0 = t.level.pip().x;
    expect(t.run(89, Action.Right)).toEqual([]);
    expect(t.level.pip().x).toBe(x0);
    expect(says(t.run(1, Action.Right), 'l05.intro.01')).toBe(1);
    t.run(20, Action.Right);
    expect(t.level.pip().x).toBeGreaterThan(x0);
    expect(t.level.mode()).toBe('fresh');
  });

  it('early reload: only l05.early.01', () => {
    const t = setup({ start: { loaded: true, flicker: false } });
    const out = t.run(90);
    expect(says(out, 'l05.early.01')).toBe(1);
    expect(says(out, 'l05.intro.01')).toBe(0);
    expect(out.some((e) => e.t === 'dialogue')).toBe(false);
    expect(t.level.mode()).toBe('early');
  });

  it.each([true, false])('return scene with the key (loaded %s)', (loaded) => {
    const t = setup({ levelState: { hasKey: true }, checkpoint: 'key', start: { loaded, flicker: false } });
    expect(t.v()?.bricks).toHaveLength(14);
    expect(t.v()?.bricks.every((b) => b === null)).toBe(true);
    expect(t.v()?.key.state).toBe('carried');
    const out = t.run(90);
    expect(out).toContainEqual({
      t: 'save',
      checkpoint: 'key',
      levelState: { hasKey: true, backShown: true },
    });
    expect(out).toContainEqual({
      t: 'dialogue',
      keys: ['l05.back.01', 'l05.back.02', 'l05.back.03', 'l05.back.04'],
    });
    expect(t.level.dialogueDone()).toEqual([{ t: 'hint-step', id: 'door' }]);
    expect(t.level.phase()).toBe('play');
  });

  it('backShown prevents the repetition', () => {
    const t = setup({ levelState: { hasKey: true, backShown: true }, checkpoint: 'key' });
    const out = t.run(300);
    expect(out.some((e) => e.t === 'dialogue' || e.t === 'save')).toBe(false);
    expect(t.level.mode()).toBe('quiet');
  });

  it('flicker: 30 black ticks, then the intro and the dialogue', () => {
    const t = setup({
      levelState: { hasKey: true },
      checkpoint: 'key',
      start: { loaded: true, flicker: true },
    });
    const x0 = t.level.pip().x;
    for (let i = 0; i < 30; i++) {
      t.run(1, Action.Right);
      expect(t.v()?.blackout).toBe(true);
    }
    expect(t.level.pip().x).toBe(x0);
    expect(t.run(89).some((e) => e.t === 'dialogue')).toBe(false);
    expect(t.v()?.blackout).toBe(false);
    expect(t.run(1).some((e) => e.t === 'dialogue')).toBe(true);
  });
});

describe('play', () => {
  it('sign: once, and again after moving away', () => {
    const t = setup();
    t.skipIntro();
    let n = 0;
    for (let i = 0; i < 60; i++) n += says(t.run(1, Action.Right), 'l05.sign');
    expect(n).toBe(1);
    for (let i = 0; i < 80; i++) t.run(1, Action.Left);
    for (let i = 0; i < 80; i++) n += says(t.run(1, Action.Right), 'l05.sign');
    expect(n).toBe(2);
  });

  it('locked door: Pip stops at x 64, one bubble and sfx.locked', () => {
    const t = setup();
    t.skipIntro();
    const out = t.run(120, Action.Left);
    expect(t.level.pip().x).toBe(64);
    expect(says(out, 'l05.door.01')).toBe(1);
    expect(sfx(out, 'sfx.locked')).toBe(1);
  });

  it('checkpoint: active without save or checkpoint events', () => {
    const t = setup();
    t.skipIntro();
    const out: LevelEvent[] = [];
    for (let i = 0; i < 400 && !t.v()?.cp.active; i++) out.push(...t.run(1, Action.Right));
    expect(t.v()?.cp.active).toBe(true);
    expect(out.some((e) => e.t === 'save' || e.t === 'checkpoint')).toBe(false);
  });

  it('key: save, sfx, bubble and hint step in the same tick', () => {
    const t = setup();
    t.skipIntro();
    let out: LevelEvent[] = [];
    for (let i = 0; i < 600 && t.level.phase() === 'play'; i++) out = t.run(1, Action.Right);
    expect(out).toContainEqual({
      t: 'save',
      checkpoint: 'key',
      levelState: { hasKey: true, backShown: false },
    });
    expect(sfx(out, 'sfx.key')).toBe(1);
    expect(says(out, 'l05.key.01')).toBe(1);
    expect(out).toContainEqual({ t: 'hint-step', id: 'stuck' });
    expect(t.level.phase()).toBe('collapse');
    expect(t.v()?.key.state).toBe('carried');
  });

  it('N3 is reached by jumping from the bridge, never by walking', () => {
    const t = setup();
    t.skipIntro();
    // Walk to the bridge below the platform (column 17).
    while (t.level.pip().x + 5 < 17 * 16 + 8) t.run(1, Action.Right);
    t.run(40);
    expect(t.run(10).some((e) => e.t === 'note')).toBe(false);
    const out: LevelEvent[] = [];
    for (let i = 0; i < 60; i++) out.push(...t.run(1, Action.Jump));
    expect(out.filter((e) => e.t === 'note')).toEqual([{ t: 'note', id: 'n3' }]);
  });
});

describe('collapse', () => {
  it('drops a brick every 5 ticks from column 25 to column 12', () => {
    const t = setup();
    t.skipIntro();
    t.takeKey();
    const fallen = (): number => t.v()?.bricks.filter((b) => b !== null).length ?? 0;
    let total = 0;
    for (let k = 1; k <= 14; k++) {
      total += sfx(t.run(5), 'sfx.collapse');
      expect(fallen()).toBe(k);
      expect(t.v()?.bricks[14 - k]).toBe(0);
    }
    expect(total).toBe(14);
    expect(t.level.world.solids({ x: 12 * 16, y: 15 * 16, w: 14 * 16, h: 16 })).toEqual([]);
    expect(t.run(100).filter((e) => e.t === 'sfx' && e.key === 'sfx.collapse')).toEqual([]);
  });

  it('a brick that has fallen is not solid; the ones in place are', () => {
    const t = setup();
    t.skipIntro();
    t.takeKey();
    t.run(65);
    expect(t.level.world.solids({ x: 12 * 16, y: 15 * 16, w: 16, h: 16 })).toHaveLength(1);
    expect(t.level.world.solids({ x: 13 * 16, y: 15 * 16, w: 16, h: 16 })).toEqual([]);
  });

  it('going back onto the bridge ends in a fall to C', () => {
    const t = setup();
    t.skipIntro();
    t.takeKey();
    const out: LevelEvent[] = [];
    let minX = Infinity;
    for (let i = 0; i < 200 && !out.some((e) => e.t === 'death'); i++) {
      out.push(...t.run(1, Action.Left));
      if (t.level.pip().grounded) minX = Math.min(minX, t.level.pip().x);
    }
    expect(minX).toBeGreaterThanOrEqual(12 * 16);
    expect(out.some((e) => e.t === 'death')).toBe(true);
    t.run(30);
    expect(Math.floor((t.level.pip().x + 5) / 16)).toBe(27);
  });

  it('bubbles and dialogue at their moments, once each', () => {
    const t = setup();
    t.skipIntro();
    t.takeKey();
    const out: LevelEvent[] = [];
    for (let i = 1; i <= 320; i++) {
      const e = t.run(1);
      out.push(...e);
      if (i === 30) expect(says(e, 'l05.collapse.01')).toBe(1);
      if (i === 150) expect(says(e, 'l05.collapse.02')).toBe(1);
      if (i === 310) expect(e).toContainEqual({ t: 'dialogue', keys: ['l05.stuck.01'] });
    }
    expect(says(out, 'l05.collapse.01')).toBe(1);
    expect(has(out, (e) => e.t === 'dialogue')).toBe(1);
  });

  it('death in the void: hurt, 30 dead ticks, back on C', () => {
    const t = setup();
    t.skipIntro();
    t.takeKey();
    t.run(80);
    t.run(5, Action.Left);
    let out: LevelEvent[] = [];
    for (let i = 0; i < 200 && !out.some((e) => e.t === 'death'); i++) out = t.run(1, Action.Left);
    expect(sfx(out, 'sfx.hurt')).toBe(1);
    expect(t.v()).toBeDefined();
    for (let i = 0; i < 29; i++) {
      t.run(1);
      expect(t.level.view()?.dead).toBe(true);
    }
    t.run(1);
    expect(t.level.view()?.dead).toBe(false);
    expect(Math.floor((t.level.pip().x + 5) / 16)).toBe(27);
  });
});

describe('alert and reload', () => {
  it('opens after stuck.01; OK closes it and plays stuck.02-04 once', () => {
    const t = getStuck();
    expect(t.v()?.alert).toEqual({ reload: false });
    const x = t.level.pip().x;
    t.run(10, Action.Right);
    expect(t.level.pip().x).toBe(x);
    expect(t.level.alertButton('ok')).toEqual([
      { t: 'dialogue', keys: ['l05.stuck.02', 'l05.stuck.03', 'l05.stuck.04'] },
    ]);
    expect(t.v()?.alert).toBeNull();
    expect(t.level.phase()).toBe('stuck');
    // The S3 aid reopens the window with the Reload button, once, without the dialogue.
    t.level.setAid(true);
    t.run(1);
    expect(t.v()?.alert).toEqual({ reload: true });
    expect(t.level.alertButton('ok')).toEqual([]);
    t.run(5);
    expect(t.v()?.alert).toBeNull();
  });

  it('aid: the Reload button asks for a real reload; without the button it does nothing', () => {
    const t = getStuck();
    expect(t.level.alertButton('reload')).toEqual([]);
    t.level.alertButton('ok');
    t.level.setAid(true);
    t.run(1);
    expect(t.level.alertButton('reload')).toEqual([{ t: 'reload', mode: 'real' }]);
  });

  it('fallback: Reload is there from the start and the reload is simulated', () => {
    const t = setup({ simulated: true });
    t.skipIntro();
    t.takeKey();
    t.run(310);
    t.level.dialogueDone();
    expect(t.v()?.alert).toEqual({ reload: true });
    expect(t.level.alertButton('reload')).toEqual([{ t: 'reload', mode: 'simulated' }]);
  });

  it('reloading during the collapse gives the return scene with the bridge whole', () => {
    const t = setup();
    t.skipIntro();
    const out = t.takeKey();
    t.run(20);
    const saved = out.find((e) => e.t === 'save');
    expect(saved?.t).toBe('save');
    if (saved?.t !== 'save') return;
    const again = setup({
      checkpoint: saved.checkpoint,
      levelState: saved.levelState,
      start: { loaded: true, flicker: false },
    });
    expect(again.level.mode()).toBe('back');
    expect(again.v()?.bricks.every((b) => b === null)).toBe(true);
    expect(again.level.pip().x).toBeLessThan(10 * 16);
  });
});

describe('end', () => {
  it('with the key, E at the door opens it, then completes once', () => {
    const t = setup({ levelState: { hasKey: true, backShown: true }, checkpoint: 'key' });
    t.run(90);
    t.run(300, Action.Left);
    expect(t.level.pip().x).toBe(64);
    const out = t.run(1, Action.Interact);
    expect(sfx(out, 'sfx.door')).toBe(1);
    expect(out).toContainEqual({ t: 'hint-step', id: null });
    expect(out).toContainEqual({ t: 'dialogue', keys: ['l05.door.02'] });
    expect(t.v()?.doorOpen).toBe(true);
    expect(t.level.dialogueDone()).toEqual([{ t: 'complete' }]);
    expect(t.level.dialogueDone()).toEqual([]);
  });

  it('far from the door, E does nothing', () => {
    const t = setup({ levelState: { hasKey: true, backShown: true }, checkpoint: 'key' });
    t.run(90);
    t.run(40, Action.Right);
    expect(t.run(1, Action.Interact).some((e) => e.t === 'dialogue')).toBe(false);
  });
});
