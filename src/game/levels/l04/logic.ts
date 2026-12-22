/** Level 4, "Troppo stretto" (GDD 8.4): the world is as wide as the window. Pure logic: the window comes in as data. */
import { LEVEL4, PHYSICS } from '../../../config';
import { freeWidthLayout } from '../../../core/free-width';
import { Action, makeInput, type InputState } from '../../../core/input';
import type { CollisionWorld } from '../../../core/physics/collide';
import { SPEAKER, type TextKey } from '../../../i18n/keys';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import type { LevelEvent, LevelView, Room, WindowMetrics } from '../../room';
import { L04_MAP, L04_Y } from './data';
import { createL4World, largeN, layoutL4, remapX, widthMode, type L4Layout, type WidthMode } from './layout';

export type L4Phase = 'intro' | 'play' | 'end' | 'done';

export interface Level4Options {
  /** Saved checkpoint: `null` (start) or `c1`. */
  checkpoint: string | null;
  /** Saved `levelState` (validated here). */
  levelState: unknown;
  /** Lifetime in ticks of a bubble (GDD 6.2); computed by the application so the logic stays pure. */
  bubbleTicks(key: TextKey): number;
  /** Fallback (GDD 8.4): the handle is there from the start. */
  handleAlways: boolean;
  /**
   * Level 9 room 2 (GDD 8.9): the same layout without intro, note and ending; the king stands still above the
   * door and reaching the door emits `complete` at once.
   */
  embedded?: boolean;
}

export interface Level4 extends Room {
  phase(): L4Phase;
}

