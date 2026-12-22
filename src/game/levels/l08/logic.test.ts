import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEVEL8, PHYSICS } from '../../../config';
import { Action, makeInput } from '../../../core/input';
import { createPipApi } from '../../../console-api/pip';
import type { PhysicsParams } from '../../../core/physics/params';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import { createWorld } from '../../../core/physics/collide';
import { parseMap } from '../../../core/map/parseMap';
import { tokenize, rewriting } from './code';
import {
  CAGE_BARRIER,
  CODE_LINES,
  DOOR_BARRIER,
  type CodeLine,
  EXIT_RECT,
  barrierRects,
  gapRect,
  FLOOR_RECT,
  lineRect,
  L08_MAP,
  COMMENTS,
} from './data';
import type { LevelEvent } from '../../room';
import enJson from '../../../i18n/en.json';
import itJson from '../../../i18n/it.json';
import { createLevel8, sameName, type Level8 } from './logic';

const none = makeInput(0, 0);
function lineN(n: number): CodeLine {
  const l = CODE_LINES[n - 1];
  if (!l) throw new Error('line');
  return l;
}
const gdd = readFileSync(resolve(import.meta.dirname, '../../../../docs/GDD.md'), 'utf8');

function gddRows(): { n: number; row: number; col: number; text: string }[] {
  const section = gdd.slice(gdd.indexOf('### 8.8'), gdd.indexOf('**Valori modificabili.**'));
  const out: { n: number; row: number; col: number; text: string }[] = [];
  for (const m of section.matchAll(/^\| (\d+) \| (\d+) \| (\d+) \| `([^`]+)` \|/gm)) {
    out.push({ n: Number(m[1]), row: Number(m[2]), col: Number(m[3]), text: m[4] ?? '' });
  }
  return out;
}

describe('level 8 table of lines', () => {
  it('is identical to the GDD', () => {
    const rows = gddRows();
    expect(rows).toHaveLength(11);
    expect(CODE_LINES.map(({ n, row, col, text }) => ({ n, row, col, text }))).toEqual(rows);
  });

  it('gives each line a rectangle col*8, row*16, len*8 x 16', () => {
    expect(lineRect(lineN(5))).toEqual({ x: 96, y: 704, w: 29 * 8, h: 16 });
  });

  it('has a 32 x 64 map of 16 px tiles (512 x 1024)', () => {
    expect(L08_MAP).toHaveLength(64);
    expect(FLOOR_RECT.y).toBe(1008);
    expect(EXIT_RECT).toEqual({ x: 240, y: 224, w: 16, h: 32 });
  });
});

describe('code colouring', () => {
  it('colours keywords, strings and numbers', () => {
    const kinds = tokenize('if (player.name == "Marco") {')
      .filter((t) => t.kind !== 'text')
      .map((t) => [t.text, t.kind]);
    expect(kinds).toEqual([
      ['if', 'keyword'],
      ['"Marco"', 'string'],
    ]);
    expect(tokenize('var GRAVITY = 1400;').find((t) => t.kind === 'number')?.text).toBe('1400');
  });
  it('rewrites a value character by character', () => {
    expect(rewriting('1400', '700', 0, 18)).toBe('1400');
    expect(rewriting('1400', '700', 18, 18)).toBe('700');
  });
});

describe('feasibility of the jump from line 4 to line 5', () => {
  const l4 = lineN(4);
  const l5 = lineN(5);
  /** Highest point (px above the start) reached holding the jump on a flat line. */
  function maxHeight(gravity: number): number {
    const p: PhysicsParams = { ...PHYSICS, gravity };
    const world = createWorld(parseMap(L08_MAP), {
      isSolid: () => false,
      isOneWay: () => false,
      oneWayRects: () => [lineRect(l4)],
    });
    const r = lineRect(l4);
    let s: PipState = { ...createPip(0, 0), x: r.x + 40, y: r.y - PHYSICS.hitboxH };
    const y0 = s.y;
    let min = s.y;
    for (let t = 0; t < 200; t++) {
      s = stepPip(s, makeInput(Action.Jump, t === 0 ? Action.Jump : 0), world, p).state;
      min = Math.min(min, s.y);
    }
    return y0 - min;
  }
  const gap = lineRect(l4).y - lineRect(l5).y;
  it('is a gap of 7 rows (112 px)', () => {
    expect(gap).toBe(112);
  });
  it('is impossible with gravity 1400', () => {
    const h = maxHeight(1400);
    expect(h).toBeGreaterThan(55);
    expect(h).toBeLessThan(gap);
  });
  it('is possible with gravity 700', () => {
    expect(maxHeight(700)).toBeGreaterThan(gap);
  });
});

/** Puts Pip standing on a line (as if he had walked there) and drops him from just above. */
function drop(room: Level8, n: number): void {
  const r = lineRect(lineN(n));
  const pip = room.pip() as { x: number; y: number };
  pip.x = r.x + 4;
  pip.y = r.y - 30 - PHYSICS.hitboxH;
  for (let i = 0; i < 40; i++) room.tick(none);
}

function newRoom(name = 'Marco'): Level8 {
  return createLevel8({ playerName: () => name });
}

describe('values of level 8', () => {
  it('starts with the defaults and Pip on the floor', () => {
    const room = newRoom();
    expect(room.entity('gravity')).toEqual({ value: 1400 });
    expect(room.entity('door')).toEqual({ open: false });
    expect(room.entity('cage')).toEqual({ open: false });
    expect(room.pip().x).toBe(16);
    expect(room.pip().y + PHYSICS.hitboxH).toBe(1008);
  });

  it('changes a value only on landing, and again only after re-landing', () => {
    const room = newRoom();
    const r = lineRect(lineN(2));
    const p = room.pip() as { x: number; y: number; vy: number; grounded: boolean };
    // Rising through the line from below does not change it; the landing on top does.
    p.x = r.x + 4;
    p.y = r.y + 10 - PHYSICS.hitboxH;
    p.vy = -300;
    p.grounded = false;
    let guard = 0;
    while (room.pip().y + PHYSICS.hitboxH >= r.y && guard++ < 60) room.tick(none);
    expect(room.entity('gravity')).toEqual({ value: 1400 });
    for (let i = 0; i < 80; i++) room.tick(none);
    expect(room.entity('gravity')).toEqual({ value: 700 });
    for (let i = 0; i < 60; i++) room.tick(none);
    expect(room.entity('gravity')).toEqual({ value: 700 });
    // Detached and landed again: back to 1400.
    drop(room, 2);
    expect(room.entity('gravity')).toEqual({ value: 1400 });
  });

  it('opens the door with the name line and the cage with the loop line', () => {
    const room = newRoom('Ada');
    drop(room, 5);
    expect(room.entity('door')).toEqual({ open: true });
    expect(room.entity('name')).toMatchObject({ on: true, value: 'Ada' });
    const lines = room.view()?.level8?.lines;
    expect(lines?.find((l) => l.n === 5)?.text).toBe('if (player.name == "Ada") {');
    drop(room, 8);
    expect(room.entity('cage')).toEqual({ open: true });
    expect(room.entity('loop')).toEqual({ value: false });
  });

  it('applies the gravity to the physics', () => {
    const room = newRoom();
    expect(room.view()?.level8?.gravity).toBe(1400);
    drop(room, 2);
    expect(room.view()?.level8?.gravity).toBe(700);
  });

  it('blocks the gaps while the door and the cage are closed', () => {
    const room = newRoom();
    const solid = (x: number, y: number): boolean => room.world.solids({ x, y, w: 2, h: 2 }).length > 0;
    expect(solid(350, 580)).toBe(true);
    expect(solid(230, 308)).toBe(true);
    room.level8Hooks().setPlayerName('marco');
    room.level8Hooks().setLoop(false);
    room.tick(none);
    expect(solid(350, 580)).toBe(false);
    expect(solid(230, 308)).toBe(false);
    expect(solid(100, 580)).toBe(true);
  });

  it('completes at the exit door with interact', () => {
    const room = newRoom();
    const p = room.pip() as { x: number; y: number };
    p.x = 244;
    p.y = 256 - PHYSICS.hitboxH;
    room.tick(none);
    const ev = room.tick(makeInput(Action.Interact, 0));
    expect(ev).toContainEqual({ t: 'complete' });
  });
});

describe('console setters of level 8', () => {
  const says: string[] = [];
  const mk = (room: Level8 | null) =>
    createPipApi({
      messages: {
        say: (k) => {
          says.push(k);
        },
        once: () => true,
      },
      postGame: () => false,
      reset: () => undefined,
      level8: () => room?.level8Hooks() ?? null,
    });

  it('accepts valid values and rejects invalid ones', () => {
    says.length = 0;
    const room = newRoom('Marco');
    const pip = mk(room);
    pip.gravity = 700;
    expect(room.entity('gravity')).toEqual({ value: 700 });
    pip.gravity = 123;
    pip.gravity = '700';
    expect(says).toEqual(['console.l08.badvalue', 'console.l08.badvalue']);
    pip.gravity = 1400;
    expect(room.entity('gravity')).toEqual({ value: 1400 });
    pip.playerName = '  mARCO ';
    expect(room.entity('door')).toEqual({ open: true });
    pip.playerName = 'zzz';
    pip.loop = true;
    expect(says).toHaveLength(4);
    pip.loop = false;
    expect(room.entity('cage')).toEqual({ open: true });
  });

  it('prints console.notnow outside level 8', () => {
    says.length = 0;
    const pip = mk(null);
    pip.gravity = 700;
    pip.playerName = 'x';
    pip.loop = false;
    expect(says).toEqual(['console.notnow', 'console.notnow', 'console.notnow']);
  });

  it('compares names ignoring case and side spaces', () => {
    expect(sameName(' Ada ', 'ada')).toBe(true);
    expect(sameName('Adaa', 'ada')).toBe(false);
  });
});

describe('level 8 edge cases from the GDD', () => {
  it('keeps the platform of line 5 at 29 cells with a long name (the excess is only text)', () => {
    const long = 'Bartolomeo-Alessandro';
    const room = newRoom(long);
    const before = lineRect(lineN(5));
    drop(room, 5);
    const l5 = room.view()?.level8?.lines.find((l) => l.n === 5);
    expect(l5?.text).toBe(`if (player.name == "${long}") {`);
    expect(l5?.text.length).toBeGreaterThan(29);
    expect(lineRect(lineN(5))).toEqual(before);
    expect(before.w).toBe(29 * 8);
    // The door opens with the long name as well.
    expect(room.entity('door')).toEqual({ open: true });
  });

  it('rewrites progressively: the middle of the animation shows a mix of old and new', () => {
    const room = newRoom();
    drop(room, 2);
    const view = () => room.view()?.level8?.lines.find((l) => l.n === 2)?.text ?? '';
    expect(view()).toBe('var GRAVITY = 700;');
    // A new change restarts the rewriting from the old value.
    room.level8Hooks().setGravity(1400);
    const seen: string[] = [];
    for (let i = 0; i < 20; i++) {
      room.tick(none);
      seen.push(view());
    }
    expect(seen.some((s) => s !== 'var GRAVITY = 700;' && s !== 'var GRAVITY = 1400;')).toBe(true);
    expect(seen[seen.length - 1]).toBe('var GRAVITY = 1400;');
  });

  it('rewriting passes through intermediate strings and ends on the target', () => {
    expect(rewriting('1400', '700', 9, 18)).toBe('7400');
    expect(rewriting('true', 'false', 9, 18)).toBe('faue');
  });

  it('does not change anything landing on a line without a value', () => {
    const room = newRoom();
    drop(room, 3);
    drop(room, 4);
    expect(room.entity('gravity')).toEqual({ value: 1400 });
    expect(room.entity('door')).toEqual({ open: false });
    expect(room.entity('cage')).toEqual({ open: false });
  });

  it('puts the gaps of the barriers on columns 40-47 (row 36) and 26-33 (row 19)', () => {
    expect(gapRect(DOOR_BARRIER)).toEqual({ x: 320, y: 576, w: 64, h: 16 });
    expect(gapRect(CAGE_BARRIER)).toEqual({ x: 208, y: 304, w: 64, h: 16 });
    const solids = barrierRects(DOOR_BARRIER);
    expect(solids[0]).toEqual({ x: 0, y: 576, w: 320, h: 16 });
    expect(solids[1]).toEqual({ x: 384, y: 576, w: 128, h: 16 });
  });

  it('does not kill Pip falling from the top: he lands lower', () => {
    const room = newRoom();
    const p = room.pip() as { x: number; y: number };
    p.x = 100;
    p.y = 100;
    let ev: unknown[] = [];
    for (let i = 0; i < 400; i++) ev = ev.concat(room.tick(none));
    expect(ev).not.toContainEqual({ t: 'dead' });
    expect(room.view()?.dead).toBe(false);
    expect(room.pip().y + PHYSICS.hitboxH).toBeGreaterThan(200);
  });

  it('emits the toggle sound on a change and not when the value is set again', () => {
    const room = newRoom();
    room.level8Hooks().setGravity(700);
    expect(room.tick(none)).toContainEqual({ t: 'sfx', key: 'sfx.toggle' });
    room.level8Hooks().setGravity(700);
    expect(room.tick(none)).not.toContainEqual({ t: 'sfx', key: 'sfx.toggle' });
  });

  it('a fresh room starts again from the defaults (re-entering the level)', () => {
    const a = newRoom();
    a.level8Hooks().setGravity(700);
    a.level8Hooks().setLoop(false);
    const b = newRoom();
    expect(b.entity('gravity')).toEqual({ value: 1400 });
    expect(b.entity('cage')).toEqual({ open: false });
  });
});

describe('story, hints and checkpoints of level 8', () => {
  const collect = (room: Level8, n: number): LevelEvent[] => {
    const all: LevelEvent[] = [];
    for (let i = 0; i < n; i++) all.push(...room.tick(none));
    return all;
  };
  const dropEvents = (room: Level8, n: number): LevelEvent[] => {
    const r = lineRect(lineN(n));
    const pip = room.pip() as { x: number; y: number };
    pip.x = r.x + 4;
    pip.y = r.y - 30 - PHYSICS.hitboxH;
    return collect(room, 40);
  };

  it('opens with the intro dialogue and the gravity hints', () => {
    const ev = newRoom().tick(none);
    expect(ev).toContainEqual({ t: 'dialogue', keys: ['l08.intro.01', 'l08.intro.02', 'l08.intro.03'] });
    expect(ev).toContainEqual({ t: 'hint-step', id: 'gravity' });
  });

  it('says the gap line on line 4 with gravity 1400, and the gravity line on the first change', () => {
    const room = newRoom();
    expect(dropEvents(room, 4)).toContainEqual({ t: 'say', key: 'l08.gap.01' });
    const ev = dropEvents(room, 2);
    expect(ev).toContainEqual({ t: 'say', key: 'l08.gravity.01' });
    expect(ev).toContainEqual({ t: 'hint-step', id: 'name' });
  });

  it('saves the door checkpoint with the name, then the cage checkpoint with the loop', () => {
    const room = newRoom('Ada');
    dropEvents(room, 2);
    const door = dropEvents(room, 5);
    expect(door).toContainEqual({ t: 'say', key: 'l08.name.03' });
    expect(door).toContainEqual({ t: 'hint-step', id: 'loop' });
    expect(door).toContainEqual({
      t: 'save',
      checkpoint: 'door',
      levelState: { gravity: 700, nameSet: true, loop: true },
    });
    const cage = dropEvents(room, 8);
    expect(cage).toContainEqual({ t: 'say', key: 'l08.loop.03' });
    expect(cage).toContainEqual({ t: 'hint-step', id: null });
    expect(cage.some((e) => e.t === 'save' && e.checkpoint === 'cage')).toBe(true);
  });

  it('restarts from the checkpoints with the values that made them', () => {
    const door = createLevel8({ playerName: () => 'Ada', checkpoint: 'door', levelState: {} });
    expect(door.entity('gravity')).toEqual({ value: 700 });
    expect(door.entity('door')).toEqual({ open: true });
    expect(door.entity('cage')).toEqual({ open: false });
    expect(door.pip().y + PHYSICS.hitboxH).toBe(lineRect(lineN(6)).y);
    expect(door.tick(none).some((e) => e.t === 'dialogue')).toBe(false);
    const cage = createLevel8({ playerName: () => 'Ada', checkpoint: 'cage', levelState: {} });
    expect(cage.entity('cage')).toEqual({ open: true });
    expect(cage.pip().y + PHYSICS.hitboxH).toBe(lineRect(lineN(8)).y);
    collect(cage, 30);
    expect(cage.entity('cage')).toEqual({ open: true });
  });

  it('with the aid on, E on an editable line changes the value', () => {
    const room = newRoom();
    const r = lineRect(lineN(2));
    const pip = room.pip() as { x: number; y: number };
    pip.x = r.x + 4;
    pip.y = r.y - PHYSICS.hitboxH;
    collect(room, 5);
    room.setAid(true);
    room.tick(makeInput(Action.Interact, 0));
    expect(room.entity('gravity')).toEqual({ value: 700 });
  });

  it('shows the last dialogue on line 11 and the portrait bubble near row 13', () => {
    const room = newRoom();
    const ev = dropEvents(room, 11);
    expect(ev).toContainEqual({ t: 'dialogue', keys: ['l08.last.01', 'l08.last.02'] });
    expect(ev).toContainEqual({ t: 'say', key: 'l08.portrait.01' });
  });
});

describe('comments of level 8', () => {
  it('are 17 translated lines that fit the canvas', () => {
    expect(COMMENTS).toHaveLength(17);
    for (const c of COMMENTS) {
      for (const lang of ['it', 'en'] as const) {
        const text = (lang === 'it' ? itJson : enJson)[c.key];
        expect(text.length).toBeLessThanOrEqual(60);
      }
    }
  });
});

describe('comments of level 8 against the GDD table', () => {
  const start = gdd.indexOf('**Commenti di Marco**');
  const section = gdd.slice(start, gdd.indexOf('**Soluzione.**', start));
  const expected: { row: number; key: string }[] = [];
  for (const m of section.matchAll(/^\| (\d+) \| `(l08\.c\d+)`/gm)) {
    expected.push({ row: Number(m[1]), key: m[2] ?? '' });
  }

  it('parses the table of the GDD (sanity)', () => {
    expect(expected.length).toBe(14);
  });

  it('uses the keys and rows of the GDD', () => {
    const byKey = new Map(COMMENTS.map((c) => [c.key as string, c.row]));
    for (const e of expected) expect(byKey.get(e.key), e.key).toBe(e.row);
    expect(byKey.get('l08.c15a')).toBe(8);
    expect(byKey.get('l08.c15b')).toBe(9);
    expect(byKey.get('l08.c15c')).toBe(10);
  });

  it('never shares a row with a line of code', () => {
    const codeRows = new Set(CODE_LINES.map((l) => l.row));
    for (const c of COMMENTS) expect(codeRows.has(c.row), c.key).toBe(false);
  });

  it('starts at column 2 and puts the portrait at x 200, y 192, 2x', () => {
    expect(LEVEL8.commentCol).toBe(2);
    expect(LEVEL8.portrait).toEqual({ x: 200, y: 192, scale: 2 });
  });

  it('has texts that are comments in both languages and differ between them', () => {
    const it_ = itJson as Record<string, string>;
    const en_ = enJson as Record<string, string>;
    for (const c of COMMENTS) {
      expect(it_[c.key]?.startsWith('//'), c.key).toBe(true);
      expect(en_[c.key]?.startsWith('//'), c.key).toBe(true);
      expect(it_[c.key], c.key).not.toBe(en_[c.key]);
    }
  });
});
