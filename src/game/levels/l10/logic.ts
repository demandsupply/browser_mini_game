/** Level 10, "Esci" (GDD 8.10): the white room, the goodbye, the arming of the ending and the waiting. Pure logic. */
import { LEVEL10 } from '../../../config';
import { makeInput, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type Rect } from '../../../core/physics/collide';
import type { TextKey } from '../../../i18n/keys';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Room } from '../../room';
import {
  ARM_LINE,
  EARLY_KEYS,
  LOOK_LINE,
  L10_MAP,
  MAIN_KEYS,
  RELOADED_KEYS,
  RESUME_KEYS,
  WAIT_KEYS,
} from './data';

export type L10Phase = 'fall' | 'settle' | 'talk' | 'wave' | 'wait';
export type L10Mode = 'fresh' | 'early' | 'resume' | 'reloaded' | 'quiet';
export type L10Pose = 'normal' | 'look' | 'wave';

export interface Level10Options {
  /** Saved checkpoint: `null` (start) or `armed`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  /** The room was born from a new page load (same notion as level 5). */
  start: { loaded: boolean };
}

export interface Level10 extends Room {
  phase(): L10Phase;
  mode(): L10Mode;
}

/** Validates the saved level state. */
export function validateL10State(raw: unknown): { talk: boolean } {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return { talk: r.talk === true };
}

const NO_INPUT = makeInput(0, 0);

export function createLevel10(opts: Level10Options): Level10 {
  const L = LEVEL10;
  const map = parseMap(L10_MAP);
  const walls: readonly Rect[] = [
    { x: 0, y: L.wallTop, w: L.wallLeft, h: L.floorY - L.wallTop },
    { x: L.wallRight, y: L.wallTop, w: L.wallLeft, h: L.floorY - L.wallTop },
  ];
  const world = createWorld(map, { solidRects: () => walls });
  const spawn = map.find('P')[0] ?? { col: 16, row: 14 };
  const armed = opts.checkpoint === 'armed';
  const talked = validateL10State(opts.levelState).talk;
  const mode: L10Mode = armed
    ? opts.start.loaded
      ? 'reloaded'
      : 'quiet'
    : talked
      ? opts.start.loaded
        ? 'early'
        : 'resume'
      : 'fresh';

  const grounded = createPip(spawn.col, spawn.row);
  let pip: PipState =
    mode === 'fresh' || mode === 'early' || mode === 'resume'
      ? { ...grounded, y: L.spawnY, grounded: false, coyote: 0 }
      : grounded;
  let phase: L10Phase = mode === 'quiet' ? 'wait' : pip.grounded ? 'settle' : 'fall';
  let pose: L10Pose = 'normal';
  let phaseT = 0;
  let waveT = 0;
  let waitT = 0;
  let waitIndex = 0;
  let first = true;
  let armedNow = false;

  const dialogueKeys = (): readonly TextKey[] => {
    switch (mode) {
      case 'early':
        return EARLY_KEYS;
      case 'resume':
        return RESUME_KEYS;
      case 'reloaded':
        return RELOADED_KEYS;
      default:
        return MAIN_KEYS;
    }
  };

  const room: Level10 = {
    world,
    pip: () => pip,
    tick(input: InputState) {
      const out: LevelEvent[] = [];
      if (first) {
        first = false;
        if (mode === 'reloaded' || mode === 'quiet') out.push({ t: 'hint-step', id: 'close' });
      }
      const free = phase === 'wave' || phase === 'wait';
      const res = stepPip(pip, free ? input : NO_INPUT, world);
      pip = res.state;
      if (free && res.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });

      switch (phase) {
        case 'fall':
          if (pip.grounded) {
            phase = 'settle';
            phaseT = 0;
          }
          break;
        case 'settle':
          phaseT++;
          if (phaseT >= L.talkDelayTicks) {
            phase = 'talk';
            if (mode !== 'reloaded') {
              out.push({ t: 'save', checkpoint: null, levelState: { entered: true, talk: true } });
            }
            out.push({ t: 'dialogue', keys: dialogueKeys() });
          }
          break;
        case 'talk':
          break;
        case 'wave':
        case 'wait':
          waitT++;
          if (phase === 'wave') {
            waveT++;
            if (waveT >= L.waveTicks) {
              phase = 'wait';
              pose = 'normal';
            }
          }
          if (waitT % L.waitEveryTicks === 0) {
            const key = WAIT_KEYS[waitIndex % WAIT_KEYS.length];
            waitIndex++;
            if (key) out.push({ t: 'say', key });
          }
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
        pose,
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
        level10: { floorY: L.floorY },
      };
    },
    dialogueDone() {
      if (phase !== 'talk') return [];
      waitT = 0;
      if (mode === 'reloaded') {
        phase = 'wait';
      } else {
        phase = 'wave';
        waveT = 0;
        pose = 'wave';
      }
      return [];
    },
    dialogueLine(key) {
      if (phase !== 'talk' || mode === 'reloaded') return [];
      if (key === ARM_LINE) {
        pose = 'wave';
        if (armedNow) return [];
        armedNow = true;
        return [{ t: 'arm' }, { t: 'console', key: 'console.l10' }, { t: 'hint-step', id: 'close' }];
      }
      if (key === LOOK_LINE) pose = 'look';
      return [];
    },
    nameChosen: () => [],
    setAid: () => undefined,
    page: () => null,
    linkClicked: () => [],
    where: () => 'canvas',
    titleView: () => null,
    keypadSubmit: () => [],
    setWindow: () => [],
    setVirtualWidth: () => [],
    alertButton: () => [],
    entity(name) {
      return name === 'level10' ? { mode, phase, pose, waitIndex } : null;
    },
    phase: () => phase,
    mode: () => mode,
  };
  return room;
}
