/** Level 5, "Non ricaricare" (GDD 8.5): the bridge, the key saved at once, the fake alert and the reload. Pure logic. */
import { LEVEL5, PHYSICS, TILE } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld } from '../../../core/physics/collide';
import type { TextKey } from '../../../i18n/keys';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Room } from '../../room';
import { BRIDGE, BRIDGE_LEN, CP_COL, L05_MAP } from './data';

export type L5Phase = 'blackout' | 'intro' | 'play' | 'collapse' | 'alert' | 'stuck' | 'end' | 'done';
export type L5Mode = 'fresh' | 'early' | 'back' | 'quiet';

export interface Level5Options {
  /** Saved checkpoint: `null` (start) or `key`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  /** How the room was born: from a new page load (or a simulated reload), and with the black flicker. */
  start: { loaded: boolean; flicker: boolean };
  /** The reload is simulated (no `localStorage`, or the GDD fallback). */
  simulated: boolean;
  /** Lifetime in ticks of a bubble (GDD 6.2); the application computes it so the logic stays pure. */
  bubbleTicks?(key: TextKey): number;
}

export interface Level5 extends Room {
  phase(): L5Phase;
  mode(): L5Mode;
}

/** Validates the saved level state; `checkpoint === 'key'` implies the key. */
export function validateL5State(
  raw: unknown,
  checkpoint: string | null,
): { hasKey: boolean; backShown: boolean } {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const hasKey = r.hasKey === true || checkpoint === 'key';
  return { hasKey, backShown: r.backShown === true && hasKey };
}

const NO_INPUT = makeInput(0, 0);
const BACK_KEYS: readonly TextKey[] = ['l05.back.01', 'l05.back.02', 'l05.back.03', 'l05.back.04'];
const STUCK_KEYS: readonly TextKey[] = ['l05.stuck.02', 'l05.stuck.03', 'l05.stuck.04'];
const DOOR_LEFT_EDGE = 4 * TILE;
const NOTE_CELL = { col: 17, row: 10 } as const;
const KEY_CELL = { col: 29, row: 14 } as const;
const SIGN_CELL = { col: 10, row: 14 } as const;
const LAST_BRICK_AT = BRIDGE_LEN * LEVEL5.brickEvery;
const hw = PHYSICS.hitboxW;
const hh = PHYSICS.hitboxH;