/** Validates the saved level state: only `handle === true` counts. */
export function validateL4State(raw: unknown): { handle: boolean } {
  if (typeof raw !== 'object' || raw === null) return { handle: false };
  return { handle: (raw as Record<string, unknown>).handle === true };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const END_KEYS: readonly TextKey[] = ['l04.end.01', 'l04.end.02', 'l04.end.03'];
const NOTE_HALF = 8;
const NO_INPUT = makeInput(0, 0);
const DEFAULT_WINDOW: WindowMetrics = { w: 1280, h: 700, availW: 1920, fullscreen: false };

export function createLevel4(opts: Level4Options): Level4 {
  const L = LEVEL4;
  const hw = PHYSICS.hitboxW;
  const saved = validateL4State(opts.levelState);
  const resumed = opts.checkpoint === 'c1';
  const embedded = opts.embedded === true;

  let metrics: WindowMetrics = DEFAULT_WINDOW;
  let handle = false;
  let virtualW: number = clamp(DEFAULT_WINDOW.w, L.handle.minW, L.handle.maxW);
  let W = freeWidthLayout(metrics.w, metrics.h).worldWidth;
  let archN = 0;
  let tight = false;
  let layout: L4Layout = layoutL4(W, 0, false);
  const world: CollisionWorld = createL4World(() => layout);

  let phase: L4Phase = resumed || embedded ? 'play' : 'intro';
  let ticks = 0;
  let started = false;
  let cpActive = resumed;
  let step: 'beam' | 'rope' = resumed ? 'rope' : 'beam';
  let dead = 0;
  let completed = false;
  let king: { alpha: number; talking: boolean } | null = null;
  let fading = 0;
  let noteShown = false;
  const said = new Set<TextKey>();
  let lastMode: WidthMode | null = null;
  let lastConsoleTick = -Infinity;
  let arched = false;
  const pending: LevelEvent[] = [];

  const placeAt = (cx: number): PipState => ({
    ...createPip(0, 0),
    x: cx - hw / 2,
    y: L04_Y.floor - PHYSICS.hitboxH,
  });
  const spawnX = (): number => (cpActive ? layout.cp : layout.start);
  let pip: PipState = placeAt(spawnX());

  const arch = (): number => archN / L.archTicks;
  const effectiveW = (): number => (handle ? virtualW : metrics.w);
  const mode = (): WidthMode => widthMode({ w: effectiveW(), availW: metrics.availW });
  const relayout = (): void => {
    layout = layoutL4(W, arch(), tight);
  };
  const centreX = (): number => pip.x + hw / 2;
  const checkpointNow = (): string | null => (cpActive ? 'c1' : null);
  const once = (key: TextKey, out: LevelEvent[]): void => {
    if (said.has(key)) return;
    said.add(key);
    out.push({ t: 'say', key });
  };

  /** Recomputes `W` and the rope from the effective width; Pip keeps his relative position. */
  function applyWidth(out: LevelEvent[]): void {
    const newW = freeWidthLayout(effectiveW(), metrics.h).worldWidth;
    tight = mode() === 'wide';
    const nowMode = mode();
    if (lastMode !== null && nowMode !== lastMode && ticks - lastConsoleTick >= L.consoleGapTicks) {
      lastConsoleTick = ticks;
      out.push({ t: 'console', key: 'console.l04', params: { n: metrics.w }, repeat: true });
    }
    lastMode = nowMode;
    if (newW !== W) {
      const old = W;
      W = newW;
      relayout();
      if (started) {
        pip = { ...pip, x: remapX(pip.x, pip.y, old, W, layout.solids) };
        out.push({ t: 'glitch', trigger: 'resize' });
      } else pip = placeAt(spawnX());
    } else {
      relayout();
      if (!started) pip = placeAt(spawnX());
    }
  }

  function activateHandle(from: WindowMetrics, out: LevelEvent[], withSave: boolean, withSay: boolean): void {
    if (handle) return;
    handle = true;
    virtualW = clamp(from.w, L.handle.minW, L.handle.maxW);
    if (withSave) out.push({ t: 'save', checkpoint: checkpointNow(), levelState: { handle: true } });
    if (withSay) {
      out.push({
        t: 'say',
        key: embedded ? 'l09.hint.wall.s3' : step === 'rope' ? 'l04.hint.rope.s3' : 'l04.hint.beam.s3',
      });
    }
  }

  function die(out: LevelEvent[]): void {
    dead = L.deathTicks;
    out.push({ t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
  }

  function beamAndRope(): void {
    const under = pip.x < layout.bx1 && pip.x + hw > layout.bx0;
    const before = archN;
    if (mode() === 'narrow') archN = Math.min(L.archTicks, archN + 1);
    else if (!under) archN = Math.max(0, archN - 1);
    if (archN !== before) relayout();
    arched = archN === L.archTicks;
  }

  function startEnd(out: LevelEvent[]): void {
    if (embedded) {
      completed = true;
      phase = 'done';
      out.push({ t: 'hint-step', id: null }, { t: 'complete' });
      return;
    }
    phase = 'end';
    king = { alpha: 1, talking: false };
    out.push({ t: 'hint-step', id: null }, { t: 'dialogue', keys: END_KEYS });
  }

  function playTick(input: InputState, out: LevelEvent[]): void {
    beamAndRope();
    if (dead > 0) {
      dead--;
      if (dead === 0) pip = placeAt(spawnX());
      return;
    }
    const res = stepPip(pip, input, world);
    pip = res.state;
    if (res.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    if (hasFallenOut(pip, world)) {
      die(out);
      return;
    }
    const cx = centreX();
    if (!cpActive && Math.abs(cx - layout.cp) <= L.reachPx) {
      cpActive = true;
      out.push({ t: 'save', checkpoint: 'c1', levelState: { handle } });
    }
    const cy = pip.y + PHYSICS.hitboxH / 2;
    const inNote = Math.abs(cx - layout.note) <= NOTE_HALF && cy >= L04_Y.floor - 16 && cy <= L04_Y.floor;
    if (inNote && !embedded) {
      if (!noteShown) {
        noteShown = true;
        out.push({ t: 'note', id: 'n2' });
      } else if (input.pressed(Action.Interact)) out.push({ t: 'note', id: 'n2' });
    }
    const right = pip.x + hw;
    if (arch() === 0 && pip.x < layout.bx0 && layout.bx0 - right <= L.approachPx) once('l04.beam.01', out);
    if (arched) once('l04.beam.02', out);
    if (!tight && cx < layout.x1 && layout.x0 - right <= L.approachPx) once('l04.rope.01', out);
    if (step === 'rope' && tight) once('l04.rope.02', out);
    if (step === 'beam' && pip.x > layout.bx1) {
      step = 'rope';
      out.push({ t: 'hint-step', id: 'rope' });
    }
    if (pip.grounded && Math.abs(cx - layout.door) <= L.reachPx && input.pressed(Action.Interact)) {
      startEnd(out);
    }
  }

  return {
    world,
    pip: () => pip,
    tick(input) {
      const out: LevelEvent[] = [...pending.splice(0)];
      ticks++;
      started = true;
      if (phase === 'intro') {
        pip = stepPip(pip, NO_INPUT, world).state;
        if (ticks === L.bannerTicks) out.push({ t: 'dialogue', keys: ['l04.intro.01'] });
      } else if (phase === 'play') playTick(input, out);
      else {
        beamAndRope();
        pip = stepPip(pip, NO_INPUT, world).state;
        if (fading > 0 && king) {
          fading--;
          king = { ...king, alpha: fading / L.kingFadeTicks };
          if (fading === 0 && !completed) {
            completed = true;
            phase = 'done';
            king = null;
            out.push({ t: 'complete' });
          }
        }
      }
      return out;
    },
    view(): LevelView {
      return {
        map: L04_MAP,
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
        level5: null,
        level6: null,
        level7: null,
        level4: {
          W,
          beam: { x0: layout.bx0, x1: layout.bx1, arch: arch() },
          rope: { x0: layout.x0, x1: layout.x1, tight },
          cp: { x: layout.cp, active: cpActive },
          note: { x: layout.note },
          door: { x: layout.door },
          king: embedded
            ? { x: layout.king, alpha: 1, talking: false }
            : king
              ? { x: layout.king, alpha: king.alpha, talking: king.talking }
              : null,
          handle: { active: handle, v: virtualW },
          largeN: largeN(metrics.availW),
        },
      };
    },
    dialogueDone() {
      if (phase === 'intro') {
        phase = 'play';
        return [{ t: 'bubble', key: 'l04.king.01', ticks: opts.bubbleTicks('l04.king.01') }];
      }
      if (phase === 'end' && king) {
        king = { ...king, talking: false };
        fading = L.kingFadeTicks;
      }
      return [];
    },
    dialogueLine(key) {
      if (phase === 'end' && king) king = { ...king, talking: SPEAKER[key] === 'bullone' };
      return [];
    },
    nameChosen: () => [],
    setAid(on) {
      if (on && !handle) {
        activateHandle(metrics, pending, true, false);
        applyWidth(pending);
      }
    },
    page: () => null,
    linkClicked: () => [],
    where: () => 'canvas',
    titleView: () => null,
    keypadSubmit: () => [],
    setWindow(m) {
      const out: LevelEvent[] = [];
      const limit = m.fullscreen || m.availW < L.wideSmallMin;
      metrics = m;
      if (!handle && (saved.handle || opts.handleAlways || limit)) {
        activateHandle(m, out, !saved.handle, limit && !saved.handle && !opts.handleAlways);
      }
      applyWidth(out);
      return out;
    },
    alertButton: () => [],
    setVirtualWidth(v) {
      if (!handle) return [];
      const out: LevelEvent[] = [];
      virtualW = clamp(v, L.handle.minW, L.handle.maxW);
      applyWidth(out);
      return out;
    },
    entity(name) {
      switch (name) {
        case 'world':
          return { w: W, mode: mode(), n: largeN(metrics.availW), ew: effectiveW() };
        case 'beam':
          return { x0: layout.bx0, x1: layout.bx1, arch: arch(), arched };
        case 'rope':
          return { x0: layout.x0, x1: layout.x1, tight };
        case 'handle':
          return { active: handle, v: virtualW };
        case 'cp':
          return { x: layout.cp, active: cpActive };
        case 'door':
          return { x: layout.door };
        case 'note':
          return { x: layout.note };
        case 'king':
          return { visible: king !== null, x: layout.king, alpha: king?.alpha ?? 0 };
        default:
          return null;
      }
    },
    phase: () => phase,
  };
}
