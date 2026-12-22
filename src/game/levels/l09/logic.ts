/**
 * Level 9, "Re Bullone" (GDD 8.9): a sequence of six rooms with a checkpoint each. Room 1 (the arena): trial 1 (the
 * bolts) and trial 2 (the tab title and the keypad of level 3). Room 2 (the Royal Wall): the logic of level 4 embedded.
 * Room 3 (the lever): "do not look" with the watched/unwatched rule of level 6.
 * Rooms 4-6 are placeholders: TODO(F24) rooms 4-5, TODO(F24B) room 6. Pure logic.
 */
import { LEVEL3, LEVEL4, LEVEL9, PHYSICS, TILE } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import { createUnwatched, type Unwatched } from '../../../core/tabs/unwatched';
import { createWatch, type Watch } from '../../../core/tabs/watch';
import type { ClockService, LifecycleService, TabBus, VisibilityService } from '../../../services/types';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type CollisionWorld } from '../../../core/physics/collide';
import type { Rng } from '../../../core/rng';
import { SPEAKER, type TextKey } from '../../../i18n/keys';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import { createWaveRunner, type WaveEvent } from '../../entities/king';
import type { LevelEvent, LevelView, Room, TitleView, WindowMetrics } from '../../room';
import { createLevel4, type Level4 } from '../l04/logic';
import { generateCode } from '../l03/title-scroll';
import {
  BRIDGE3,
  DOOR,
  DOOR3,
  GATE,
  KEYPAD,
  KING3,
  KING_POS,
  L09_MAP,
  LEVER,
  PLACEHOLDER_MAP,
  ROOM3_MAP,
  TUBE_COL,
  TUBE_ROW,
} from './data';

export type L9Phase =
  | 'banner'
  | 'intro'
  | 'waves'
  | 'end'
  | 'trial2'
  | 'climb'
  | 'title'
  | 'opening'
  | 'descend'
  | 'exit'
  | 'room';

export interface Level9Options {
  /** Saved checkpoint: `null` (start), `r1`, `r1t2` or `r2`...`r6`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  /** RNG of the level (`createRng(seed).fork('l09')`). */
  rng: Rng;
  /** Lifetime in ticks of a bubble (GDD 6.2); computed by the application so the logic stays pure. */
  bubbleTicks(key: TextKey): number;
  /** Services of room 3 (watched / unwatched tab); without them the tab always counts as watched. */
  deps?: {
    bus: TabBus;
    clock: ClockService;
    visibility: VisibilityService;
    lifecycle: LifecycleService;
  };
  /** `manual=1`: real time does not count, only the ticks while unwatched. */
  manual?: boolean;
}

export interface L9State {
  readonly room: number;
  readonly trial2Code: string;
  readonly r4armed: boolean;
  readonly kingMoved: boolean;
}

export interface Level9 extends Room {
  phase(): L9Phase;
  code(): string;
  room(): number;
}

/** Validates the saved level state field by field; anything wrong falls back to the default. */
export function validateL9State(raw: unknown): L9State {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const room =
    typeof r.room === 'number' && Number.isInteger(r.room) && r.room >= 1 && r.room <= 6 ? r.room : 1;
  const trial2Code = typeof r.trial2Code === 'string' && /^[1-9]{4}$/.test(r.trial2Code) ? r.trial2Code : '';
  return { room, trial2Code, r4armed: r.r4armed === true, kingMoved: r.kingMoved === true };
}

const centreX = (pip: PipState): number => pip.x + PHYSICS.hitboxW / 2;
const centreY = (pip: PipState): number => pip.y + PHYSICS.hitboxH / 2;
const colOf = (px: number): number => Math.floor(px / TILE);
const inCell = (pip: PipState, cell: { col: number; row: number }): boolean =>
  colOf(centreX(pip)) === cell.col && colOf(centreY(pip)) === cell.row;

/** Pip stands in the tube cell of the floor row. */
export function onTube(pip: PipState): boolean {
  return colOf(centreX(pip)) === TUBE_COL && colOf(pip.y + PHYSICS.hitboxH - 0.001) === TUBE_ROW;
}

