/**
 * Level 9, "Re Bullone" (GDD 8.9): a sequence of six rooms with a checkpoint each. Room 1 (the arena) is complete here:
 * trial 1 (the bolts) and trial 2 (the tab title and the keypad of level 3, with the string of level 9).
 * Rooms 2-6 are placeholders: TODO(F23) rooms 2-3, TODO(F24) rooms 4-5, TODO(F24B) room 6. Pure logic.
 */
import { LEVEL3, LEVEL9, PHYSICS, TILE } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type CollisionWorld } from '../../../core/physics/collide';
import type { Rng } from '../../../core/rng';
import { SPEAKER, type TextKey } from '../../../i18n/keys';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import { createWaveRunner, type WaveEvent } from '../../entities/king';
import type { LevelEvent, LevelView, Room, TitleView } from '../../room';
import { generateCode } from '../l03/title-scroll';
import { DOOR, GATE, KEYPAD, KING_POS, L09_MAP, PLACEHOLDER_MAP, TUBE_COL, TUBE_ROW } from './data';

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
  const spawn1 = map1.find('P')[0] ?? { col: 6, row: 14 };
  const spawnPlaceholder = mapPlaceholder.find('P')[0] ?? { col: 3, row: 14 };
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
    kingMoved: false,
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

  function toRoom(n: number, out: LevelEvent[]): void {
    roomN = n;
    phase = 'room';
    phaseT = 0;
    gateSolid = false;
    pip = createPip(spawnPlaceholder.col, spawnPlaceholder.row);
    out.push(
      { t: 'sfx', key: 'sfx.door' },
      { t: 'save', checkpoint: `r${String(n)}`, levelState: stateNow(n) },
    );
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
  } else gateSolid = false;

  const where = (): 'canvas' | 'title' => (phase === 'title' || phase === 'opening' ? 'title' : 'canvas');

  function kingView(): NonNullable<LevelView['level9']>['king'] {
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
      return roomN === 1 ? world1 : worldPlaceholder;
    },
    pip: () => pip,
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
      return {
        map: inRoom1 ? map1 : mapPlaceholder,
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
        pipInCanvas: where() === 'canvas',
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
      if (phase === 'intro' || phase === 'end') talking = SPEAKER[key] === 'bullone';
      return [];
    },
    nameChosen: () => [],
    setAid(on) {
      aid = on || L.aidFromStart;
      runner.setAid(aid);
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
    setWindow: () => [],
    setVirtualWidth: () => [],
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