export function createLevel5(opts: Level5Options): Level5 {
  const L = LEVEL5;
  const map = parseMap(L05_MAP);
  /** Ticks since the fall of each brick (columns 12 to 25), or `null` while it is in place. */
  const bricks: (number | null)[] = Array.from({ length: BRIDGE_LEN }, () => null);
  let doorClosed = true;
  const world = createWorld(map, {
    isSolid: (ch, col) =>
      ch === '#' || (ch === 'x' && bricks[col - BRIDGE.col0] === null) || (ch === 'L' && doorClosed),
  });
  const spawn = map.find('P')[0] ?? { col: 8, row: 14 };
  const saved = validateL5State(opts.levelState, opts.checkpoint);
  const mode: L5Mode = saved.hasKey
    ? saved.backShown
      ? 'quiet'
      : 'back'
    : opts.start.loaded
      ? 'early'
      : 'fresh';

  let phase: L5Phase = opts.start.flicker ? 'blackout' : 'intro';
  let phaseT = 0;
  let ticks = 0;
  let pip: PipState = createPip(spawn.col, spawn.row);
  let dead = 0;
  let hasKey = saved.hasKey;
  let backShown = saved.backShown;
  let cpActive = false;
  let aid = false;
  let alert: { reload: boolean } | null = null;
  let stuckShown = false;
  let aidShown = false;
  let waitBack = false;
  let stuckDialogue = false;
  let collapseT = 0;
  let signArmed = true;
  let doorArmed = true;
  let noteShown = false;
  let completed = false;

  const centreX = (): number => pip.x + hw / 2;
  const respawn = (): PipState => (cpActive ? createPip(CP_COL, 14) : createPip(spawn.col, spawn.row));
  const overlapsCell = (cell: { col: number; row: number }): boolean =>
    pip.x < (cell.col + 1) * TILE &&
    pip.x + hw > cell.col * TILE &&
    pip.y < (cell.row + 1) * TILE &&
    pip.y + hh > cell.row * TILE;

  /** Physics with respawn; false while Pip is dead. */
  function move(input: InputState, out: LevelEvent[]): boolean {
    if (dead > 0) {
      dead--;
      if (dead === 0) pip = respawn();
      return false;
    }
    const res = stepPip(pip, input, world);
    pip = res.state;
    if (res.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    if (hasFallenOut(pip, world)) {
      dead = L.deathTicks;
      out.push({ t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
      return false;
    }
    if (!cpActive && Math.floor(centreX() / TILE) === CP_COL) {
      cpActive = true;
      out.push({ t: 'sfx', key: 'sfx.ui' });
    }
    return true;
  }

  function openAlert(): void {
    phase = 'alert';
    alert = { reload: opts.simulated || aid };
    if (alert.reload) aidShown = true;
  }

  function playTick(input: InputState, out: LevelEvent[]): void {
    if (!move(input, out)) return;
    const cx = centreX();
    const signX = SIGN_CELL.col * TILE + TILE / 2;
    const dist = Math.abs(cx - signX);
    if (signArmed && dist <= L.signPx) {
      signArmed = false;
      out.push({ t: 'say', key: 'l05.sign' });
    } else if (!signArmed && dist > 2 * L.signPx) signArmed = true;

    if (overlapsCell(NOTE_CELL)) {
      if (!noteShown) {
        noteShown = true;
        out.push({ t: 'note', id: 'n3' });
      } else if (input.pressed(Action.Interact)) out.push({ t: 'note', id: 'n3' });
    }

    const left = pip.x;
    if (!hasKey) {
      const contact = pip.grounded && left <= DOOR_LEFT_EDGE + 1;
      const near = left <= DOOR_LEFT_EDGE + L.reachPx && input.pressed(Action.Interact);
      if (doorArmed && (contact || near)) {
        doorArmed = false;
        out.push({ t: 'say', key: 'l05.door.01' }, { t: 'sfx', key: 'sfx.locked' });
      } else if (!doorArmed && left >= DOOR_LEFT_EDGE + 16) doorArmed = true;
    } else if (pip.grounded && left <= DOOR_LEFT_EDGE + L.reachPx && input.pressed(Action.Interact)) {
      phase = 'end';
      doorClosed = false;
      out.push(
        { t: 'sfx', key: 'sfx.door' },
        { t: 'hint-step', id: null },
        { t: 'dialogue', keys: ['l05.door.02'] },
      );
      return;
    }

    if (!hasKey && overlapsCell(KEY_CELL)) {
      hasKey = true;
      phase = 'collapse';
      collapseT = 0;
      out.push(
        { t: 'save', checkpoint: 'key', levelState: { hasKey: true, backShown: false } },
        { t: 'sfx', key: 'sfx.key' },
        { t: 'say', key: 'l05.key.01' },
        { t: 'hint-step', id: 'stuck' },
      );
    }
  }

  function collapseTick(input: InputState, out: LevelEvent[]): void {
    collapseT++;
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      if (b !== null && b !== undefined) bricks[i] = b + 1;
    }
    if (collapseT % L.brickEvery === 0 && collapseT <= LAST_BRICK_AT) {
      const k = collapseT / L.brickEvery;
      bricks[BRIDGE.col1 - k + 1 - BRIDGE.col0] = 0;
      out.push({ t: 'sfx', key: 'sfx.collapse' });
    }
    if (collapseT === L.collapse01At) out.push({ t: 'say', key: 'l05.collapse.01' });
    if (collapseT === L.collapse02At) out.push({ t: 'say', key: 'l05.collapse.02' });
    move(stuckDialogue ? NO_INPUT : input, out);
    if (collapseT === LAST_BRICK_AT + L.stuckDelay && !stuckDialogue) {
      stuckDialogue = true;
      out.push({ t: 'dialogue', keys: ['l05.stuck.01'] });
    }
  }

  function introTick(out: LevelEvent[]): void {
    phaseT++;
    pip = stepPip(pip, NO_INPUT, world).state;
    if (phaseT !== L.bannerTicks) return;
    if (mode === 'back') {
      backShown = true;
      waitBack = true;
      out.push(
        { t: 'save', checkpoint: 'key', levelState: { hasKey: true, backShown: true } },
        { t: 'dialogue', keys: BACK_KEYS },
      );
      return;
    }
    phase = 'play';
    if (mode === 'fresh') out.push({ t: 'say', key: 'l05.intro.01' });
    else if (mode === 'early') out.push({ t: 'say', key: 'l05.early.01' });
  }

  const keyView = (): { state: 'ground' | 'carried'; x: number; y: number } => {
    if (!hasKey)
      return { state: 'ground', x: KEY_CELL.col * TILE + TILE / 2, y: KEY_CELL.row * TILE + TILE / 2 };
    const bob = Math.round(L.keyBob.amp * Math.sin((2 * Math.PI * ticks) / L.keyBob.period));
    return { state: 'carried', x: pip.x + hw / 2, y: pip.y - 12 + bob };
  };

  const room: Level5 = {
    world,
    pip: () => pip,
    tick(input) {
      const out: LevelEvent[] = [];
      ticks++;
      if (phase === 'blackout') {
        if (phaseT < L.flickerTicks) {
          phaseT++;
          return out;
        }
        phase = 'intro';
        phaseT = 0;
      }
      switch (phase) {
        case 'intro':
          if (waitBack) pip = stepPip(pip, NO_INPUT, world).state;
          else introTick(out);
          break;
        case 'play':
          playTick(input, out);
          break;
        case 'collapse':
          collapseTick(input, out);
          break;
        case 'stuck':
          move(input, out);
          if (aid && !aidShown && dead === 0) openAlert();
          break;
        default:
          // alert, end, done: Pip stands still.
          move(NO_INPUT, out);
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
        dead: dead > 0,
        pipInCanvas: dead === 0,
        hudJitter: 0,
        hudVisible: false,
        level3: null,
        level4: null,
        level6: null,
        level7: null,
        level5: {
          bricks: [...bricks],
          key: keyView(),
          doorOpen: !doorClosed,
          cp: { x: CP_COL * TILE + TILE / 2, active: cpActive },
          alert: alert ? { ...alert } : null,
          blackout: phase === 'blackout',
          mode,
        },
      };
    },
    dialogueDone() {
      if (phase === 'intro' && waitBack) {
        waitBack = false;
        phase = 'play';
        return [{ t: 'hint-step', id: 'door' }];
      }
      if (phase === 'collapse' && stuckDialogue) {
        openAlert();
        return [];
      }
      if (phase === 'end' && !completed) {
        completed = true;
        phase = 'done';
        return [{ t: 'complete' }];
      }
      return [];
    },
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
    alertButton(b) {
      if (phase !== 'alert' || alert === null) return [];
      if (b === 'reload') {
        return alert.reload ? [{ t: 'reload', mode: opts.simulated ? 'simulated' : 'real' }] : [];
      }
      alert = null;
      phase = 'stuck';
      if (stuckShown) return [];
      stuckShown = true;
      return [{ t: 'dialogue', keys: STUCK_KEYS }];
    },
    entity(name) {
      switch (name) {
        case 'key':
          return { ...keyView() };
        case 'bridge':
          return { fallen: bricks.filter((b) => b !== null).length, bricks: [...bricks] };
        case 'alert':
          return { open: alert !== null, reload: alert?.reload ?? false };
        case 'door':
          return { x: DOOR_LEFT_EDGE - TILE, open: !doorClosed };
        case 'cp':
          return { x: CP_COL * TILE + TILE / 2, active: cpActive };
        case 'level5':
          return { phase, mode, hasKey, backShown };
        default:
          return null;
      }
    },
    phase: () => phase,
    mode: () => mode,
  };
  return room;
}
