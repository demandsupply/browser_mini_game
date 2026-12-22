/** Level 8, "Sorgente" (GDD 8.8): lines of code as platforms, values that change when Pip lands on them. Pure logic. */
import { LEVEL8, PHYSICS } from '../../../config';
import { Action, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type Rect } from '../../../core/physics/collide';
import type { PhysicsParams } from '../../../core/physics/params';
import type { Level8Hooks } from '../../../console-api/pip';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import type { Level8View, LevelEvent, LevelView, Room } from '../../room';
import { rewriting } from './code';
import {
  barrierRects,
  CAGE_BARRIER,
  CODE_LINES,
  DOOR_BARRIER,
  EXIT_RECT,
  FLOOR_RECT,
  gapRect,
  INTRO_KEYS,
  L08_MAP,
  LAST_KEYS,
  lineRect,
  LOOP_KEYS,
  NAME_KEYS,
  validateL8State,
  type CodeLine,
  type EditId,
  type L08HintId,
} from './data';

export interface Level8Options {
  /** Name of the player as written in the code (the default name when none was chosen). */
  playerName(): string;
  /** Saved checkpoint (`null`, `'door'` or `'cage'`) and its level state. */
  checkpoint?: string | null;
  levelState?: Readonly<Record<string, unknown>>;
}

export interface Level8 extends Room {
  /** Console hooks (GDD 7.6). */
  level8Hooks(): Level8Hooks;
}

const hw = PHYSICS.hitboxW;
const hh = PHYSICS.hitboxH;
const EPS = 1e-6;
const VALUE_KEYS: readonly EditId[] = ['gravity', 'name', 'loop'];

/** Normalises a typed name for the comparison with the player name (trim, case-insensitive). */
export function sameName(typed: string, name: string): boolean {
  return typed.trim().toLowerCase() === name.trim().toLowerCase();
}

