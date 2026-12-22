/** Level 2, "Fuori dal bordo" (GDD 8.2): the frame breaks, Pip climbs the 2006 site. Pure logic. */
import { LEVEL2, TILE } from '../../../config';
import { Action, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, type Rect } from '../../../core/physics/collide';
import { scalePhysics } from '../../../core/physics/params';
import type { TextKey } from '../../../i18n/keys';
import { createPip, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, PageView, PipPlace, Room } from '../../room';
import { L02_CHAIN, L02_ELEMENTS, L02_MAP, type ElementId } from './data';

export interface Level2Options {
  /** Saved checkpoint: `null` (start) or `page`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here: anything unexpected means the defaults). */
  levelState: unknown;
}

export interface L2State {
  cracks: 0 | 1 | 2 | 3;
  counterTouched: boolean;
}

export type L2Phase = 'canvas' | 'shrink' | 'page' | 'armed' | 'regroup' | 'done';
type Talk = 'break' | 'counter' | 'link' | 'leave' | null;

export interface Level2 extends Room {
  /** The part of the state that is saved. */
  snapshot(): L2State;
  phase(): L2Phase;
}

/** Validates the saved level state by hand; the `{ entered: true }` of a fresh level counts as empty. */
export function validateL2State(raw: unknown): L2State {
  const out: L2State = { cracks: 0, counterTouched: false };
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  const c = r.cracks;
  if (c === 0 || c === 1 || c === 2 || c === 3) out.cracks = c;
  if (r.counterTouched === true) out.counterTouched = true;
  return out;
}

const PAGE = scalePhysics(LEVEL2.physicsScale);
const ONE_WAYS: readonly Rect[] = L02_ELEMENTS.filter((e) => e.platform).map((e) => ({
  x: e.x,
  y: e.y,
  w: e.w,
  h: e.h,
}));
const PAGE_LINES: readonly string[] = Array.from({ length: LEVEL2.pageHeight / TILE }, () =>
  '.'.repeat(LEVEL2.pageWidth / TILE),
);

/** Element of the site Pip stands on (feet on its top edge, overlapping it horizontally), or `null`. */
export function supportOf(pip: PipState): ElementId | null {
  const bottom = pip.y + PAGE.hitboxH;
  for (const e of L02_ELEMENTS) {
    if (!e.platform) continue;
    if (Math.abs(bottom - e.y) > LEVEL2.supportEps) continue;
    if (pip.x < e.x + e.w && pip.x + PAGE.hitboxW > e.x) return e.id;
  }
  return null;
}

/** Outline of the link: 1 -> 3 -> 1 px at 1 Hz (GDD 8.2 step 4). */
export function pulsePx(t: number): number {
  return 1 + Math.round(1 - Math.cos((2 * Math.PI * t) / LEVEL2.pulsePeriod));
}

/** Horizontal offset of the trembling link; `elapsed` ticks since the click (0 when over). */
export function shakeX(elapsed: number): number {
  if (elapsed < 0 || elapsed >= LEVEL2.shakeTicks) return 0;
  return Math.floor(elapsed / LEVEL2.shakeStepTicks) % 2 === 0 ? LEVEL2.shakePx : -LEVEL2.shakePx;
}

/** Hitbox of Pip of the page at the start of part B. */
export function pageStartPip(): PipState {
  return { ...createPip(0, 0, PAGE), x: LEVEL2.pageStart.x, y: LEVEL2.pageStart.y };
}

const GUEST_KEYS: Readonly<Partial<Record<ElementId, TextKey>>> = {
  E4: 'l02.guest.3',
  E5: 'l02.guest.2',
  E6: 'l02.guest.1',
};

