import { describe, expect, it } from 'vitest';
import { LEVEL10, PHYSICS } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import type { LevelEvent } from '../../room';
import { createLevel10, validateL10State, type Level10, type Level10Options } from './logic';

const idle = makeInput(0, 0);
const right = makeInput(Action.Right, 0);
const left = makeInput(Action.Left, 0);
const create = (o: Partial<Level10Options> = {}): Level10 =>
  createLevel10({ checkpoint: null, levelState: { entered: true }, start: { loaded: false }, ...o });
function run(r: Level10, n: number, input: InputState = idle): LevelEvent[] {
  const out: LevelEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...r.tick(input));
  return out;
}
/** Ticks until the dialogue is emitted. */
function toDialogue(r: Level10): LevelEvent[] {
  const out: LevelEvent[] = [];
  for (let i = 0; i < 400 && !out.some((e) => e.t === 'dialogue'); i++) out.push(...r.tick(idle));
  return out;
}
const dlg = (ev: LevelEvent[]) => ev.flatMap((e) => (e.t === 'dialogue' ? e.keys : []));

describe('level 10', () => {
  it('fresh: Pip falls from above, lands on P and speaks after the delay', () => {
    const r = create();
    expect(r.mode()).toBe('fresh');
    r.tick(idle);
    expect(r.pip().y).toBeLessThan(0);
    let landed = 0;
    for (let i = 1; i < 120 && landed === 0; i++) {
      r.tick(idle);
      if (r.pip().grounded) landed = i;
    }
    expect(landed).toBeGreaterThan(0);
    expect(r.pip().y + PHYSICS.hitboxH).toBe(240);
    expect(r.pip().x).toBe(16 * 16 + (16 - PHYSICS.hitboxW) / 2);
    const ev = run(r, LEVEL10.talkDelayTicks + 1);
    expect(ev.find((e) => e.t === 'save')).toMatchObject({ levelState: { talk: true } });
    expect(dlg(ev)).toHaveLength(12);
    expect(dlg(ev)[0]).toBe('l10.01');
    expect(dlg(ev)[11]).toBe('l10.12');
  });
  it('ignores the input while falling and settling', () => {
    const r = create();
    const x = r.pip().x;
    run(r, 100, right);
    expect(r.pip().x).toBe(x);
  });
  it('poses and the arming', () => {
    const r = create();
    toDialogue(r);
    expect(r.dialogueLine('l10.02')).toEqual([]);
    expect(r.view()?.pose).toBe('normal');
    r.dialogueLine('l10.03');
    expect(r.view()?.pose).toBe('look');
    const ev = r.dialogueLine('l10.12');
    expect(ev).toEqual([{ t: 'arm' }, { t: 'console', key: 'console.l10' }, { t: 'hint-step', id: 'close' }]);
    expect(r.view()?.pose).toBe('wave');
    expect(r.dialogueLine('l10.12')).toEqual([]);
  });
  it('waves for 240 ticks after the dialogue, then waits with ciclic lines', () => {
    const r = create();
    toDialogue(r);
    r.dialogueLine('l10.12');
    r.dialogueDone();
    run(r, 239);
    expect(r.view()?.pose).toBe('wave');
    run(r, 1);
    expect(r.view()?.pose).toBe('normal');
    const say = (n: number) => run(r, n).filter((e) => e.t === 'say');
    expect(say(2700 - 240 - 1)).toEqual([]);
    expect(say(1)).toEqual([{ t: 'say', key: 'l10.wait.1' }]);
    expect(say(2700)).toEqual([{ t: 'say', key: 'l10.wait.2' }]);
    expect(say(2700)).toEqual([{ t: 'say', key: 'l10.wait.3' }]);
    expect(say(2700)).toEqual([{ t: 'say', key: 'l10.wait.1' }]);
  });
  it('moves freely while waving and after the dialogue', () => {
    const r = create();
    toDialogue(r);
    r.dialogueLine('l10.12');
    r.dialogueDone();
    const x = r.pip().x;
    run(r, 30, right);
    expect(r.pip().x).toBeGreaterThan(x);
    expect(r.view()?.pose).toBe('wave');
  });
  it('early: closed during the dialogue', () => {
    const r = create({ levelState: { entered: true, talk: true }, start: { loaded: true } });
    expect(r.mode()).toBe('early');
    const keys = dlg(toDialogue(r));
    expect(keys).toHaveLength(11);
    expect(keys.slice(0, 2)).toEqual(['l10.early.01', 'l10.03']);
    expect(keys[10]).toBe('l10.12');
  });
  it('resume: back from the menu', () => {
    const r = create({ levelState: { entered: true, talk: true } });
    expect(r.mode()).toBe('resume');
    expect(dlg(toDialogue(r))[0]).toBe('l10.03');
  });
  it('reloaded: Pip already on the ground, two lines, no arming', () => {
    const r = create({ checkpoint: 'armed', levelState: { talk: true }, start: { loaded: true } });
    expect(r.pip().grounded).toBe(true);
    const first = r.tick(idle);
    expect(first).toContainEqual({ t: 'hint-step', id: 'close' });
    const ev = run(r, LEVEL10.talkDelayTicks);
    expect(dlg(ev)).toEqual(['l10.reloaded.01', 'l10.reloaded.02']);
    expect(r.dialogueLine('l10.12')).toEqual([]);
    r.dialogueDone();
    expect(run(r, 2700).filter((e) => e.t === 'say')).toHaveLength(1);
  });
  it('quiet: no dialogue, hint and a line at 2700', () => {
    const r = create({ checkpoint: 'armed', levelState: { talk: true } });
    const first = r.tick(idle);
    expect(first).toContainEqual({ t: 'hint-step', id: 'close' });
    const ev = run(r, 2699);
    expect(ev.some((e) => e.t === 'dialogue')).toBe(false);
    expect(ev.filter((e) => e.t === 'say')).toEqual([{ t: 'say', key: 'l10.wait.1' }]);
  });
  it('invisible walls, no death, no completion', () => {
    const r = create({ checkpoint: 'armed', levelState: { talk: true } });
    const all: LevelEvent[] = [...run(r, 600, left)];
    expect(r.pip().x).toBeGreaterThanOrEqual(LEVEL10.wallLeft);
    all.push(...run(r, 600, right));
    expect(r.pip().x + PHYSICS.hitboxW).toBeLessThanOrEqual(LEVEL10.wallRight);
    const jump = makeInput(Action.Jump, 0);
    run(r, 1, jump);
    run(r, 120);
    expect(r.pip().grounded).toBe(true);
    all.push(...run(r, 5000));
    expect(all.some((e) => e.t === 'death' || e.t === 'complete')).toBe(false);
  });
  it('validates the state', () => {
    expect(validateL10State(null)).toEqual({ talk: false });
    expect(validateL10State({ talk: 'x' })).toEqual({ talk: false });
    expect(validateL10State({ talk: true })).toEqual({ talk: true });
  });
});
