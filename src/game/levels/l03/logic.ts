/** Level 3, "Il titolo" (GDD 8.3): King Bolt, the searchlight, the tube and the code in the tab title. Pure logic. */
import { LEVEL3, PHYSICS, TILE } from '../../../config';
import { Action, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld } from '../../../core/physics/collide';
import type { Rng } from '../../../core/rng';
import { SPEAKER, type TextKey } from '../../../i18n/keys';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Room, TitleView } from '../../room';
import { DOOR, GATE, KEYPAD, KING, L03_MAP, NOOK_COLS, NOOK_ROWS, NOTE, TUBE_COL, TUBE_ROW } from './data';
import { generateCode } from './title-scroll';

export type L3Phase =
  'intro' | 'king' | 'leave' | 'sneak' | 'climb' | 'title' | 'opening' | 'descend' | 'exit' | 'done';

export interface Level3Options {
  /** Saved checkpoint: `null` (start), `title` or `gate`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  /** RNG of the level (`createRng(seed).fork('l03')`). */
  rng: Rng;
  /** Lifetime in ticks of a bubble (GDD 6.2); computed by the application so the logic stays pure. */
  bubbleTicks(key: TextKey): number;
}

export interface L3State {
  readonly code: string;
  readonly gateOpen: boolean;
}

export interface Level3 extends Room {
  phase(): L3Phase;
  code(): string;
}

/** Validates the saved level state; `code` is `null` when it is missing or not four digits 1-9. */
export function validateL3State(raw: unknown): { code: string | null; gateOpen: boolean } {
  if (typeof raw !== 'object' || raw === null) return { code: null, gateOpen: false };
  const r = raw as Record<string, unknown>;
  const code = typeof r.code === 'string' && /^[1-9]{4}$/.test(r.code) ? r.code : null;
  return { code, gateOpen: r.gateOpen === true };
}

/** Centre of the cone on the floor at `tSec` seconds (GDD 8.3). */
export function lightX(tSec: number): number {
  const L = LEVEL3.light;
  return L.center + L.amp * Math.sin((2 * Math.PI * tSec) / L.periodSec);
}

/** Direction of the light: 1 going right, -1 going left. */
export function lightDir(tSec: number): 1 | -1 {
  return Math.cos((2 * Math.PI * tSec) / LEVEL3.light.periodSec) >= 0 ? 1 : -1;
}

const centreX = (pip: PipState): number => pip.x + PHYSICS.hitboxW / 2;
const centreY = (pip: PipState): number => pip.y + PHYSICS.hitboxH / 2;
const colOf = (px: number): number => Math.floor(px / TILE);

/** Pip is inside a shadowy nook (`A` cell). */
export function inNook(pip: PipState): boolean {
  return NOOK_COLS.includes(colOf(centreX(pip))) && NOOK_ROWS.includes(colOf(centreY(pip)));
}

/** Seen by the light at `x` with the threshold `thr` (half width + margin). */
export function isSeen(pip: PipState, x: number, thr: number): boolean {
  return Math.abs(centreX(pip) - x) < thr && !inNook(pip);
}

/** Pip stands in the tube cell of the floor row. */
export function onTube(pip: PipState): boolean {
  return colOf(centreX(pip)) === TUBE_COL && colOf(pip.y + PHYSICS.hitboxH - 0.001) === TUBE_ROW;
}

const inCell = (pip: PipState, cell: { col: number; row: number }): boolean =>
  colOf(centreX(pip)) === cell.col && colOf(centreY(pip)) === cell.row;

const TITLE_SEQUENCE: readonly TextKey[] = ['l03.title.01', 'l03.title.02', 'l03.title.03', 'l03.title.04'];
const KING_LINES: readonly TextKey[] = [
  'l03.king.01',
  'l03.king.02',
  'l03.king.03',
  'l03.king.04',
  'l03.king.05',
  'l03.king.06',
];
const SPOT_KEYS: readonly TextKey[] = ['l03.spot.1', 'l03.spot.2', 'l03.spot.3'];

