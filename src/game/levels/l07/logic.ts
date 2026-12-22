/** Level 7, "Eco" (GDD 8.7): 25 s cycles, recordings replayed by echoes, two plates and a door. Pure logic. */
import { LEVEL7, PHYSICS, SAVE, TILE } from '../../../config';
import { Action, createRecorder, makeInput, type InputState, type Recording } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type Rect } from '../../../core/physics/collide';
import type { Rng } from '../../../core/rng';
import type { GhostRecording } from '../../../core/save/schema';
import type { TextKey } from '../../../i18n/keys';
import { ancestorPose, placeAncestors } from '../../entities/ancestor';
import { createEcho, fromGhost, pushRecording, toGhost, type Echo } from '../../entities/ghost';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Room } from '../../room';
import {
  DOOR_CELL,
  GUIDED_A,
  GUIDED_B,
  L07_MAP,
  NOTE_CELL,
  PLATE_A,
  PLATE_B,
  PLATE_B_CELL,
  SPAWN,
} from './data';

export type L7Phase = 'intro' | 'cycleIntro' | 'play' | 'king' | 'done';

export interface Level7Options {
  /** Saved checkpoint: `null` (start) or `cycle`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  /** Recordings of the save (already validated by `validateSave`). */
  ghosts: readonly GhostRecording[];
  rng: Rng;
  /** Lifetime in ticks of a bubble (GDD 6.2); the application computes it so the logic stays pure. */
  bubbleTicks?(key: TextKey): number;
}

export interface Level7 extends Room {
  phase(): L7Phase;
  /** Cycle being played (1-based). */
  cycle(): number;
  /** Recordings kept, oldest first. */
  ghosts(): readonly GhostRecording[];
}

/** Validates the saved level state; the cycle falls back to the number of recordings. */
export function validateL7State(
  raw: unknown,
  checkpoint: string | null,
  ghosts: readonly GhostRecording[],
): { cycle: number; guided: boolean } {
  if (checkpoint === null) return { cycle: 0, guided: false };
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const c = r.cycle;
  const cycle = typeof c === 'number' && Number.isInteger(c) && c >= 0 ? c : ghosts.length;
  return { cycle, guided: r.guided === true };
}

const INTRO_KEYS: readonly TextKey[] = ['l07.intro.01', 'l07.ancestors.01', 'l07.ancestors.02'];
const CYCLE_KEYS: readonly TextKey[] = ['l07.cycle.01', 'l07.cycle.02'];
const KING_KEYS: readonly TextKey[] = ['l07.king.01', 'l07.king.02', 'l07.king.03', 'l07.king.04'];
const hw = PHYSICS.hitboxW;
const hh = PHYSICS.hitboxH;
const EPS = 1e-6;

function toRecording(rle: GhostRecording['rle']): Recording {
  return fromGhost({ cycle: 0, ticks: rle.reduce((n, [, c]) => n + c, 0), rle });
}

function standsOn(s: PipState, plate: Rect): boolean {
  return s.grounded && Math.abs(s.y + hh - plate.y) < EPS && s.x < plate.x + plate.w && s.x + hw > plate.x;
}

