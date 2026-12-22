import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { LEVEL1, PHYSICS, TILE } from '../../../config';
import type { LevelEvent, Room } from '../../room';
import { createLevel1, twistAfterName, twistBeforeName } from './logic';

const names = (events: readonly LevelEvent[]): string[] =>
  events.flatMap((e) => (e.t === 'dialogue' ? e.keys.map((k) => `dialogue:${k}`) : [e.t]));

/** Runs `room` with a bot that runs right and jumps in front of walls, gaps and Blobbi. */
function runBot(room: Room, maxTicks: number, until: (e: LevelEvent) => boolean): LevelEvent[] {
  const log: LevelEvent[] = [];
  let prev = 0;
  for (let i = 0; i < maxTicks; i++) {
    const p = room.pip();
    const view = room.view();
    if (!view) throw new Error('no view');
    const ahead = (dx: number, dy: number): string =>
      view.map.at(Math.floor((p.x + dx) / TILE), Math.floor((p.y + dy) / TILE));
    const wall = '#=?'.includes(ahead(14, PHYSICS.hitboxH - 4));
    const gap =
      !'#=?-'.includes(ahead(10, PHYSICS.hitboxH + 2)) && !'#=?-'.includes(ahead(18, PHYSICS.hitboxH + 2));
    const enemy = view.blobbi.some((b) => b.x > p.x && b.x - p.x < 52 && Math.abs(b.y - p.y) < 20);
    const jump = p.grounded && (wall || gap || enemy) ? Action.Jump : p.vy < 0 ? Action.Jump : 0;
    const mask = Action.Right | jump;
    const events = room.tick(makeInput(mask, prev));
    prev = mask;
    log.push(...events);
    if (events.some(until)) break;
  }
  return log;
}

describe('level 1 flag sequence', () => {
  it('plays the sequence in the order of GDD 8.1', () => {
    const room = createLevel1({ checkpoint: 'flag', coins: 3, completions: 0 });
    const log: LevelEvent[] = [];
    for (let i = 0; i < 1000 && !log.some((e) => e.t === 'dialogue'); i++)
      log.push(...room.tick(makeInput(0)));
    expect(log.some((e) => e.t === 'music-stop')).toBe(true);
    const first = log.find((e) => e.t === 'dialogue');
    expect(first).toBeDefined();
    const all = [...names(log)];
    all.push(...names(room.dialogueDone()));
    all.push(...names(room.nameChosen(true)));
    all.push(...names(room.dialogueDone()));
    expect(all.filter((n) => n !== 'music-stop')).toEqual([
      ...Array.from({ length: 9 }, (_, i) => `dialogue:l01.twist.0${String(i + 1)}`),
      'name-prompt',
      'dialogue:l01.twist.10',
      'dialogue:l01.twist.11',
      'dialogue:l01.twist.12',
      'dialogue:l01.twist.13',
      'complete',
    ]);
  });

  it('inserts l01.twist.07_again after a completed game and uses the skip line without a name', () => {
    const keys = twistBeforeName(1);
    expect(keys.indexOf('l01.twist.07_again')).toBe(keys.indexOf('l01.twist.07') + 1);
    expect(twistBeforeName(0)).not.toContain('l01.twist.07_again');
    expect(twistAfterName(false)[0]).toBe('l01.twist.10_skip');
  });

  it('Pip looks at the player on l01.twist.05 with the only glitch', () => {
    const room = createLevel1({ checkpoint: 'flag', coins: 0, completions: 0 });
    for (let i = 0; i < 1000 && room.tick(makeInput(0)).every((e) => e.t !== 'dialogue'); i++);
    expect(room.view()?.pose).toBe('normal');
    expect(room.dialogueLine('l01.twist.04')).toEqual([]);
    expect(room.dialogueLine('l01.twist.05')).toEqual([{ t: 'glitch', trigger: 'turn' }]);
    expect(room.dialogueLine('l01.twist.08')).toEqual([{ t: 'console', key: 'console.l01' }]);
    expect(room.view()?.pose).toBe('look');
  });

  it('a bot reaches the flag and starts the sequence', () => {
    const room = createLevel1({ checkpoint: null, coins: 0, completions: 0 });
    room.setAid(true);
    const log = runBot(room, 4000, (e) => e.t === 'flag');
    expect(log.some((e) => e.t === 'flag')).toBe(true);
    expect(log.some((e) => e.t === 'checkpoint')).toBe(true);
    const after: LevelEvent[] = [];
    for (let i = 0; i < 1000 && !after.some((e) => e.t === 'dialogue'); i++)
      after.push(...room.tick(makeInput(0)));
    expect(names(after)).toContain('dialogue:l01.twist.01');
  });
});

describe('level 1 Blobbi and blocks', () => {
  it('lateral contact kills (checkpoint), a stomp bounces', () => {
    const room = createLevel1({ checkpoint: null, coins: 0, completions: 0 });
    const events: LevelEvent[] = [];
    // Walking right without jumping meets the first Blobbo.
    for (let i = 0; i < 600 && !events.some((e) => e.t === 'death'); i++) {
      events.push(...room.tick(makeInput(Action.Right, Action.Right)));
    }
    expect(events.some((e) => e.t === 'death')).toBe(true);
    for (let i = 0; i < LEVEL1.deathTicks + 2; i++) room.tick(makeInput(0));
    expect(room.pip().x).toBeLessThan(40);
  });

  it('S3 aid turns the lateral contact into a bounce back', () => {
    const room = createLevel1({ checkpoint: null, coins: 0, completions: 0 });
    room.setAid(true);
    const events: LevelEvent[] = [];
    for (let i = 0; i < 250; i++) events.push(...room.tick(makeInput(Action.Right, Action.Right)));
    expect(events.some((e) => e.t === 'death')).toBe(false);
  });

  it('starting from c1 drops what is behind the checkpoint', () => {
    const room = createLevel1({ checkpoint: 'c1', coins: 9, completions: 0 });
    const view = room.view();
    expect(view?.blobbi.length).toBe(1);
    expect(view?.coins).toBe(9);
    expect(room.pip().x).toBeGreaterThan(48 * TILE);
  });
});

describe('level 1 stomp', () => {
  it('jumping on a Blobbo squashes it and bounces Pip', () => {
    const room = createLevel1({ checkpoint: null, coins: 0, completions: 0 });
    const events = runBot(room, 600, (e) => e.t === 'sfx' && e.key === 'sfx.stomp');
    expect(events.some((e) => e.t === 'sfx' && e.key === 'sfx.stomp')).toBe(true);
    expect(room.pip().vy).toBeLessThan(0);
    expect(room.view()?.blobbi.some((b) => b.squashed !== null)).toBe(true);
  });
});
