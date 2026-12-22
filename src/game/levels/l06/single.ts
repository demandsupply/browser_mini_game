/**
 * Level 6, single-tab fallback (GDD 8.6): the two halves joined in one 64 x 18 level.
 * "Not looking" is simulated by holding C: while the eyes are closed the gate and the bridge move.
 */
import { LEVEL6, PHYSICS, TILE } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type CollisionWorld } from '../../../core/physics/collide';
import type { TextKey } from '../../../i18n/keys';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Level6View } from '../../room';
import {
  DOOR_CELL,
  FLOOR_ROW,
  GATE_COL,
  L06_MAP_A,
  L06_MAP_B,
  NOTE_CELL,
  PASS_ROW0,
  SIGN_A,
  SIGN_B,
} from './data';
import { validateL6State, type L6Phase, type L6Step, type Level6 } from './logic';

export interface Level6SingleOptions {
  /** Saved checkpoint: `null`, `gate` or `b`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
}

/** Offset of the B half in the joined map. */
const HALF = 32;
/** The 64-column map: `>` and `<` become free passage (GDD 8.6 fallback). */
export const L06_MAP_SINGLE: readonly string[] = L06_MAP_A.map((a, row) => {
  const b = L06_MAP_B[row] ?? '';
  return a.replace(/>/g, '.') + b.replace(/</g, '.');
});

const hw = PHYSICS.hitboxW;
const hh = PHYSICS.hitboxH;
const NO_INPUT = makeInput(0, 0);
const L = LEVEL6;
const GATE_SECS = L.gateTicks / 60;
const BRIDGE_SECS = L.bridgeTicks / 60;
const BRIDGE_COL0 = HALF + 10;
const DOOR_COL = HALF + DOOR_CELL.col;
const SIGN_B_COL = HALF + SIGN_B.col;
const WORLD_W = L.single.cols * TILE;

export function createLevel6Single(opts: Level6SingleOptions): Level6 {
  const map = parseMap(L06_MAP_SINGLE);
  const saved = validateL6State(opts.levelState, opts.checkpoint);
  let gateTicks = saved.gateOpen * 60;
  let bridgeTicks = saved.bridgeOut * 60;
  let pipInB = saved.pipIn === 'B';
  let phase: L6Phase = pipInB ? 'play' : 'banner';
  let resumePhase: L6Phase = 'play';
  let bannerT = 0;
  let dark = 0;
  let dead = 0;
  let ticks = 0;
  let helpShown = false;
  let signA = true;
  let signB = true;
  let noteShown = false;
  let gate01Shown = false;
  let gateDialogueShown = false;
  let arriveShown = false;
  let kingShown = false;
  let completedDialogue = false;
  let lastStep: L6Step | undefined;
  let lastFloors = { g: 0, b: 0 };
  const pending: LevelEvent[] = [];

  const arrival = (): PipState => {
    if (pipInB) return { ...createPip(HALF, FLOOR_ROW), x: HALF * TILE, y: FLOOR_ROW * TILE + 1 };
    const sp = map.find('P')[0] ?? { col: 2, row: FLOOR_ROW };
    return createPip(sp.col, sp.row);
  };
  let pip: PipState = arrival();

  const gateLift = (): number => Math.min(L.gateTiles, (gateTicks / L.gateTicks) * L.gateTiles);
  const gateOpen = (): boolean => gateTicks >= L.gateTicks;
  const bridgeTiles = (): number =>
    Math.min(L.bridgeTiles, Math.floor((bridgeTicks * L.bridgeTiles) / L.bridgeTicks));
  const bridgeFull = (): boolean => bridgeTicks >= L.bridgeTicks;

  const world: CollisionWorld = createWorld(map, {
    isSolid: (ch, col) => ch === '#' || (ch === 'b' && col - BRIDGE_COL0 < bridgeTiles()),
    solidRects: () => [
      { x: GATE_COL * TILE, y: PASS_ROW0 * TILE - Math.round(gateLift() * TILE), w: TILE, h: 4 * TILE },
    ],
  });

  const push = (...e: LevelEvent[]): void => {
    pending.push(...e);
  };
  const say = (key: TextKey): void => {
    push({ t: 'say', key });
  };
  const dialogue = (keys: readonly TextKey[]): void => {
    resumePhase = phase;
    phase = 'dialogue';
    push({ t: 'dialogue', keys });
  };
  const centreX = (): number => pip.x + hw / 2;

  const floors = (): { g: number; b: number } => ({
    g: gateOpen() ? GATE_SECS : Math.floor(gateTicks / 60),
    b: bridgeFull() ? BRIDGE_SECS : Math.floor(bridgeTicks / 60),
  });
  const saveNow = (): void => {
    const f = floors();
    push({
      t: 'save',
      checkpoint: pipInB ? 'b' : gateOpen() ? 'gate' : null,
      levelState: { gateOpen: f.g, bridgeOut: f.b, pipIn: pipInB ? 'B' : 'A', single: true },
    });
  };
  const checkProgress = (): void => {
    const f = floors();
    if (f.g === lastFloors.g && f.b === lastFloors.b) return;
    lastFloors = f;
    saveNow();
  };
  lastFloors = floors();

  const overlapsCell = (cell: { col: number; row: number }): boolean =>
    pip.x < (cell.col + 1) * TILE &&
    pip.x + hw > cell.col * TILE &&
    pip.y < (cell.row + 1) * TILE &&
    pip.y + hh > cell.row * TILE;

  function signs(): void {
    const near = (col: number): number => Math.abs(centreX() - (col * TILE + TILE / 2));
    const a = near(SIGN_A.col);
    if (signA && a <= L.signPx) {
      signA = false;
      say('l06.sign.a');
    } else if (!signA && a > 2 * L.signPx) signA = true;
    const b = near(SIGN_B_COL);
    if (signB && b <= L.signPx) {
      signB = false;
      say('l06.sign.b');
    } else if (!signB && b > 2 * L.signPx) signB = true;
  }

  function playTick(input: InputState): void {
    const res = stepPip(pip, input, world);
    pip = res.state;
    if (res.events.jumped) push({ t: 'sfx', key: 'sfx.jump' });
    if (hasFallenOut(pip, world)) {
      dead = L.deathTicks;
      push({ t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
      return;
    }
    signs();
    const inB = centreX() >= HALF * TILE;
    if (inB !== pipInB && inB) {
      pipInB = true;
      saveNow();
    }
    if (
      !gate01Shown &&
      !gateOpen() &&
      GATE_COL * TILE - (pip.x + hw) <= L.nearGateTiles * TILE &&
      pip.x < GATE_COL * TILE
    ) {
      gate01Shown = true;
      say('l06.gate.01');
    }
    if (overlapsCell(NOTE_CELL)) {
      if (!noteShown) {
        noteShown = true;
        push({ t: 'note', id: 'n4' });
      } else if (input.pressed(Action.Interact)) push({ t: 'note', id: 'n4' });
    }
    if (!gateDialogueShown && gateLift() >= 1) {
      gateDialogueShown = true;
      dialogue(['l06.gate.02', 'l06.gate.03']);
      return;
    }
    if (inB && !arriveShown) {
      arriveShown = true;
      dialogue(['l06.b.arrive.01', 'l06.b.bridge.01']);
      return;
    }
    if (inB && !kingShown && bridgeFull()) {
      kingShown = true;
      dialogue(['l06.king.01', 'l06.king.02', 'l06.king.03']);
      return;
    }
    const doorX = DOOR_COL * TILE + TILE / 2;
    if (pip.grounded && Math.abs(centreX() - doorX) <= L.reachPx && input.pressed(Action.Interact)) {
      phase = 'done';
      completedDialogue = true;
      push({ t: 'sfx', key: 'sfx.door' }, { t: 'hint-step', id: null });
      push({ t: 'dialogue', keys: ['l06.done.01'] });
    }
  }

  const currentStep = (): L6Step => {
    if (phase === 'done') return null;
    if (!gateOpen()) return 'gate';
    if (pipInB && !bridgeFull()) return 'bridge';
    return null;
  };

  const fade = L.single.fadeTicks;
  const room: Level6 = {
    world,
    pip: () => pip,
    tick(input) {
      ticks++;
      const eyes = input.down(Action.Eyes) && phase !== 'dialogue' && phase !== 'done';
      dark = eyes ? Math.min(fade, dark + 1) : Math.max(0, dark - 1);
      if (eyes) {
        if (!helpShown) {
          helpShown = true;
          say('l06.single.help');
        }
        gateTicks = Math.min(L.gateTicks, gateTicks + 1);
        bridgeTicks = Math.min(L.bridgeTicks, bridgeTicks + 1);
        checkProgress();
      }
      if (dead > 0) {
        dead--;
        if (dead === 0) {
          pipInB = true;
          pip = arrival();
        }
      } else if (phase === 'banner') {
        pip = stepPip(pip, NO_INPUT, world).state;
        bannerT++;
        if (bannerT >= L.bannerTicks) {
          phase = 'play';
          if (opts.checkpoint === null) say('l06.intro.01');
        }
      } else if (phase === 'play') {
        // Pip does not move while the eyes are closed.
        if (eyes) pip = stepPip(pip, NO_INPUT, world).state;
        else playTick(input);
      } else pip = stepPip(pip, NO_INPUT, world).state;
      const step = currentStep();
      if (step !== lastStep) {
        lastStep = step;
        push({ t: 'hint-step', id: step });
      }
      return pending.splice(0);
    },
    view(): LevelView {
      const l6: Level6View = {
        role: 'A',
        status: phase === 'done' ? 'done' : 'active',
        pipHere: dead === 0,
        peer: 'none',
        gate: { lift: gateLift(), open: gateOpen() },
        bridge: { tiles: bridgeTiles(), full: bridgeFull() },
        statues: [],
        linkVisible: false,
        leftShown: false,
        empty: false,
        singleOffered: false,
        door: { x: DOOR_COL * TILE + TILE / 2 },
        single: true,
        darkness: (dark / fade) * L.single.darkAlpha,
        gateCol: GATE_COL,
        bridgeCol0: BRIDGE_COL0,
      };
      const cx = pip.x + hw / 2;
      return {
        map,
        usedBlocks: new Set(),
        coinCells: [],
        blobbi: [],
        checkpoints: [],
        flag: null,
        cameraX: Math.max(0, Math.min(WORLD_W - 512, cx - 256)),
        coins: 0,
        pose: 'normal',
        clearTicks: null,
        dead: dead > 0,
        pipInCanvas: dead === 0,
        hudJitter: 0,
        hudVisible: false,
        level3: null,
        level4: null,
        level5: null,
        level6: l6,
        level7: null,
      };
    },
    dialogueDone() {
      if (phase === 'done' && completedDialogue) {
        completedDialogue = false;
        return [{ t: 'complete' }];
      }
      if (phase === 'dialogue') phase = resumePhase === 'dialogue' ? 'play' : resumePhase;
      return [];
    },
    dialogueLine: () => [],
    nameChosen: () => [],
    setAid() {
      /* No aid in the fallback itself. */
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
        case 'gate':
          return { lift: gateLift(), open: gateOpen(), ticks: gateTicks };
        case 'bridge':
          return { tiles: bridgeTiles(), full: bridgeFull(), ticks: bridgeTicks, armed: true };
        case 'level6':
          return {
            role: 'A',
            single: true,
            phase,
            status: 'active',
            pipIn: pipInB ? 'B' : 'A',
            pipHere: dead === 0,
            peer: 'none',
            step: lastStep ?? null,
            ticks,
          };
        default:
          return null;
      }
    },
    phase: () => phase,
    step: () => currentStep(),
    dispose() {
      pending.length = 0;
    },
  };
  return room;
}
