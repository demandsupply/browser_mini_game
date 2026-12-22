/** Level 6, "L'altra scheda" (GDD 8.6): two tabs, shy objects, Pip crossing the edge. Pure logic over injected services. */
import { LEVEL6, PHYSICS, TILE } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import { parseMap, type TileMap } from '../../../core/map/parseMap';
import { createWorld, type CollisionWorld } from '../../../core/physics/collide';
import type { Rng } from '../../../core/rng';
import { createPair, type Pair, type PairEvent } from '../../../core/tabs/pair';
import { createUnwatched } from '../../../core/tabs/unwatched';
import { createWatch } from '../../../core/tabs/watch';
import type { TextKey } from '../../../i18n/keys';
import type { ClockService, LifecycleService, TabBus, VisibilityService } from '../../../services/types';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Level6View, Room } from '../../room';
import {
  BRIDGE_COL0,
  DOOR_CELL,
  FLOOR_ROW,
  GATE_COL,
  L06_MAP_A,
  L06_MAP_B,
  NOTE_CELL,
  PASS_COL,
  PASS_ROW0,
  PASS_ROW1,
  SIGN_A,
  SIGN_B,
  STATUES_A,
  STATUES_B,
} from './data';

export type L6Phase = 'banner' | 'play' | 'sending' | 'dialogue' | 'done' | 'doneOther' | 'moved';
export type L6Step = 'open' | 'gate' | 'bridge' | null;

export interface L6State {
  gateOpen: number;
  bridgeOut: number;
  pipIn: 'A' | 'B';
  single: boolean;
}

export interface Level6Deps {
  bus: TabBus;
  clock: ClockService;
  visibility: VisibilityService;
  lifecycle: LifecycleService;
}

export interface Level6Options {
  role: 'A' | 'B';
  /** Saved checkpoint: `null`, `gate` or `b`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  rng: Rng;
  /** `manual=1`: real time does not count, only the ticks while unwatched. */
  manual: boolean;
  deps: Level6Deps;
  /** Accepted for symmetry with other levels (bubbles are emitted as `say`). */
  bubbleTicks?(key: TextKey): number;
}

export interface Level6 extends Room {
  phase(): L6Phase;
  step(): L6Step;
  dispose(): void;
}

const GATE_SECS = LEVEL6.gateTicks / 60;
const BRIDGE_SECS = LEVEL6.bridgeTicks / 60;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates the saved level state; the checkpoint implies part of it. */
export function validateL6State(raw: unknown, checkpoint: string | null): L6State {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  let gateOpen = isNum(r.gateOpen) ? clamp(r.gateOpen, 0, GATE_SECS) : 0;
  const bridgeOut = isNum(r.bridgeOut) ? clamp(r.bridgeOut, 0, BRIDGE_SECS) : 0;
  let pipIn: 'A' | 'B' = r.pipIn === 'B' ? 'B' : 'A';
  if (checkpoint === 'gate' || checkpoint === 'b') gateOpen = GATE_SECS;
  if (checkpoint === 'b') pipIn = 'B';
  return { gateOpen, bridgeOut, pipIn, single: r.single === true };
}

const NO_INPUT = makeInput(0, 0);
const INTRO_KEY: TextKey = 'l06.intro.01';
const hw = PHYSICS.hitboxW;
const hh = PHYSICS.hitboxH;
const WALL_X = PASS_COL * TILE - hw;