export function createLevel3(opts: Level3Options): Level3 {
  const L = LEVEL3;
  const map = parseMap(L03_MAP);
  let gateSolid = true;
  const world = createWorld(map, { isSolid: (ch) => ch === '#' || ch === '=' || (ch === 'G' && gateSolid) });
  const spawn = map.find('P')[0] ?? { col: 2, row: 14 };
  const spotRng = opts.rng.fork('l03.spot');
  const saved = validateL3State(opts.levelState);
  const generated = saved.code === null;
  const code = saved.code ?? generateCode(opts.rng.fork('l03.code'));
  const floorY = (TUBE_ROW + 1) * TILE - PHYSICS.hitboxH;
  const tubeX = TUBE_COL * TILE + (TILE - PHYSICS.hitboxW) / 2;
  const topY = L.aboveY;

  let phase: L3Phase = 'intro';
  let ticks = 0;
  let phaseT = 0;
  let pip: PipState = createPip(spawn.col, spawn.row);
  let dead = 0;
  let aid = false;
  let hudVisible = true;
  let lightOn = false;
  /** Light time in half-ticks of 1/120 s (so that the aid, 50% speed, stays exact). */
  let lightN = 0;
  let king: { x: number; alpha: number; talking: boolean } | null = null;
  let gateLift = 0;
  let keypad = false;
  let face = false;
  let scroll = false;
  let tubeSeen = false;
  let noteShown = false;
  let needSave = generated;
  let completed = false;
  /** Bubbles waiting to be shown one after the other, and the ticks left of the one on screen. */
  let seq: { key: TextKey; at: 'pip' | 'top' }[] = [];
  let seqLeft = 0;
  let seqEnd: (() => void) | null = null;
  let prompt = false;

  const lightT = (): number => lightN / 120;
  const halfWidth = (): number => (aid ? L.light.aidHalf : L.light.half);
  const checkpointNow = (): string | null =>
    phase === 'title' || phase === 'climb'
      ? 'title'
      : phase === 'exit' || phase === 'done'
        ? 'gate'
        : opts.checkpoint;
  const stateNow = (gateOpen: boolean): Record<string, unknown> => ({ code, gateOpen });

  const bubbleEvent = (key: TextKey, at: 'pip' | 'top'): LevelEvent => ({
    t: 'bubble',
    key,
    ticks: opts.bubbleTicks(key),
    ...(at === 'pip' ? { at: 'pip' as const } : {}),
  });

  function startSequence(items: { key: TextKey; at: 'pip' | 'top' }[], end: (() => void) | null): void {
    seq = items;
    seqLeft = 0;
    seqEnd = end;
  }

  function sequenceTick(out: LevelEvent[]): void {
    if (seqLeft > 0) seqLeft--;
    if (seqLeft > 0) return;
    const next = seq.shift();
    if (next) {
      out.push(bubbleEvent(next.key, next.at));
      seqLeft = Math.max(1, opts.bubbleTicks(next.key));
      if (next.key === 'l03.coins.01') hudVisible = false;
    } else if (seqEnd) {
      const end = seqEnd;
      seqEnd = null;
      end();
    }
  }

  function enterTitle(out: LevelEvent[]): void {
    phase = 'title';
    phaseT = 0;
    pip = { ...pip, x: tubeX, y: topY, vx: 0, vy: 0, grounded: false };
    face = true;
    scroll = true;
    keypad = true;
    lightOn = false;
    hudVisible = false;
    startSequence(
      TITLE_SEQUENCE.map((key) => ({ key, at: 'top' as const })),
      null,
    );
    out.push({ t: 'hint-step', id: 'title' });
  }

  function enterExit(out: LevelEvent[], announce: boolean): void {
    phase = 'exit';
    phaseT = 0;
    gateSolid = false;
    gateLift = 1;
    scroll = false;
    keypad = false;
    face = true;
    lightOn = false;
    hudVisible = false;
    pip = createPip(TUBE_COL, TUBE_ROW);
    if (announce) out.push({ t: 'say', key: 'l03.right.02' });
    out.push({ t: 'hint-step', id: 'exit' });
  }

  const resumeGate = opts.checkpoint === 'gate' || saved.gateOpen;
  const resumeTitle = !resumeGate && opts.checkpoint === 'title';
  let resumed: L3Phase | null = null;
  if (resumeGate) resumed = 'exit';
  else if (resumeTitle) resumed = 'title';

  function startKing(out: LevelEvent[]): void {
    phase = 'king';
    phaseT = 0;
    king = { x: KING.col * TILE + TILE / 2 - 12, alpha: 1, talking: false };
    out.push({ t: 'dialogue', keys: KING_LINES });
  }

  function die(out: LevelEvent[]): void {
    dead = L.deathTicks;
    const key = SPOT_KEYS[spotRng.int(SPOT_KEYS.length)] ?? 'l03.spot.1';
    out.push(bubbleEvent(key, 'top'), { t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
  }

  /** Interactions of the canvas: the note and the keypad. */
  function interactions(input: InputState, out: LevelEvent[]): void {
    if (inCell(pip, NOTE)) {
      if (!noteShown) {
        noteShown = true;
        out.push({ t: 'note', id: 'n1' });
      } else if (input.pressed(Action.Interact)) out.push({ t: 'note', id: 'n1' });
    }
    if (phase !== 'exit' && inCell(pip, KEYPAD) && input.pressed(Action.Interact)) {
      out.push({ t: 'sfx', key: 'sfx.beep.bad' }, { t: 'say', key: 'ui.keypad.wrong' });
    }
  }

  function canvasTick(input: InputState, out: LevelEvent[]): void {
    if (phase === 'intro' && ticks === L.bannerTicks && opts.checkpoint === null) {
      startSequence(
        [
          { key: 'l03.intro.01', at: 'pip' },
          { key: 'l03.coins.01', at: 'pip' },
        ],
        () => {
          const e: LevelEvent[] = [];
          startKing(e);
          pendingOut.push(...e);
        },
      );
    }
    if (phase === 'sneak' && pip.grounded && colOf(centreX(pip)) === TUBE_COL) {
      if (input.pressed(Action.Jump) || input.pressed(Action.Interact)) {
        phase = 'climb';
        phaseT = 0;
        lightOn = false;
        face = true;
        pip = { ...pip, x: tubeX, vx: 0, vy: 0 };
        out.push(
          { t: 'sfx', key: 'sfx.whoosh' },
          { t: 'console', key: 'console.l03' },
          { t: 'save', checkpoint: 'title', levelState: stateNow(false) },
          { t: 'hint-step', id: null },
        );
        return;
      }
    }
    const step = stepPip(pip, input, world);
    pip = step.state;
    if (step.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    interactions(input, out);
    if (phase === 'exit' && inCell(pip, DOOR) && input.pressed(Action.Interact) && !completed) {
      completed = true;
      phase = 'done';
      out.push({ t: 'complete' });
      return;
    }
    if (phase === 'sneak') {
      const onT = onTube(pip);
      prompt = onT;
      if (onT && !tubeSeen) {
        tubeSeen = true;
        out.push({ t: 'say', key: 'l03.tube.01' });
      }
    } else prompt = false;
  }

  /** Events of a sequence end, delivered with the next tick. */
  const pendingOut: LevelEvent[] = [];

  function sneakLightTick(out: LevelEvent[]): void {
    lightN += aid ? 1 : 2;
    if (dead === 0 && isSeen(pip, lightX(lightT()), halfWidth() + L.light.margin)) die(out);
  }

  function leaveTick(out: LevelEvent[]): void {
    phaseT++;
    if (king) {
      king = { ...king, x: king.x + L.kingSpeed, alpha: Math.max(0, 1 - phaseT / L.kingLeaveTicks) };
    }
    if (phaseT >= L.kingLeaveTicks) {
      king = null;
      phase = 'sneak';
      phaseT = 0;
      lightOn = true;
      lightN = 0;
      out.push({ t: 'say', key: 'l03.light.01' }, { t: 'hint-step', id: 'sneak' });
    }
  }

  function climbTick(): void {
    phaseT++;
    const k = Math.min(1, phaseT / L.climbTicks);
    pip = { ...pip, y: floorY + (topY - floorY) * k };
    if (phaseT >= L.climbTicks) {
      const out: LevelEvent[] = [];
      enterTitle(out);
      pendingOut.push(...out);
    }
  }

  function openingTick(out: LevelEvent[]): void {
    phaseT++;
    if (phaseT === L.keypadHoldTicks) {
      keypad = false;
      gateSolid = false;
      out.push({ t: 'sfx', key: 'sfx.door' });
    }
    if (phaseT >= L.keypadHoldTicks) gateLift = Math.min(1, (phaseT - L.keypadHoldTicks) / L.gateTicks);
    if (phaseT >= L.keypadHoldTicks + L.gateTicks) {
      phase = 'descend';
      phaseT = 0;
      scroll = false;
    }
  }

  function descendTick(out: LevelEvent[]): void {
    phaseT++;
    const k = Math.min(1, phaseT / L.descendTicks);
    pip = { ...pip, y: topY + (floorY - topY) * k };
    if (phaseT >= L.descendTicks) enterExit(out, true);
  }

  if (resumed === 'exit') {
    const e: LevelEvent[] = [];
    enterExit(e, false);
    pendingOut.push(...e);
  } else if (resumed === 'title') {
    const e: LevelEvent[] = [];
    enterTitle(e);
    pendingOut.push(...e);
  }

  const where = (): 'canvas' | 'title' => {
    if (phase === 'title' || phase === 'opening') return 'title';
    return 'canvas';
  };

  return {
    world,
    pip: () => pip,
    tick(input) {
      const out: LevelEvent[] = [...pendingOut.splice(0)];
      ticks++;
      if (needSave) {
        needSave = false;
        out.push({ t: 'save', checkpoint: checkpointNow(), levelState: stateNow(resumeGate) });
      }
      if (phase === 'intro' || phase === 'leave' || phase === 'sneak' || phase === 'exit') {
        if (dead > 0) {
          dead--;
          if (dead === 0) pip = createPip(spawn.col, spawn.row);
        } else canvasTick(input, out);
      }
      if (phase === 'sneak') sneakLightTick(out);
      switch (phase) {
        case 'intro':
        case 'title':
          sequenceTick(out);
          break;
        case 'leave':
          leaveTick(out);
          break;
        case 'climb':
          climbTick();
          break;
        case 'opening':
          openingTick(out);
          break;
        case 'descend':
          descendTick(out);
          break;
        default:
          break;
      }
      out.push(...pendingOut.splice(0));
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
        dead: dead > 0,
        pipInCanvas: where() === 'canvas' && dead === 0,
        hudJitter: 0,
        hudVisible,
        level3: {
          light: { x: lightX(lightT()), halfWidth: halfWidth(), on: lightOn },
          king: king
            ? { x: king.x, y: (KING.row + 1) * TILE, alpha: king.alpha, talking: king.talking }
            : null,
          gateLift,
          tubePrompt: prompt && phase === 'sneak',
        },
        level4: null,
        level5: null,
        level6: null,
        level7: null,
      };
    },
    dialogueDone() {
      if (phase === 'king') {
        phase = 'leave';
        phaseT = 0;
        if (king) king = { ...king, talking: false };
      }
      return [];
    },
    dialogueLine(key) {
      if (phase === 'king' && king) king = { ...king, talking: SPEAKER[key] === 'bullone' };
      return [];
    },
    nameChosen: () => [],
    setAid(on) {
      aid = on;
    },
    page: () => null,
    linkClicked: () => [],
    where,
    titleView(): TitleView {
      const inTitle = phase === 'title' || phase === 'opening';
      return {
        scroll,
        code,
        keypad,
        mirror: (aid && inTitle) || (L.mirrorAlways && inTitle),
        face,
        scrollKey: 'titolo.l03.scroll',
      };
    },
    setWindow: () => [],
    setVirtualWidth: () => [],
    alertButton: () => [],
    keypadSubmit(digits) {
      if (phase !== 'title') return [];
      if (digits === code) {
        phase = 'opening';
        phaseT = 0;
        startSequence([], null);
        seqLeft = 0;
        return [
          { t: 'sfx', key: 'sfx.beep.ok' },
          { t: 'keypad', result: 'right' },
          bubbleEvent('l03.right.01', 'top'),
          { t: 'save', checkpoint: 'gate', levelState: stateNow(true) },
        ];
      }
      return [
        { t: 'keypad', result: 'wrong' },
        bubbleEvent('l03.wrong.01', 'top'),
        { t: 'sfx', key: 'sfx.beep.bad' },
      ];
    },
    entity(name) {
      switch (name) {
        case 'light':
          return {
            x: lightX(lightT()),
            dir: lightDir(lightT()),
            t: lightT(),
            halfWidth: halfWidth(),
            on: lightOn,
          };
        case 'gate':
          return { open: gateLift >= 1, lift: gateLift, solid: gateSolid, col: GATE.col };
        case 'king':
          return { visible: king !== null, x: king?.x ?? 0, y: (KING.row + 1) * TILE };
        case 'keypad':
          return { open: keypad };
        case 'door':
          return { col: DOOR.col, row: DOOR.row };
        default:
          return null;
      }
    },
    phase: () => phase,
    code: () => code,
  };
}