export function createLevel2(opts: Level2Options): Level2 {
  const saved = validateL2State(opts.levelState);
  const canvasMap = parseMap(L02_MAP);
  const canvasWorld = createWorld(canvasMap);
  const pageWorld = createWorld(parseMap(PAGE_LINES), { oneWayRects: () => ONE_WAYS });
  const spawn = canvasMap.find('P')[0] ?? { col: 4, row: 14 };

  let cracks: 0 | 1 | 2 | 3 = saved.cracks;
  let counterTouched = saved.counterTouched;
  const resumed = opts.checkpoint === 'page' || cracks === 3;
  if (resumed) cracks = 3;
  let phase: L2Phase = resumed ? 'page' : 'canvas';
  let talk: Talk = null;
  let dialogueOpen = false;
  let canvasPip = createPip(spawn.col, spawn.row);
  let pagePip: PipState = pageStartPip();
  let ticks = 0;
  let pushT = 0;
  let needRelease = false;
  let phaseT = 0;
  let armedT = 0;
  let shakeLeft = 0;
  let aid = false;
  let reached = counterTouched ? 0 : -1;
  const landedOn = new Set<ElementId>();
  let completed = false;

  const snapshot = (): L2State => ({ cracks, counterTouched });
  const saveEvent = (checkpoint: string | null): LevelEvent => ({
    t: 'save',
    checkpoint,
    levelState: { ...snapshot() },
  });

  function pushTick(input: InputState, out: LevelEvent[]): void {
    const pushing = input.down(Action.Right) && canvasPip.wall === 1;
    if (!pushing) {
      pushT = 0;
      needRelease = false;
      return;
    }
    if (needRelease) return;
    pushT++;
    if (pushT < LEVEL2.pushTicks) return;
    pushT = 0;
    needRelease = true;
    // S3 aid: one crack is enough to break the edge.
    cracks = aid ? 3 : ((cracks + 1) as 1 | 2 | 3);
    out.push({ t: 'sfx', key: 'sfx.crack' });
    if (cracks === 3) {
      phase = 'shrink';
      phaseT = 0;
      out.push(saveEvent('page'), { t: 'hint-step', id: null });
      return;
    }
    out.push(saveEvent(null));
    out.push({ t: 'say', key: cracks === 1 ? 'l02.push.01' : 'l02.crack.02' });
  }

  function canvasTick(input: InputState, out: LevelEvent[]): void {
    if (ticks === LEVEL2.bannerTicks && opts.checkpoint === null && cracks === 0) {
      out.push({ t: 'say', key: 'l02.intro.01' });
    }
    const step = stepPip(canvasPip, input, canvasWorld);
    canvasPip = step.state;
    if (step.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    pushTick(input, out);
  }

  function shrinkTick(out: LevelEvent[]): void {
    phaseT++;
    if (phaseT < LEVEL2.shrinkTicks) return;
    phase = 'page';
    phaseT = 0;
    pagePip = pageStartPip();
    talk = 'break';
    dialogueOpen = true;
    out.push({ t: 'dialogue', keys: ['l02.break.01', 'l02.break.02', 'l02.break.03', 'l02.break.04'] });
  }

  function landing(id: ElementId | null, out: LevelEvent[]): void {
    if (id === null) return;
    const idx = L02_CHAIN.indexOf(id);
    if (idx > reached) reached = idx;
    if (id === 'E2' && !counterTouched) {
      counterTouched = true;
      talk = 'counter';
      dialogueOpen = true;
      out.push(saveEvent('page'), { t: 'dialogue', keys: ['l02.counter.01', 'l02.counter.02'] });
      return;
    }
    const guest = GUEST_KEYS[id];
    if (guest && !landedOn.has(id)) out.push({ t: 'say', key: guest });
    if (id === 'E7' && !landedOn.has(id)) {
      talk = 'link';
      dialogueOpen = true;
      out.push({ t: 'dialogue', keys: ['l02.link.01', 'l02.link.02', 'l02.link.03'] });
    }
    landedOn.add(id);
  }

  function pageTick(input: InputState, out: LevelEvent[]): void {
    const step = stepPip(pagePip, input, pageWorld, PAGE);
    pagePip = step.state;
    if (step.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    if (step.events.landed) landing(supportOf(pagePip), out);
    if (phase === 'armed') armedT++;
    if (shakeLeft > 0) shakeLeft--;
  }

  function regroupTick(out: LevelEvent[]): void {
    phaseT++;
    if (phaseT >= LEVEL2.regroupTicks && !completed) {
      completed = true;
      phase = 'done';
      out.push({ t: 'complete' });
    }
  }

  const where = (): PipPlace => {
    if (phase === 'canvas' || phase === 'shrink') return 'canvas';
    return phase === 'page' || phase === 'armed' ? 'page' : 'none';
  };

  const canvasT = (): number => {
    switch (phase) {
      case 'canvas':
      case 'done':
        return 0;
      case 'shrink':
        return phaseT / LEVEL2.shrinkTicks;
      case 'regroup':
        return 1 - phaseT / LEVEL2.regroupTicks;
      default:
        return 1;
    }
  };

  const siteAlpha = (): number => {
    if (phase === 'done') return 0;
    return phase === 'regroup' ? 1 - phaseT / LEVEL2.regroupTicks : 1;
  };

  const arrow = (): ElementId | null => (aid ? (L02_CHAIN[reached + 1] ?? null) : null);

  return {
    world: canvasWorld,
    pip: () => (where() === 'canvas' ? canvasPip : pagePip),
    tick(input) {
      const out: LevelEvent[] = [];
      ticks++;
      switch (phase) {
        case 'canvas':
          canvasTick(input, out);
          break;
        case 'shrink':
          shrinkTick(out);
          break;
        case 'page':
        case 'armed':
          pageTick(input, out);
          break;
        case 'regroup':
          regroupTick(out);
          break;
        case 'done':
          break;
      }
      return out;
    },
    view(): LevelView {
      return {
        map: canvasMap,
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
        hudJitter: ticks % LEVEL2.hudJitter.period < LEVEL2.hudJitter.ticks ? LEVEL2.hudJitter.px : 0,
        hudVisible: true,
        level3: null,
        level4: null,
        level5: null,
        level6: null,
        level7: null,
      };
    },
    page(): PageView {
      const w = where();
      return {
        where: w,
        cracks,
        canvasT: canvasT(),
        siteAlpha: siteAlpha(),
        pip: w === 'page' ? pagePip : null,
        counter: counterTouched ? LEVEL2.counterAfter : LEVEL2.counterBefore,
        link: {
          armed: phase === 'armed',
          pulsePx: phase === 'armed' ? pulsePx(armedT) : 1,
          shakeX: shakeLeft > 0 ? shakeX(LEVEL2.shakeTicks - shakeLeft) : 0,
        },
        arrow: arrow(),
        arrowOn: Math.floor(ticks / LEVEL2.arrowPeriod) % 2 === 0,
      };
    },
    dialogueDone() {
      dialogueOpen = false;
      const was = talk;
      talk = null;
      if (was === 'break') return [{ t: 'hint-step', id: 'climb' }];
      if (was === 'link') {
        phase = 'armed';
        armedT = 0;
        return [{ t: 'hint-step', id: 'click' }];
      }
      if (was === 'leave') {
        phase = 'regroup';
        phaseT = 0;
        return [{ t: 'hint-step', id: null }];
      }
      return [];
    },
    dialogueLine: () => [],
    nameChosen: () => [],
    setAid(on) {
      aid = on;
    },
    linkClicked() {
      if (dialogueOpen) return [];
      if (phase === 'armed') {
        talk = 'leave';
        dialogueOpen = true;
        return [{ t: 'dialogue', keys: ['l02.link.04'] }];
      }
      if (phase === 'page') {
        shakeLeft = LEVEL2.shakeTicks;
        return [{ t: 'say', key: 'l02.wait.01' }];
      }
      return [];
    },
    where,
    titleView: () => null,
    keypadSubmit: () => [],
    setWindow: () => [],
    setVirtualWidth: () => [],
    alertButton: () => [],
    entity: () => null,
    snapshot,
    phase: () => phase,
  };
}
