import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import type { LevelEvent } from '../../room';
import { createLevel6Single, L06_MAP_SINGLE } from './single';

function setup(checkpoint: string | null = null, levelState: unknown = {}) {
  const level = createLevel6Single({ checkpoint, levelState });
  let prev = 0;
  const events: LevelEvent[] = [];
  const run = (n: number, mask = 0): void => {
    for (let i = 0; i < n; i++) {
      events.push(...level.tick(makeInput(mask, prev)));
      prev = mask;
    }
  };
  return { level, run, events };
}

describe('level 6 single-tab fallback', () => {
  it('joins the two halves in 64 columns with a free passage in the middle', () => {
    expect(L06_MAP_SINGLE).toHaveLength(18);
    expect(L06_MAP_SINGLE.every((r) => r.length === 64)).toBe(true);
    for (const row of [11, 12, 13, 14]) {
      expect(L06_MAP_SINGLE[row]?.[31]).toBe('.');
      expect(L06_MAP_SINGLE[row]?.[32]).toBe('.');
    }
    for (const row of [0, 5, 10]) {
      expect(L06_MAP_SINGLE[row]?.[31]).toBe('#');
      expect(L06_MAP_SINGLE[row]?.[32]).toBe('#');
    }
  });

  it('opens the gate and the bridge with 300 ticks of closed eyes', () => {
    const t = setup();
    t.run(100);
    t.run(300, Action.Eyes);
    expect(t.level.entity('gate')).toMatchObject({ open: true });
    expect(t.level.entity('bridge')).toMatchObject({ full: true, tiles: 12 });
    const v = t.level.view()?.level6;
    expect(v?.single).toBe(true);
    expect(v?.darkness).toBeCloseTo(0.8);
    expect(t.events).toContainEqual({ t: 'say', key: 'l06.single.help' });
    expect(t.events.filter((e) => e.t === 'say' && e.key === 'l06.single.help')).toHaveLength(1);
  });

  it('does not count time with the eyes open and keeps Pip still while they are closed', () => {
    const t = setup();
    t.run(100);
    t.run(200);
    expect(t.level.entity('gate')).toMatchObject({ ticks: 0 });
    const x = t.level.pip().x;
    t.run(30, Action.Eyes | Action.Right);
    expect(t.level.pip().x).toBe(x);
  });

  it('fades the screen back in 0.3 s', () => {
    const t = setup();
    t.run(100);
    t.run(30, Action.Eyes);
    t.run(18);
    expect(t.level.view()?.level6?.darkness).toBe(0);
  });

  it('saves the gate checkpoint and the single flag, and restores the level state', () => {
    const t = setup();
    t.run(100);
    t.run(240, Action.Eyes);
    const saves = t.events.filter((e) => e.t === 'save');
    expect(saves.at(-1)).toMatchObject({
      checkpoint: 'gate',
      levelState: { gateOpen: 4, single: true, pipIn: 'A' },
    });
    const r = setup('b', { gateOpen: 4, bridgeOut: 3, pipIn: 'B', single: true });
    expect(r.level.pip().x).toBe(32 * 16);
    expect(r.level.entity('bridge')).toMatchObject({ full: true });
  });

  it('completes through the door', () => {
    const t = setup('b', { gateOpen: 4, bridgeOut: 3, pipIn: 'B', single: true });
    t.run(2);
    for (let i = 0; i < 300 && t.level.pip().x + 5 < 60 * 16 + 4; i++) {
      if (t.level.phase() === 'dialogue') t.level.dialogueDone();
      t.run(1, Action.Right);
    }
    const x = t.level.pip().x;
    expect(x).toBeGreaterThan(55 * 16);
    t.run(1, Action.Interact);
    const dlg = t.events.find((e) => e.t === 'dialogue' && e.keys[0] === 'l06.done.01');
    expect(dlg).toBeDefined();
    expect(t.level.dialogueDone()).toEqual([{ t: 'complete' }]);
  });
});