export function createLevel6(opts: Level6Options): Level6 {
  const L = LEVEL6;
  const { role, deps } = opts;
  const mapRows = role === 'A' ? L06_MAP_A : L06_MAP_B;
  const map: TileMap = parseMap(mapRows);
  const saved = validateL6State(opts.levelState, opts.checkpoint);

  // Shared progress, in ticks (fractional). Only the owning tab advances its own object.
  let gateTicks = saved.gateOpen * 60;
  let bridgeTicks = saved.bridgeOut * 60;
  let armed = bridgeTicks > 0;
  let pipIn: 'A' | 'B' = saved.pipIn;
  const single = saved.single;

  let phase: L6Phase = 'play';
  let resumePhase: L6Phase = 'play';
  let status: 'active' | 'moved' | 'doneOther' | 'done' = 'active';
  let bannerT = 0;
  let ticks = 0;
  let pipHere = pipIn === role;
  let pip: PipState = arrival();
  let dead = 0;
  let forceWall = false;
  let sending = false;
  let leftShownFlag = false;
  const pending: LevelEvent[] = [];
  let lastStep: L6Step | undefined;
  let lastFloors = { g: Math.floor(gateTicks / 60), b: Math.floor(bridgeTicks / 60) };
  let period = 0;
  let completedDialogue = false;
  let completed = false;
  let signArmed = true;
  let nobArmed = true;
  let noteShown = false;
  let gate01Shown = false;
  let openedShown = false;
  let gateDialogueShown = false;
  let arriveShown = false;
  let kingShown = false;
  let returnFromProbe: (() => void) | null = null;
  let cancelAck: (() => void) | null = null;
  let disposed = false;

  const statueHomes = role === 'A' ? STATUES_A : STATUES_B;
  const statues = statueHomes.map((col) => ({ home: col, col, flip: false }));
  const rng = opts.rng.fork(`l06.statues.${role}`);

  function arrival(): PipState {
    if (role === 'A') {
      const sp = map.find('P')[0] ?? { col: 2, row: 14 };
      return createPip(sp.col, sp.row);
    }
    return { ...createPip(0, FLOOR_ROW), x: 0 };
  }

  const push = (...e: LevelEvent[]): void => {
    pending.push(...e);
  };
  const say = (key: TextKey): void => {
    push({ t: 'say', key });
  };

  // --- world -------------------------------------------------------------------------------------
  const gateLift = (): number => Math.min(L.gateTiles, (gateTicks / L.gateTicks) * L.gateTiles);
  const gateOpenNow = (): boolean => gateTicks >= L.gateTicks;
  const bridgeTilesNow = (): number =>
    Math.min(L.bridgeTiles, Math.floor((bridgeTicks * L.bridgeTiles) / L.bridgeTicks));
  const bridgeFull = (): boolean => bridgeTicks >= L.bridgeTicks;
  const peerAlive = (): boolean => pair.peer() === 'alive';
  const wallOn = (): boolean => sending || forceWall || !peerAlive();

  const world: CollisionWorld = createWorld(map, {
    isSolid: (ch, col) => {
      if (ch === '#') return true;
      if (ch === 'b') return col - BRIDGE_COL0 < bridgeTilesNow();
      if (ch === '>') return wallOn();
      return false;
    },
    solidRects: () =>
      role === 'A'
        ? [{ x: GATE_COL * TILE, y: PASS_ROW0 * TILE - Math.round(gateLift() * TILE), w: TILE, h: 4 * TILE }]
        : [],
  });

  // --- services ----------------------------------------------------------------------------------
  const watch = createWatch(deps);
  const unw = createUnwatched({ clock: deps.clock, manual: opts.manual }, watch.isWatched());
  const pair: Pair = createPair(deps, {
    role,
    hasPip: () => pipHere && !sending,
    getState: () => ({ gateOpen: Math.floor(gateTicks / 60), bridgeOut: Math.floor(bridgeTicks / 60) }),
  });

  const active = (): boolean => status === 'active' && !disposed;

  // --- progress ----------------------------------------------------------------------------------
  const derivedCheckpoint = (): string | null => (pipIn === 'B' ? 'b' : gateOpenNow() ? 'gate' : null);
  const floors = (): { g: number; b: number } => ({
    g: gateOpenNow() ? GATE_SECS : Math.floor(gateTicks / 60),
    b: bridgeFull() ? BRIDGE_SECS : Math.floor(bridgeTicks / 60),
  });
  const saveNow = (): void => {
    if (!active()) return;
    const f = floors();
    push({
      t: 'save',
      checkpoint: derivedCheckpoint(),
      levelState: { gateOpen: f.g, bridgeOut: f.b, pipIn, single },
    });
  };
  /** Saves (and, for own progress, posts the state) when a whole second was reached. */
  const checkProgress = (own: boolean): void => {
    if (!active()) return;
    const f = floors();
    if (f.g === lastFloors.g && f.b === lastFloors.b) return;
    lastFloors = f;
    saveNow();
    if (own) pair.postState(f.g, f.b);
  };

  function addUnwatched(add: number): void {
    if (add <= 0 || !active()) return;
    period += add;
    if (role === 'A') gateTicks = Math.min(L.gateTicks, gateTicks + add);
    else if (armed) bridgeTicks = Math.min(L.bridgeTicks, bridgeTicks + add);
    checkProgress(true);
  }

  function moveStatues(): void {
    const taken = (c: number, self: number): boolean =>
      statues.some((s, i) => i !== self && s.col === c) ||
      (pipHere && Math.floor((pip.x + hw / 2) / TILE) === c);
    statues.forEach((s, i) => {
      const options: number[] = [];
      for (let c = s.home - L.statueRange; c <= s.home + L.statueRange; c++) {
        if (c < 1 || c > map.cols - 2 || c === s.col || taken(c, i)) continue;
        const here = map.at(c, FLOOR_ROW);
        if ((here === '.' || (here === 'Z' && c === s.home)) && map.at(c, FLOOR_ROW + 1) === '#')
          options.push(c);
      }
      if (options.length > 0) s.col = options[rng.int(options.length)] ?? s.col;
      s.flip = !s.flip;
    });
  }

  watch.onChange((w) => {
    if (disposed) return;
    const add = unw.setWatched(w);
    if (w) {
      addUnwatched(add);
      if (period >= L.statueMinTicks) moveStatues();
    }
    period = 0;
  });
  if (!watch.isWatched()) period = 0;

  // --- dialogues ---------------------------------------------------------------------------------
  function dialogue(keys: readonly TextKey[]): void {
    resumePhase = phase;
    phase = 'dialogue';
    push({ t: 'dialogue', keys });
  }

  // --- Pip crossing ------------------------------------------------------------------------------
  const giveUpPip = (): void => {
    pipHere = false;
  };

  function returnPip(): void {
    cancelAck?.();
    cancelAck = null;
    sending = false;
    pip = { ...createPip(29, FLOOR_ROW), x: 29 * TILE + 3, y: FLOOR_ROW * TILE + 1 };
    pipHere = true;
    pipIn = 'A';
    leftShownFlag = false;
    if (phase === 'sending') phase = 'play';
    say('l06.return.01');
    pair.heartbeat();
    saveNow();
  }

  function startSending(): void {
    sending = true;
    phase = 'sending';
    const y = pip.y;
    const vy = pip.vy;
    const facing = pip.facing;
    giveUpPip();
    cancelAck = deps.clock.after(L.ackTimeoutMs, () => {
      cancelAck = null;
      if (!sending || !active()) return;
      sending = false;
      forceWall = true;
      pipHere = true;
      pip = { ...pip, x: WALL_X - 1, y, vx: 0, vy: 0 };
      phase = 'play';
      nobArmed = false;
      say('l06.nob.01');
    });
    pair.postTransfer(y, vy, facing);
  }

  function onPair(e: PairEvent): void {
    if (disposed) return;
    switch (e.t) {
      case 'moved':
        status = 'moved';
        phase = 'moved';
        pipHere = false;
        cancelAck?.();
        cancelAck = null;
        // A tab that was replaced never writes progress again.
        for (let i = pending.length - 1; i >= 0; i--) if (pending[i]?.t === 'save') pending.splice(i, 1);
        break;
      case 'hello':
        forceWall = false;
        push({ t: 'console', key: 'console.l06' });
        if (role === 'A' && pipIn === 'A' && !openedShown) {
          openedShown = true;
          say('l06.opened.01');
        }
        break;
      case 'peer-up':
        forceWall = false;
        break;
      case 'peer-lost':
        if (role === 'A' && pipIn === 'B' && active()) returnPip();
        break;
      case 'peer-pip':
        if (role === 'B' && pipHere && active()) {
          pipHere = false;
          pipIn = 'A';
          saveNow();
        }
        break;
      case 'ack':
        if (role === 'A' && sending && active()) {
          cancelAck?.();
          cancelAck = null;
          sending = false;
          phase = 'play';
          pipIn = 'B';
          leftShownFlag = true;
          push({ t: 'sfx', key: 'sfx.whoosh' });
          saveNow();
        }
        break;
      case 'transfer':
        if (role === 'B' && active() && phase !== 'done') {
          pip = {
            ...createPip(0, FLOOR_ROW),
            x: 0,
            y: e.y,
            vx: 0,
            vy: e.vy,
            facing: e.facing,
            grounded: false,
            coyote: 0,
          };
          pipHere = true;
          pipIn = 'B';
          dead = 0;
          pair.postAck();
          pair.heartbeat();
          saveNow();
        }
        break;
      case 'state': {
        if (!active()) break;
        gateTicks = Math.max(gateTicks, Math.min(GATE_SECS, e.gateOpen) * 60);
        bridgeTicks = Math.max(bridgeTicks, clamp(e.bridgeOut, 0, BRIDGE_SECS) * 60);
        checkProgress(false);
        break;
      }
      case 'complete':
        if (role === 'A' && active()) {
          status = 'doneOther';
          phase = 'doneOther';
          lastStep = null;
          push({ t: 'hint-step', id: null });
        }
        break;
    }
  }
  pair.on(onPair);
  pair.start();

  if (role === 'A') {
    if (pipIn === 'B') {
      pipHere = false;
      returnFromProbe = deps.clock.after(L.peerProbeMs, () => {
        returnFromProbe = null;
        if (active() && pipIn === 'B' && !pipHere && !peerAlive()) returnPip();
      });
    } else {
      phase = 'banner';
    }
  }

  // --- hints -------------------------------------------------------------------------------------
  const currentStep = (): L6Step => {
    if (!active() || phase === 'done') return null;
    if (!peerAlive() && pipIn === 'A') return 'open';
    if (!gateOpenNow()) return 'gate';
    if (pipIn === 'B' && !bridgeFull()) return 'bridge';
    return null;
  };

  // --- tick --------------------------------------------------------------------------------------
  const centreX = (): number => pip.x + hw / 2;
  const overlapsCell = (cell: { col: number; row: number }): boolean =>
    pip.x < (cell.col + 1) * TILE &&
    pip.x + hw > cell.col * TILE &&
    pip.y < (cell.row + 1) * TILE &&
    pip.y + hh > cell.row * TILE;
  const respawn = (): PipState => arrival();

  function playPip(input: InputState): boolean {
    if (dead > 0) {
      dead--;
      if (dead === 0) pip = respawn();
      return false;
    }
    const res = stepPip(pip, input, world);
    pip = res.state;
    if (res.events.jumped) push({ t: 'sfx', key: 'sfx.jump' });
    if (hasFallenOut(pip, world)) {
      dead = L.deathTicks;
      push({ t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
      return false;
    }
    return true;
  }

  function sign(): void {
    const cell = role === 'A' ? SIGN_A : SIGN_B;
    const dist = Math.abs(centreX() - (cell.col * TILE + TILE / 2));
    if (signArmed && dist <= L.signPx) {
      signArmed = false;
      say(role === 'A' ? 'l06.sign.a' : 'l06.sign.b');
    } else if (!signArmed && dist > 2 * L.signPx) signArmed = true;
  }

  function playTick(input: InputState): void {
    if (!playPip(input)) return;
    sign();
    const watched = watch.isWatched();
    if (role === 'A') {
      if (
        !gate01Shown &&
        !gateOpenNow() &&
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
      if (watched && !gateDialogueShown && gateLift() >= 1) {
        gateDialogueShown = true;
        dialogue(['l06.gate.02', 'l06.gate.03']);
        return;
      }
      // Wall contact.
      if (wallOn()) {
        const edge = pip.x + hw;
        if (nobArmed && pip.wall === 1 && edge >= PASS_COL * TILE - 1) {
          nobArmed = false;
          say('l06.nob.01');
        } else if (!nobArmed && edge < PASS_COL * TILE - TILE) nobArmed = true;
      } else {
        const cy = pip.y + hh / 2;
        const col = Math.floor(centreX() / TILE);
        if (col >= PASS_COL && cy >= PASS_ROW0 * TILE && cy < (PASS_ROW1 + 1) * TILE) startSending();
      }
      return;
    }
    // Role B.
    if (watched && !arriveShown && !armed) {
      arriveShown = true;
      armed = true;
      dialogue(['l06.b.arrive.01', 'l06.b.bridge.01']);
      return;
    }
    if (watched && !kingShown && bridgeFull()) {
      kingShown = true;
      dialogue(['l06.king.01', 'l06.king.02', 'l06.king.03']);
      return;
    }
    const doorX = DOOR_CELL.col * TILE + TILE / 2;
    if (pip.grounded && Math.abs(centreX() - doorX) <= L.reachPx && input.pressed(Action.Interact)) {
      phase = 'done';
      completedDialogue = true;
      push({ t: 'sfx', key: 'sfx.door' }, { t: 'hint-step', id: null });
      push({ t: 'dialogue', keys: ['l06.done.01'] });
    }
  }

  const room: Level6 = {
    world,
    pip: () => pip,
    tick(input) {
      ticks++;
      if (active()) {
        addUnwatched(unw.tick());
        if (pipHere) {
          switch (phase) {
            case 'banner':
              pip = stepPip(pip, NO_INPUT, world).state;
              bannerT++;
              if (bannerT >= L.bannerTicks) {
                phase = 'play';
                if (opts.checkpoint === null) say(INTRO_KEY);
              }
              break;
            case 'play':
              playTick(input);
              break;
            default:
              // dialogue and done: Pip stands still.
              if (dead === 0) pip = stepPip(pip, NO_INPUT, world).state;
              break;
          }
        } else if (phase === 'banner') phase = 'play';
        const step = currentStep();
        if (step !== lastStep) {
          lastStep = step;
          push({ t: 'hint-step', id: step });
        }
      } else if (lastStep !== null && status !== 'doneOther') {
        lastStep = null;
        push({ t: 'hint-step', id: null });
      }
      return pending.splice(0);
    },
    view(): LevelView {
      const l6: Level6View = {
        role,
        status,
        pipHere: pipHere && dead === 0 && status === 'active',
        peer: pair.peer(),
        gate: { lift: role === 'A' ? gateLift() : 0, open: gateOpenNow() },
        bridge: { tiles: bridgeTilesNow(), full: bridgeFull() },
        statues: statues.map((s) => ({ col: s.col, flip: s.flip })),
        linkVisible: role === 'A' && status === 'active' && (!peerAlive() || forceWall),
        leftShown: role === 'A' && leftShownFlag && !pipHere && status === 'active',
        empty: role === 'B' && !pipHere && status === 'active',
        singleOffered: pair.singleOffered(),
        door: { x: DOOR_CELL.col * TILE + TILE / 2 },
        single: false,
        darkness: 0,
        gateCol: GATE_COL,
        bridgeCol0: BRIDGE_COL0,
      };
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
        pipInCanvas: pipHere && dead === 0,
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
      if (phase === 'done' && completedDialogue && !completed) {
        completed = true;
        completedDialogue = false;
        status = 'done';
        pair.postComplete();
        return [{ t: 'complete' }];
      }
      if (phase === 'dialogue') phase = resumePhase === 'dialogue' ? 'play' : resumePhase;
      return [];
    },
    poll() {
      if (active()) addUnwatched(unw.tick());
      return pending.splice(0);
    },
    dialogueLine: () => [],
    nameChosen: () => [],
    setAid() {
      /* The single-tab button is shown by the application. */
    },
    page: () => null,
    linkClicked() {
      pair.linkClicked();
      return [];
    },
    where: () => 'canvas',
    titleView: () => null,
    keypadSubmit: () => [],
    setWindow: () => [],
    setVirtualWidth: () => [],
    alertButton: () => [],
    entity(name) {
      switch (name) {
        case 'gate':
          return { lift: gateLift(), open: gateOpenNow(), ticks: gateTicks };
        case 'bridge':
          return { tiles: bridgeTilesNow(), full: bridgeFull(), ticks: bridgeTicks, armed };
        case 'level6':
          return {
            role,
            phase,
            status,
            pipIn,
            pipHere,
            peer: pair.peer(),
            step: lastStep ?? null,
            ticks,
            watched: watch.isWatched(),
          };
        case 'statues':
          return { statues: statues.map((s) => ({ col: s.col, flip: s.flip })) };
        default:
          return null;
      }
    },
    phase: () => phase,
    step: () => currentStep(),
    dispose() {
      disposed = true;
      returnFromProbe?.();
      cancelAck?.();
      watch.dispose();
      pair.dispose();
      pending.length = 0;
    },
  };
  return room;
}