const INTRO: readonly TextKey[] = [
  'l09.intro.01',
  'l09.intro.02',
  'l09.intro.03',
  'l09.intro.04',
  'l09.intro.05',
];
const END: readonly TextKey[] = ['l09.t1.end.01', 'l09.t1.end.02', 'l09.t1.end.03', 'l09.t2.01', 'l09.t2.02'];
const ROOM2_TEXT: readonly TextKey[] = ['l09.t3.01', 'l09.t3.02'];
const ROOM3_TEXT: readonly TextKey[] = ['l09.t4.01', 'l09.t4.02'];
const WAVE_KEYS: readonly TextKey[] = ['l09.t1.wave1', 'l09.t1.wave2', 'l09.t1.wave3'];
const NO_INPUT = makeInput(0, 0);

/** Room from a checkpoint id: `r1`, `r1t2` and anything unknown give 1. */
function roomOf(checkpoint: string | null): number {
  const m = /^r([2-6])$/.exec(checkpoint ?? '');
  return m ? Number(m[1]) : 1;
}

export function createLevel9(opts: Level9Options): Level9 {
  const L = LEVEL9;
  const map1 = parseMap(L09_MAP);
  const mapPlaceholder = parseMap(PLACEHOLDER_MAP);
  let gateSolid = true;
  const world1 = createWorld(map1, {
    isSolid: (ch) => ch === '#' || ch === '=' || (ch === 'G' && gateSolid),
  });
  const worldPlaceholder = createWorld(mapPlaceholder);
  const map3 = parseMap(ROOM3_MAP);
  const R3 = L.room3;
  /** Tiles of the bridge of room 3 that are out (0 to 8). */
  const bridgeTiles = (): number =>
    Math.min(R3.bridgeTiles, Math.floor((bridgeT * R3.bridgeTiles) / R3.bridgeTicks));
  const world3 = createWorld(map3, {
    isSolid: (ch, col) => ch === '#' || (ch === 'b' && col - BRIDGE3.col0 < bridgeTiles()),
  });
  const spawn1 = map1.find('P')[0] ?? { col: 6, row: 14 };
  const spawnPlaceholder = mapPlaceholder.find('P')[0] ?? { col: 3, row: 14 };
  const spawn3 = map3.find('P')[0] ?? { col: 2, row: 14 };
  const saved = validateL9State(opts.levelState);
  const runner = createWaveRunner();
  const floorY = (TUBE_ROW + 1) * TILE - PHYSICS.hitboxH;
  const tubeX = TUBE_COL * TILE + (TILE - PHYSICS.hitboxW) / 2;
  const topY = LEVEL3.aboveY;

  let roomN = roomOf(opts.checkpoint);
  let phase: L9Phase = roomN === 1 ? 'banner' : 'room';
  let ticks = 0;
  let phaseT = 0;
  let pip: PipState =
    roomN === 1 ? createPip(spawn1.col, spawn1.row) : createPip(spawnPlaceholder.col, spawnPlaceholder.row);
  // Room 2: the embedded level 4.
  let sub: Level4 | null = null;
  let metrics: WindowMetrics | null = null;
  // Room 3: the lever.
  let watch: Watch | null = null;
  let unw: Unwatched | null = null;
  let kingMoved = false;
  let unwatched = 0;
  let leverUsed = false;
  let bridgeT = 0;
  let dead3 = 0;
  let dark = 0;
  let eyes = false;
  let prevWatched = true;
  let returnSaid = false;
  let aid = L.aidFromStart;
  let code = saved.trial2Code;
  let needSave = false;
  let stun = 0;
  let pipHurt = 0;
  let gateLift = 0;
  let keypad = false;
  let face = false;
  let scroll = false;
  let talking = false;
  /** Ticks left in which the king is "talking" because of a bubble of his. */
  let talkLeft = 0;
  let kingTired = false;
  const pendingOut: LevelEvent[] = [];

  const bubbleEvent = (key: TextKey, at?: 'pip'): LevelEvent => ({
    t: 'bubble',
    key,
    ticks: opts.bubbleTicks(key),
    ...(at === 'pip' ? { at: 'pip' as const } : {}),
  });
  const kingBubble = (key: TextKey): LevelEvent => {
    if (SPEAKER[key] === 'bullone') talkLeft = Math.max(talkLeft, opts.bubbleTicks(key));
    return bubbleEvent(key);
  };
  const stateNow = (room: number): Record<string, unknown> => ({
    room,
    trial2Code: code,
    r4armed: false,
    kingMoved: room === 3 && kingMoved,
  });

  function enterTrial2(out: LevelEvent[]): void {
    phase = 'trial2';
    phaseT = 0;
    kingTired = true;
    out.push({ t: 'hint-step', id: 'title' });
  }

  function enterExit(out: LevelEvent[]): void {
    phase = 'exit';
    phaseT = 0;
    gateSolid = false;
    gateLift = 1;
    scroll = false;
    keypad = false;
    face = true;
    pip = createPip(TUBE_COL, TUBE_ROW);
    out.push({ t: 'hint-step', id: null });
  }

  /** Enters room 2: the layout of level 4 with the king standing still above the door. */
  function enterRoom2(out: LevelEvent[]): void {
    sub = createLevel4({
      checkpoint: null,
      levelState: {},
      bubbleTicks: (key) => opts.bubbleTicks(key),
      handleAlways: LEVEL4.handleAlways,
      embedded: true,
    });
    if (aid) sub.setAid(true);
    if (metrics) out.push(...subEvents(sub.setWindow(metrics), out));
    out.push({ t: 'dialogue', keys: ROOM2_TEXT }, { t: 'hint-step', id: 'wall' });
  }

  /** Keeps what level 4 says to the player; its saves, hint steps and ending are the business of level 9. */
  function subEvents(events: LevelEvent[], out: LevelEvent[]): LevelEvent[] {
    const keep: LevelEvent[] = [];
    for (const e of events) {
      if (e.t === 'save' || e.t === 'hint-step') continue;
      if (e.t === 'complete') {
        toRoom(3, out);
        continue;
      }
      keep.push(e);
    }
    return keep;
  }

  function addUnwatched(add: number, out: LevelEvent[]): void {
    if (add <= 0 || roomN !== 3 || kingMoved) return;
    unwatched += add;
    if (unwatched >= R3.unwatchedTicks) {
      kingMoved = true;
      out.push({ t: 'save', checkpoint: 'r3', levelState: stateNow(3) });
    }
  }

  /** Enters room 3: the watched / unwatched rule of level 6 and the king on the lever. */
  function enterRoom3(fresh: boolean, out: LevelEvent[]): void {
    pip = createPip(spawn3.col, spawn3.row);
    if (fresh) kingMoved = false;
    else kingMoved = saved.room === 3 && saved.kingMoved;
    if (opts.deps) {
      watch = createWatch(opts.deps);
      unw = createUnwatched({ clock: opts.deps.clock, manual: opts.manual ?? false }, watch.isWatched());
      watch.onChange((w) => {
        if (roomN !== 3 || !unw) return;
        addUnwatched(unw.setWatched(w), pendingOut);
      });
    }
    prevWatched = true;
    if (!kingMoved) out.push({ t: 'dialogue', keys: ROOM3_TEXT });
    out.push({ t: 'hint-step', id: 'lever' });
  }

  function leaveRoom(): void {
    watch?.dispose();
    watch = null;
    unw = null;
    sub = null;
  }

  function toRoom(n: number, out: LevelEvent[]): void {
    leaveRoom();
    roomN = n;
    phase = 'room';
    phaseT = 0;
    gateSolid = false;
    pip = createPip(spawnPlaceholder.col, spawnPlaceholder.row);
    out.push(
      { t: 'sfx', key: 'sfx.door' },
      { t: 'save', checkpoint: `r${String(n)}`, levelState: stateNow(n) },
    );
    if (n === 2) enterRoom2(out);
    else if (n === 3) enterRoom3(true, out);
  }

  /** Reacts to the events of the wave runner. */
  function waveEvents(events: WaveEvent[], out: LevelEvent[]): void {
    for (const e of events) {
      switch (e.t) {
        case 'wave': {
          out.push(kingBubble(WAVE_KEYS[e.n - 1] ?? 'l09.t1.wave1'));
          if (e.n === 1) out.push({ t: 'hint-step', id: 'dodge' });
          break;
        }
        case 'launch':
          out.push({ t: 'sfx', key: 'sfx.bolt' });
          break;
        case 'hit': {
          const away = centreX(pip) === e.fromX ? -pip.facing : centreX(pip) > e.fromX ? 1 : -1;
          pip = {
            ...pip,
            vx: away * L.hit.vx,
            vy: L.hit.vy,
            grounded: false,
            jumping: false,
            coyote: 0,
            buffer: 0,
          };
          // One more than the setting: the counter is decremented at the end of this same tick.
          stun = L.hit.stunTicks + 1;
          pipHurt = L.hit.hurtTicks;
          out.push({ t: 'sfx', key: 'sfx.hurt' }, kingBubble('l09.t1.hit'));
          break;
        }
        case 'done':
          phase = 'end';
          kingTired = true;
          out.push({ t: 'hint-step', id: null }, { t: 'dialogue', keys: END });
          break;
      }
    }
  }

  function startWaves(out: LevelEvent[]): void {
    phase = 'waves';
    phaseT = 0;
    waveEvents(runner.start(), out);
  }

  function canvasTick(input: InputState, out: LevelEvent[]): void {
    if (phase === 'trial2' && pip.grounded && colOf(centreX(pip)) === TUBE_COL) {
      if (input.pressed(Action.Jump) || input.pressed(Action.Interact)) {
        phase = 'climb';
        phaseT = 0;
        face = true;
        pip = { ...pip, x: tubeX, vx: 0, vy: 0 };
        out.push({ t: 'sfx', key: 'sfx.whoosh' });
        return;
      }
    }
    const step = stepPip(pip, stun > 0 ? NO_INPUT : input, world1);
    pip = step.state;
    if (step.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    if (phase !== 'exit' && inCell(pip, KEYPAD) && input.pressed(Action.Interact) && stun === 0) {
      out.push({ t: 'sfx', key: 'sfx.beep.bad' }, { t: 'say', key: 'ui.keypad.wrong' });
    }
    if (phase === 'exit' && inCell(pip, DOOR) && input.pressed(Action.Interact)) toRoom(2, out);
  }

  function climbTick(): void {
    phaseT++;
    const k = Math.min(1, phaseT / LEVEL3.climbTicks);
    pip = { ...pip, y: floorY + (topY - floorY) * k };
    if (phaseT >= LEVEL3.climbTicks) {
      phase = 'title';
      phaseT = 0;
      pip = { ...pip, x: tubeX, y: topY, vx: 0, vy: 0, grounded: false };
      scroll = true;
      keypad = true;
    }
  }

  function openingTick(out: LevelEvent[]): void {
    phaseT++;
    if (phaseT === LEVEL3.keypadHoldTicks) {
      keypad = false;
      gateSolid = false;
      out.push({ t: 'sfx', key: 'sfx.door' });
    }
    if (phaseT >= LEVEL3.keypadHoldTicks)
      gateLift = Math.min(1, (phaseT - LEVEL3.keypadHoldTicks) / LEVEL3.gateTicks);
    if (phaseT >= LEVEL3.keypadHoldTicks + LEVEL3.gateTicks) {
      phase = 'descend';
      phaseT = 0;
      scroll = false;
    }
  }

  function descendTick(out: LevelEvent[]): void {
    phaseT++;
    const k = Math.min(1, phaseT / LEVEL3.descendTicks);
    pip = { ...pip, y: topY + (floorY - topY) * k };
    if (phaseT >= LEVEL3.descendTicks) enterExit(out);
  }

  // Start: from a checkpoint of room 1 or of a later room.
  if (roomN === 1) {
    if (opts.checkpoint === null) needSave = true;
    else if (opts.checkpoint === 'r1t2') {
      if (code === '') {
        code = generateCode(opts.rng.fork('l09.code'));
        needSave = true;
      }
      enterTrial2(pendingOut);
    }
  } else {
    gateSolid = false;
    if (roomN === 2) enterRoom2(pendingOut);
    else if (roomN === 3) enterRoom3(false, pendingOut);
  }

  function room3Tick(input: InputState, out: LevelEvent[]): void {
    const eyesOn = aid || R3.eyesFromStart;
    eyes = eyesOn && input.down(Action.Eyes);
    dark = eyes ? Math.min(R3.fadeTicks, dark + 1) : Math.max(0, dark - 1);
    addUnwatched(Math.max(unw?.tick() ?? 0, eyes ? 1 : 0), out);
    const watchedNow = !eyes && (watch?.isWatched() ?? true);
    if (watchedNow && !prevWatched && kingMoved && !returnSaid) {
      returnSaid = true;
      out.push(kingBubble('l09.t4.03'));
    }
    prevWatched = watchedNow;
    if (leverUsed) bridgeT = Math.min(R3.bridgeTicks, bridgeT + 1);
    if (dead3 > 0) {
      dead3--;
      if (dead3 === 0) pip = createPip(spawn3.col, spawn3.row);
      return;
    }
    const step = stepPip(pip, eyes ? NO_INPUT : input, world3);
    pip = step.state;
    if (step.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    if (hasFallenOut(pip, world3)) {
      dead3 = R3.deathTicks;
      out.push({ t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
      return;
    }
    if (eyes || !input.pressed(Action.Interact)) return;
    const nearLever = Math.abs(centreX(pip) - (LEVER.col * TILE + TILE / 2)) <= R3.reachPx && pip.grounded;
    if (nearLever && !leverUsed) {
      if (!kingMoved) out.push({ t: 'say', key: 'l09.t4.block' });
      else {
        leverUsed = true;
        out.push({ t: 'sfx', key: 'sfx.toggle' }, { t: 'hint-step', id: null });
      }
    } else if (inCell(pip, DOOR3) && leverUsed) toRoom(4, out);
  }

  const where = (): 'canvas' | 'title' => (phase === 'title' || phase === 'opening' ? 'title' : 'canvas');

  function kingView(): NonNullable<LevelView['level9']>['king'] {
    if (roomN === 3) {
      const at = kingMoved ? KING3.away : KING3.onLever;
      return { x: at.x, y: at.feetY, anim: talking || talkLeft > 0 ? 'talk' : 'idle', animT: ticks };
    }
    if (roomN !== 1) return null;
    const rp = runner.phase();
    let anim: 'idle' | 'talk' | 'throw' | 'angry' | 'tired' = 'idle';
    let animT = ticks;
    if (phase === 'waves') {
      const throwT = runner.throwAnimT();
      if (rp === 'hit') anim = 'idle';
      else if (throwT !== null) {
        anim = 'throw';
        animT = throwT;
      } else anim = 'angry';
    } else if (kingTired || phase === 'end') anim = 'tired';
    if ((talking || talkLeft > 0) && anim !== 'throw') anim = 'talk';
    return { x: KING_POS.x, y: KING_POS.feetY, anim, animT };
  }

  return {
    get world(): CollisionWorld {
      return roomN === 1 ? world1 : roomN === 2 && sub ? sub.world : roomN === 3 ? world3 : worldPlaceholder;
    },
    pip: () => (roomN === 2 && sub ? sub.pip() : pip),
    tick(input) {
      const out: LevelEvent[] = [...pendingOut.splice(0)];
      ticks++;
      if (talkLeft > 0) talkLeft--;
      if (needSave) {
        needSave = false;
        out.push({
          t: 'save',
          checkpoint: opts.checkpoint === 'r1t2' ? 'r1t2' : 'r1',
          levelState: stateNow(1),
        });
      }
      if (roomN === 2 && sub) {
        out.push(...subEvents(sub.tick(input), out));
        return out;
      }
      if (roomN === 3) {
        room3Tick(input, out);
        return out;
      }
      if (roomN !== 1) {
        pip = stepPip(pip, input, worldPlaceholder).state;
        return out;
      }
      if (pipHurt > 0) pipHurt--;
      switch (phase) {
        case 'banner':
          canvasTick(input, out);
          if (ticks >= L.bannerTicks) {
            if (opts.checkpoint === null) {
              phase = 'intro';
              out.push({ t: 'dialogue', keys: INTRO });
            } else startWaves(out);
          }
          break;
        case 'waves': {
          canvasTick(input, out);
          waveEvents(runner.tick({ x: pip.x, y: pip.y, w: PHYSICS.hitboxW, h: PHYSICS.hitboxH }), out);
          break;
        }
        case 'trial2':
        case 'exit':
          canvasTick(input, out);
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
      if (stun > 0) stun--;
      return out;
    },
    view(): LevelView {
      const inRoom1 = roomN === 1;
      const v4 = roomN === 2 && sub ? sub.view() : null;
      if (v4) {
        return {
          ...v4,
          level9: {
            room: 2,
            king: null,
            bolts: [],
            shocks: [],
            gateLift: 0,
            tubePrompt: false,
            pipHurt: 0,
          },
        };
      }
      return {
        map: inRoom1 ? map1 : roomN === 3 ? map3 : mapPlaceholder,
        usedBlocks: new Set(),
        coinCells: [],
        blobbi: [],
        checkpoints: [],
        flag: null,
        cameraX: 0,
        coins: 0,
        pose: 'normal',
        clearTicks: null,
        dead: dead3 > 0,
        pipInCanvas: where() === 'canvas' && dead3 === 0,
        hudJitter: 0,
        hudVisible: false,
        level3: null,
        level4: null,
        level5: null,
        level6: null,
        level7: null,
        level9: {
          room: roomN,
          king: kingView(),
          bolts: inRoom1 ? runner.bolts() : [],
          shocks: inRoom1 ? runner.shocks() : [],
          gateLift,
          tubePrompt: phase === 'trial2' && onTube(pip),
          pipHurt,
          ...(roomN === 3
            ? {
                bridgeTiles: bridgeTiles(),
                leverUsed,
                darkness: (dark / R3.fadeTicks) * R3.darkAlpha,
              }
            : {}),
        },
      };
    },
    dialogueDone() {
      talking = false;
      const out: LevelEvent[] = [];
      if (phase === 'intro') startWaves(out);
      else if (phase === 'end') {
        if (code === '') code = generateCode(opts.rng.fork('l09.code'));
        out.push({ t: 'save', checkpoint: 'r1t2', levelState: stateNow(1) });
        enterTrial2(out);
      }
      return out;
    },
    dialogueLine(key) {
      if (phase === 'intro' || phase === 'end' || roomN === 3) talking = SPEAKER[key] === 'bullone';
      return [];
    },
    nameChosen: () => [],
    setAid(on) {
      aid = on || L.aidFromStart;
      runner.setAid(aid);
      sub?.setAid(aid);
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
        scrollKey: 'titolo.l09.scroll',
      };
    },
    setWindow(m) {
      metrics = m;
      if (roomN !== 2 || !sub) return [];
      const out: LevelEvent[] = [];
      out.push(...subEvents(sub.setWindow(m), out));
      return out;
    },
    setVirtualWidth(v) {
      if (roomN !== 2 || !sub) return [];
      const out: LevelEvent[] = [];
      out.push(...subEvents(sub.setVirtualWidth(v), out));
      return out;
    },
    poll() {
      if (roomN === 3 && unw) addUnwatched(unw.tick(), pendingOut);
      return pendingOut.splice(0);
    },
    dispose() {
      leaveRoom();
      pendingOut.length = 0;
    },
    alertButton: () => [],
    keypadSubmit(digits) {
      if (phase !== 'title') return [];
      if (digits === code) {
        phase = 'opening';
        phaseT = 0;
        return [{ t: 'sfx', key: 'sfx.beep.ok' }, { t: 'keypad', result: 'right' }, bubbleEvent('l09.t2.03')];
      }
      return [
        { t: 'keypad', result: 'wrong' },
        bubbleEvent('l03.wrong.01'),
        { t: 'sfx', key: 'sfx.beep.bad' },
      ];
    },
    entity(name) {
      if (name === 'room') return { n: roomN, phase };
      if (roomN === 2 && sub) return sub.entity(name);
      if (roomN === 3) {
        switch (name) {
          case 'king': {
            const k = kingView();
            return { visible: true, moved: kingMoved, anim: k?.anim ?? 'idle', x: k?.x ?? 0, y: k?.y ?? 0 };
          }
          case 'lever':
            return { col: LEVER.col, row: LEVER.row, used: leverUsed };
          case 'bridge':
            return { tiles: bridgeTiles(), full: bridgeTiles() >= R3.bridgeTiles, ticks: bridgeT };
          case 'unwatched':
            return {
              ticks: unwatched,
              moved: kingMoved,
              watched: watch?.isWatched() ?? true,
              eyes,
            };
          case 'door':
            return { col: DOOR3.col, row: DOOR3.row };
          default:
            return null;
        }
      }
      switch (name) {
        case 'bolts':
          return { count: runner.bolts().length, list: runner.bolts() };
        case 'shocks':
          return { count: runner.shocks().length, list: runner.shocks() };
        case 'wave':
          return {
            n: runner.wave(),
            thrown: runner.thrown(),
            flight: runner.flight(),
            phase: runner.phase(),
          };
        case 'king': {
          const k = kingView();
          return { visible: k !== null, anim: k?.anim ?? 'idle', x: KING_POS.x, y: KING_POS.feetY };
        }
        case 'gate':
          return { open: gateLift >= 1, lift: gateLift, solid: gateSolid, col: GATE.col };
        case 'keypad':
          return { open: keypad };
        case 'door':
          return { col: DOOR.col, row: DOOR.row };
        case 'room':
          return { n: roomN, phase };
        default:
          return null;
      }
    },
    phase: () => phase,
    code: () => code,
    room: () => roomN,
  };
}