export function createLevel8(opts: Level8Options): Level8 {
  const map = parseMap(L08_MAP);
  /** 0 = default value, 1 = changed. Back to the defaults whenever the level is entered. */
  const checkpoint = opts.checkpoint ?? null;
  const idx: Record<EditId, 0 | 1> = validateL8State(opts.levelState, checkpoint);
  /** Ticks since the last change of each value (for the rewrite animation), or `null`. */
  const since: Record<EditId, number | null> = { gravity: null, name: null, loop: null };
  const lines = CODE_LINES.map((l) => ({ line: l, rect: lineRect(l) }));
  const lineByN = (n: number): { line: CodeLine; rect: Rect } => {
    const l = lines[n - 1];
    if (!l) throw new Error(`no line ${String(n)}`);
    return l;
  };
  const doorWall = gapRect(DOOR_BARRIER);
  const cageWall = gapRect(CAGE_BARRIER);
  const fixed: Rect[] = [FLOOR_RECT, ...barrierRects(DOOR_BARRIER), ...barrierRects(CAGE_BARRIER)];

  const doorOpen = (): boolean => idx.name === 1;
  const cageOpen = (): boolean => idx.loop === 1;
  const world = createWorld(map, {
    isSolid: () => false,
    isOneWay: () => false,
    solidRects: () => [...fixed, ...(doorOpen() ? [] : [doorWall]), ...(cageOpen() ? [] : [cageWall])],
    oneWayRects: () => lines.map((l) => l.rect),
  });

  const gravity = (): number => LEVEL8.gravityValues[idx.gravity];
  const params = (): PhysicsParams => ({ ...PHYSICS, gravity: gravity() });

  const restart =
    checkpoint === 'door' ? LEVEL8.restart.door : checkpoint === 'cage' ? LEVEL8.restart.cage : null;
  let pip: PipState = restart
    ? { ...createPip(0, 0), x: restart.x, y: lineByN(restart.line).rect.y - hh }
    : { ...createPip(0, 0), x: LEVEL8.spawnX, y: FLOOR_RECT.y - hh };
  /** Bubbles and dialogues already shown (GDD 8.8 sequence); a restored checkpoint skips the earlier ones. */
  const shown = {
    intro: checkpoint !== null,
    gap: checkpoint !== null,
    gravity: checkpoint !== null,
    nameDialogue: checkpoint !== null,
    name: checkpoint !== null,
    loopDialogue: checkpoint === 'cage',
    loop: checkpoint === 'cage',
    portrait: false,
    last: false,
  };
  let savedAs: 'door' | 'cage' | null = checkpoint === 'door' || checkpoint === 'cage' ? checkpoint : null;
  let hintStep: L08HintId | null = null;
  let aid = false;
  let pending: LevelEvent[] = [];
  let completed = false;

  /** Applies a new value; returns the events of the change (empty when nothing changed). */
  function setValue(id: EditId, v: 0 | 1, out: LevelEvent[]): boolean {
    if (idx[id] === v) return false;
    idx[id] = v;
    since[id] = 0;
    out.push({ t: 'sfx', key: 'sfx.toggle' });
    if (id === 'name' && v === 1) out.push({ t: 'sfx', key: 'sfx.door' });
    if (id === 'loop' && v === 1) out.push({ t: 'sfx', key: 'sfx.door' });
    afterChange(id, out);
    return true;
  }

  /** The step of hints that matches what is still to do. */
  function wantedHint(): L08HintId | null {
    if (idx.gravity === 0) return 'gravity';
    if (idx.name === 0) return 'name';
    if (idx.loop === 0) return 'loop';
    return null;
  }

  /** Bubbles, hint step and checkpoints that follow a change of value. */
  function afterChange(id: EditId, out: LevelEvent[]): void {
    if (id === 'gravity' && idx.gravity === 1 && !shown.gravity) {
      shown.gravity = true;
      out.push({ t: 'say', key: 'l08.gravity.01' });
    }
    if (id === 'name' && idx.name === 1 && !shown.name) {
      shown.name = true;
      out.push({ t: 'say', key: 'l08.name.03' });
    }
    if (id === 'loop' && idx.loop === 1 && !shown.loop) {
      shown.loop = true;
      out.push({ t: 'say', key: 'l08.loop.03' });
    }
    const want = wantedHint();
    if (want !== hintStep) {
      hintStep = want;
      out.push({ t: 'hint-step', id: want });
    }
    const target = idx.gravity === 1 && idx.name === 1 ? (idx.loop === 1 ? 'cage' : 'door') : null;
    if (target && savedAs !== 'cage' && savedAs !== target) {
      savedAs = target;
      out.push({
        t: 'save',
        checkpoint: target,
        levelState: {
          gravity: LEVEL8.gravityValues[idx.gravity],
          nameSet: idx.name === 1,
          loop: idx.loop === 0,
        },
      });
    }
  }

  if (checkpoint !== null) hintStep = wantedHint();

  const rowOf = (): number => Math.floor((pip.y + hh / 2) / LEVEL8.cellH);

  /** Proximity bubbles and dialogues (GDD 8.8 sequence). */
  function story(out: LevelEvent[]): void {
    const n = lineUnder()?.line.n ?? 0;
    if (!shown.gap && n === 4 && idx.gravity === 0) {
      shown.gap = true;
      out.push({ t: 'say', key: 'l08.gap.01' });
    }
    if (!shown.nameDialogue && (n === 5 || n === 6) && idx.name === 0) {
      shown.nameDialogue = true;
      out.push({ t: 'dialogue', keys: NAME_KEYS });
    }
    if (!shown.loopDialogue && Math.abs(rowOf() - 30) <= LEVEL8.loopNearRows) {
      shown.loopDialogue = true;
      out.push({ t: 'dialogue', keys: LOOP_KEYS });
    }
    if (!shown.portrait && Math.abs(rowOf() - LEVEL8.portraitRow) <= LEVEL8.portraitNearRows) {
      shown.portrait = true;
      out.push({ t: 'say', key: 'l08.portrait.01' });
    }
    if (!shown.last && n === 11) {
      shown.last = true;
      out.push({ t: 'dialogue', keys: LAST_KEYS });
    }
  }

  function lineUnder(): { line: CodeLine; rect: Rect } | null {
    const feet = pip.y + hh;
    for (const l of lines) {
      if (Math.abs(l.rect.y - feet) < EPS && pip.x < l.rect.x + l.rect.w && pip.x + hw > l.rect.x) return l;
    }
    return null;
  }

  const display = (l: CodeLine): { text: string; start: number; len: number } | null => {
    const e = l.edit;
    if (!e) return null;
    const render = (s: string): string => s.replace('{name}', opts.playerName());
    const shown = render(e.values[idx[e.id]]);
    const prev = render(e.values[idx[e.id] === 0 ? 1 : 0]);
    const t = since[e.id];
    const value = t === null ? shown : rewriting(prev, shown, t, LEVEL8.rewriteTicks);
    const start = l.text.indexOf(e.values[0]);
    return {
      text: l.text.slice(0, start) + value + l.text.slice(start + e.values[0].length),
      start,
      len: value.length,
    };
  };

  const view = (): LevelView => {
    const l8: Level8View = {
      lines: lines.map(({ line }) => {
        const d = display(line);
        return {
          n: line.n,
          row: line.row,
          col: line.col,
          text: d?.text ?? line.text,
          editable: line.edit !== undefined,
          valueStart: d?.start ?? 0,
          valueLen: d?.len ?? 0,
        };
      }),
      doorOpen: doorOpen(),
      cageOpen: cageOpen(),
      gravity: gravity(),
      portrait: true,
    };
    const cy = Math.max(0, Math.min(world.height - 288, Math.round(pip.y + hh / 2 - 144)));
    return {
      map,
      usedBlocks: new Set(),
      coinCells: [],
      blobbi: [],
      checkpoints: [],
      flag: null,
      cameraX: 0,
      cameraY: cy,
      coins: 0,
      pose: 'normal',
      clearTicks: null,
      dead: false,
      pipInCanvas: true,
      hudJitter: 0,
      hudVisible: false,
      level3: null,
      level4: null,
      level5: null,
      level6: null,
      level7: null,
      level8: l8,
    };
  };

  const hooks: Level8Hooks = {
    setGravity(n) {
      const i = (LEVEL8.gravityValues as readonly number[]).indexOf(n);
      if (i < 0) return false;
      setValue('gravity', i === 0 ? 0 : 1, pending);
      return true;
    },
    setPlayerName(s) {
      if (!sameName(s, opts.playerName())) return false;
      setValue('name', 1, pending);
      return true;
    },
    setLoop(v) {
      if (!v) setValue('loop', 1, pending);
    },
  };

  const room: Level8 = {
    world,
    pip: () => pip,
    tick(input: InputState) {
      const out = pending;
      pending = [];
      for (const k of VALUE_KEYS) {
        const t = since[k];
        if (t !== null) since[k] = t + 1 >= LEVEL8.rewriteTicks ? null : t + 1;
      }
      if (!shown.intro) {
        shown.intro = true;
        out.push({ t: 'dialogue', keys: INTRO_KEYS });
        hintStep = 'gravity';
        out.push({ t: 'hint-step', id: 'gravity' });
      }
      const res = stepPip(pip, input, world, params());
      pip = res.state;
      if (res.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
      if (res.events.landed) {
        const under = lineUnder();
        const e = under?.line.edit;
        if (e) setValue(e.id, idx[e.id] === 0 ? 1 : 0, out);
      } else if (aid && pip.grounded && input.pressed(Action.Interact)) {
        const e = lineUnder()?.line.edit;
        if (e) setValue(e.id, idx[e.id] === 0 ? 1 : 0, out);
      }
      story(out);
      const atExit =
        pip.grounded &&
        pip.x < EXIT_RECT.x + EXIT_RECT.w &&
        pip.x + hw > EXIT_RECT.x &&
        pip.y < EXIT_RECT.y + EXIT_RECT.h &&
        pip.y + hh > EXIT_RECT.y;
      if (!completed && atExit && input.pressed(Action.Interact)) {
        completed = true;
        out.push({ t: 'complete' });
      }
      return out;
    },
    view,
    dialogueDone: () => [],
    dialogueLine: () => [],
    nameChosen: () => [],
    setAid(on) {
      aid = on;
    },
    page: () => null,
    linkClicked: () => [],
    where: () => 'canvas',
    titleView: () => null,
    keypadSubmit: () => [],
    setWindow: () => [],
    setVirtualWidth: () => [],
    alertButton: () => [],
    entity(name) {
      switch (name) {
        case 'gravity':
          return { value: gravity() };
        case 'name':
          return { on: idx.name === 1, value: idx.name === 1 ? opts.playerName() : 'Marco' };
        case 'loop':
          return { value: idx.loop === 0 };
        case 'door':
          return { open: doorOpen() };
        case 'cage':
          return { open: cageOpen() };
        default:
          return null;
      }
    },
    level8Hooks: () => hooks,
  };
  return room;
}