export function createLevel7(opts: Level7Options): Level7 {
  const L = LEVEL7;
  const map = parseMap(L07_MAP);
  const world = createWorld(map, { solidRects: () => [PLATE_A, PLATE_B] });
  const ancestors = placeAncestors(map, opts.rng.fork('l07.ancestors'), L.ancestors.count);
  const saved = validateL7State(opts.levelState, opts.checkpoint, opts.ghosts);
  const bubble = (key: TextKey): number => opts.bubbleTicks?.(key) ?? L.bubbleTicks;

  let guided = L.guided || saved.guided;
  let aidPending = false;
  let ghosts: GhostRecording[] = guided
    ? []
    : opts.checkpoint === null
      ? []
      : opts.ghosts.slice(-SAVE.maxGhosts).map((g) => toGhost(fromGhost(g), g.cycle));
  let cycle = saved.cycle + 1;
  let phase: L7Phase = opts.checkpoint === null ? 'intro' : cycle === 2 ? 'cycleIntro' : 'play';
  let cycleIntroShown = phase === 'cycleIntro';
  let dialogueAsked = false;
  let hintStarted = false;
  let pip = createPip(SPAWN.col, SPAWN.row);
  let recorder = createRecorder();
  let prevRec = 0;
  let echoes: Echo[] = [];
  let cycleTick = 0;
  let banner: number = L.bannerTicks;
  let ancTick = 0;
  let plateA = false;
  let plateB = false;
  let doorOpen = false;
  let everOpened = false;
  let nearShown = false;
  let nearSecond = 0;
  let noteShown = false;
  let king = false;
  let completedLevel = false;

  const buildEchoes = (): Echo[] => {
    const recs: Recording[] =
      guided && cycle >= 2 ? [toRecording(GUIDED_A), toRecording(GUIDED_B)] : ghosts.map((g) => fromGhost(g));
    return recs.map((r) => createEcho(r, SPAWN.col, SPAWN.row));
  };
  echoes = buildEchoes();

  const overlapsCell = (cell: { col: number; row: number }, rows = 1): boolean =>
    pip.x < (cell.col + 1) * TILE &&
    pip.x + hw > cell.col * TILE &&
    pip.y < (cell.row + 1) * TILE &&
    pip.y + hh > (cell.row + 1 - rows) * TILE;

  function enterPlay(out: LevelEvent[]): void {
    phase = 'play';
    if (!hintStarted) {
      hintStarted = true;
      out.push({ t: 'hint-step', id: 'echo' });
      out.push({ t: 'console', key: 'console.l07', params: { n: echoes.length }, repeat: true });
    }
  }

  function endCycle(out: LevelEvent[]): void {
    if (aidPending) guided = true;
    if (!guided) ghosts = pushRecording(ghosts, toGhost(recorder.result(), cycle), SAVE.maxGhosts);
    else ghosts = [];
    out.push({
      t: 'save',
      checkpoint: 'cycle',
      levelState: { cycle, guided },
      ghosts: ghosts.map((g) => toGhost(fromGhost(g), g.cycle)),
    });
    cycle++;
    pip = createPip(SPAWN.col, SPAWN.row);
    recorder = createRecorder();
    prevRec = 0;
    echoes = buildEchoes();
    plateA = false;
    plateB = false;
    doorOpen = false;
    cycleTick = 0;
    banner = L.bannerTicks;
    out.push({ t: 'console', key: 'console.l07', params: { n: echoes.length }, repeat: true });
    if (echoes.length > 0) out.push({ t: 'sfx', key: 'sfx.ghost' });
    if (cycle === 2 && !cycleIntroShown) {
      cycleIntroShown = true;
      dialogueAsked = false;
      phase = 'cycleIntro';
    }
  }

  function playTick(input: InputState, out: LevelEvent[]): void {
    if (input.pressed(Action.Restart)) {
      endCycle(out);
      return;
    }
    ancTick++;
    const mask = input.mask & L.recordMask;
    const res = stepPip(pip, makeInput(mask, prevRec), world);
    pip = res.state;
    if (res.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    recorder.push(mask);
    prevRec = mask;
    for (const e of echoes) e.tick(world);

    const bodies = [pip, ...echoes.map((e) => e.state())];
    const a = bodies.some((b) => standsOn(b, PLATE_A));
    const b = bodies.some((s) => standsOn(s, PLATE_B));
    if ((a && !plateA) || (b && !plateB)) out.push({ t: 'sfx', key: 'sfx.plate' });
    else if ((!a && plateA) || (!b && plateB)) out.push({ t: 'sfx', key: 'sfx.plate.release' });
    plateA = a;
    plateB = b;
    const open = a && b;
    if (open && !doorOpen) {
      out.push({ t: 'sfx', key: 'sfx.door' });
      if (!everOpened) out.push({ t: 'say', key: 'l07.open.01' });
      everOpened = true;
    }
    doorOpen = open;

    if (doorOpen && overlapsCell(DOOR_CELL, 2)) {
      phase = 'king';
      king = true;
      out.push({ t: 'hint-step', id: null }, { t: 'dialogue', keys: KING_KEYS });
      return;
    }

    if (overlapsCell(NOTE_CELL)) {
      if (!noteShown) {
        noteShown = true;
        out.push({ t: 'note', id: 'n5' });
      } else if (input.pressed(Action.Interact)) out.push({ t: 'note', id: 'n5' });
    }

    if (nearSecond > 0 && --nearSecond === 0) out.push({ t: 'say', key: 'l07.plates.02' });
    if (!nearShown) {
      const cx = pip.x + hw / 2;
      const cy = pip.y + hh / 2;
      const near = [DOOR_CELL, PLATE_B_CELL].some(
        (c) =>
          Math.max(Math.abs(cx - (c.col * TILE + TILE / 2)), Math.abs(cy - (c.row * TILE + TILE / 2))) <=
          L.nearTiles * TILE,
      );
      if (near) {
        nearShown = true;
        nearSecond = bubble('l07.plates.01');
        out.push({ t: 'say', key: 'l07.plates.01' });
      }
    }

    banner = Math.max(0, banner - 1);
    cycleTick++;
    if (cycleTick >= L.cycleTicks) endCycle(out);
  }

  const echoViews = (): NonNullable<LevelView['level7']>['echoes'] =>
    echoes.map((e) => {
      const s = e.state();
      return { x: s.x, y: s.y, vx: s.vx, facing: s.facing, grounded: s.grounded };
    });
  const ancestorViews = (): NonNullable<LevelView['level7']>['ancestors'] =>
    ancestors.map((a) => {
      const p = ancestorPose(a, ancTick);
      return { x: p.x, y: p.y, facing: p.facing, anim: p.anim };
    });
  const ancestorAlpha = (): number => (cycle <= 1 ? L.ancestors.alpha[0] : L.ancestors.alpha[1]);

  const room: Level7 = {
    world,
    pip: () => pip,
    tick(input) {
      const out: LevelEvent[] = [];
      switch (phase) {
        case 'intro':
        case 'cycleIntro':
          if (!dialogueAsked) {
            dialogueAsked = true;
            out.push({ t: 'dialogue', keys: phase === 'intro' ? INTRO_KEYS : CYCLE_KEYS });
          }
          break;
        case 'play':
          if (!hintStarted) enterPlay(out);
          playTick(input, out);
          break;
        default:
          break;
      }
      return out;
    },
    view(): LevelView {
      return {
        map,
        usedBlocks: new Set(),
        coinCells: [],
        blobbi: [],
        checkpoints: [],
        flag: null,
        cameraX: 0,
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
        level7: {
          cycle,
          ticksLeft: L.cycleTicks - cycleTick,
          banner,
          echoes: echoViews(),
          ancestors: ancestorViews(),
          ancestorAlpha: ancestorAlpha(),
          plates: { a: plateA, b: plateB },
          door: { open: doorOpen, everOpened },
          guided,
          king,
        },
      };
    },
    dialogueDone() {
      const out: LevelEvent[] = [];
      if (phase === 'intro' || phase === 'cycleIntro') enterPlay(out);
      else if (phase === 'king' && !completedLevel) {
        completedLevel = true;
        phase = 'done';
        out.push({ t: 'complete' });
      }
      return out;
    },
    dialogueLine: () => [],
    nameChosen: () => [],
    setAid(on) {
      if (on) aidPending = true;
      else if (!guided) aidPending = false;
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
        case 'door':
          return { open: doorOpen, everOpened };
        case 'plateA':
          return { pressed: plateA };
        case 'plateB':
          return { pressed: plateB };
        case 'cycle':
          return { n: cycle, ticksLeft: L.cycleTicks - cycleTick, guided };
        case 'echo0':
        case 'echo1':
        case 'echo2': {
          const e = echoes[Number(name.slice(4))];
          return e ? { x: e.state().x, y: e.state().y } : null;
        }
        case 'ancestors':
          return { count: ancestors.length, alpha: ancestorAlpha() };
        default:
          return null;
      }
    },
    phase: () => phase,
    cycle: () => cycle,
    ghosts: () => ghosts.map((g) => toGhost(fromGhost(g), g.cycle)),
  };
  return room;
}
