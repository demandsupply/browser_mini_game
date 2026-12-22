/**
 * Bolt King's attacks (GDD 8.9, trial 1): the parabolic bolts, the shock waves and the wave scheduler.
 * Pure logic: closed-form trajectories (no integrator drift), deterministic, no time source.
 */
import { LEVEL9, TICKS_PER_SECOND } from '../../config';
import type { Rect } from '../../core/physics/collide';

const L = LEVEL9;

export interface BoltPos {
  readonly x: number;
  readonly y: number;
  /** Still in flight (the only phase in which it hurts), or bouncing, or gone. */
  readonly state: 'flying' | 'bouncing' | 'gone';
}

/** Gravity (px/s^2) that makes a bolt of `flight` ticks land at `landY`. */
export function boltGravity(flight: number): number {
  const T = flight / TICKS_PER_SECOND;
  return (2 * (L.landY - L.origin.y - L.vy0 * T)) / (T * T);
}

/** Position of the centre of a bolt thrown at `targetX`, `age` ticks after the throw (age 0 = at the origin). */
export function boltAt(targetX: number, flight: number, age: number): BoltPos {
  const g = boltGravity(flight);
  if (age <= flight) {
    const t = age / TICKS_PER_SECOND;
    return {
      x: L.origin.x + (targetX - L.origin.x) * (age / flight),
      y: L.origin.y + L.vy0 * t + 0.5 * g * t * t,
      state: 'flying',
    };
  }
  const T = flight / TICKS_PER_SECOND;
  const vb = -L.bounceFactor * (L.vy0 + g * T);
  const s = (age - flight) / TICKS_PER_SECOND;
  if (s >= (-2 * vb) / g) return { x: targetX, y: L.landY, state: 'gone' };
  return { x: targetX, y: L.landY + vb * s + 0.5 * g * s * s, state: 'bouncing' };
}

export const rectsOverlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The 6 x 6 hitbox of a bolt centred at (x, y). */
export function boltBox(x: number, y: number): Rect {
  return { x: x - L.boltHalf, y: y - L.boltHalf, w: 2 * L.boltHalf, h: 2 * L.boltHalf };
}

/** The 8 x 8 box of a shock wave whose left edge is at `x`. */
export function shockBox(x: number): Rect {
  const S = L.shock;
  return { x, y: S.floorY - S.size, w: S.size, h: S.size };
}

export interface BoltView {
  readonly x: number;
  readonly y: number;
  readonly age: number;
  readonly bounce: boolean;
  /** Where the bolt lands and how many ticks its flight lasts (for the bot). */
  readonly targetX: number;
  readonly flight: number;
}

export type WaveEvent =
  /** The wave `n` (1-3) is announced (not repeated after a hit). */
  | { readonly t: 'wave'; readonly n: number }
  | { readonly t: 'launch'; readonly targetX: number }
  /** Pip was hit; `fromX` is the x of the thing that hit him. */
  | { readonly t: 'hit'; readonly fromX: number }
  | { readonly t: 'done' };

export type WavePhase = 'idle' | 'lead' | 'throwing' | 'drain' | 'gap' | 'hit' | 'done';

export interface WaveRunner {
  /** Starts wave 1 (announcement and lead). */
  start(): WaveEvent[];
  /** One fixed tick; `pip` is the hitbox of Pip. */
  tick(pip: Rect): WaveEvent[];
  /** The S3 aid: no more shock waves, later bolts fly longer. */
  setAid(on: boolean): void;
  phase(): WavePhase;
  /** Wave in progress (1-3; 0 before the start). */
  wave(): number;
  /** Bolts thrown in the current attempt of the wave. */
  thrown(): number;
  /** Flight ticks of the next bolt. */
  flight(): number;
  bolts(): BoltView[];
  shocks(): { x: number }[];
  /** Ticks since the throw animation started (0-22), or `null` when the king is not throwing. */
  throwAnimT(): number | null;
}

interface Live {
  readonly targetX: number;
  readonly flight: number;
  age: number;
}

export function createWaveRunner(): WaveRunner {
  let phase: WavePhase = 'idle';
  let wave = 0;
  let t = 0;
  let launched = 0;
  let aid = L.aidFromStart;
  let bolts: Live[] = [];
  let shocks: { x: number }[] = [];
  /** Ticks since the last launch, or `null` before the first one of the attempt. */
  let since: number | null = null;

  const cfg = (): (typeof L.waves)[number] =>
    L.waves[Math.max(0, wave - 1)] ?? { count: 0, interval: 1, shock: false };
  const flight = (): number => (aid ? L.aidFlightTicks : L.flightTicks);

  function enterLead(announce: boolean): WaveEvent[] {
    phase = 'lead';
    t = 0;
    launched = 0;
    since = null;
    return announce ? [{ t: 'wave', n: wave }] : [];
  }

  function untilLaunch(): number | null {
    if (phase === 'lead') return L.leadTicks - t;
    if (phase === 'throwing' && launched < cfg().count) return launched * cfg().interval - t + 1;
    return null;
  }

  return {
    start() {
      wave = 1;
      return enterLead(true);
    },
    setAid(on) {
      aid = on;
      if (on) shocks = [];
    },
    tick(pip) {
      const out: WaveEvent[] = [];
      if (phase === 'idle' || phase === 'done') return out;
      for (const b of bolts) b.age++;
      bolts = bolts.filter((b) => boltAt(b.targetX, b.flight, b.age).state !== 'gone');
      shocks = shocks
        .map((s) => ({ x: s.x - L.shock.speed }))
        .filter((s) => s.x + L.shock.size > L.shock.endX);
      if (since !== null) since++;

      switch (phase) {
        case 'lead':
          t++;
          if (t >= L.leadTicks) {
            phase = 'throwing';
            t = 0;
          }
          break;
        case 'gap':
          t++;
          if (t >= L.gapTicks) {
            wave++;
            out.push(...enterLead(true));
          }
          break;
        case 'hit':
          t++;
          if (t >= L.hitPauseTicks) enterLead(false);
          break;
        case 'drain':
          if (bolts.length === 0 && shocks.length === 0) {
            if (wave < L.waves.length) {
              phase = 'gap';
              t = 0;
            } else {
              phase = 'done';
              out.push({ t: 'done' });
            }
          }
          break;
        default:
          break;
      }

      if (phase === 'throwing') {
        const c = cfg();
        if (launched < c.count && t === launched * c.interval) {
          const targetX = pip.x + pip.w / 2;
          bolts.push({ targetX, flight: flight(), age: 0 });
          launched++;
          since = 0;
          out.push({ t: 'launch', targetX });
        }
        const lastT = (c.count - 1) * c.interval;
        if (
          c.shock &&
          !aid &&
          t >= L.shock.firstTick &&
          t <= lastT &&
          (t - L.shock.firstTick) % L.shock.everyTicks === 0
        ) {
          shocks.push({ x: L.shock.startX });
        }
        t++;
        if (launched >= c.count) phase = 'drain';
      }

      if (phase === 'throwing' || phase === 'drain') {
        let from: number | null = null;
        for (const b of bolts) {
          const p = boltAt(b.targetX, b.flight, b.age);
          if (p.state === 'flying' && rectsOverlap(boltBox(p.x, p.y), pip)) from = p.x;
        }
        for (const s of shocks)
          if (from === null && rectsOverlap(shockBox(s.x), pip)) from = s.x + L.shock.size / 2;
        if (from !== null) {
          bolts = [];
          shocks = [];
          phase = 'hit';
          t = 0;
          launched = 0;
          since = null;
          out.push({ t: 'hit', fromX: from });
        }
      }
      return out;
    },
    phase: () => phase,
    wave: () => wave,
    thrown: () => launched,
    flight,
    bolts: () =>
      bolts.map((b) => {
        const p = boltAt(b.targetX, b.flight, b.age);
        return {
          x: p.x,
          y: p.y,
          age: b.age,
          bounce: p.state === 'bouncing',
          targetX: b.targetX,
          flight: b.flight,
        };
      }),
    shocks: () => shocks.map((s) => ({ x: s.x })),
    throwAnimT() {
      const u = untilLaunch();
      if (u !== null && u <= L.throwLeadTicks) return L.throwLeadTicks - u;
      if (since !== null && since < L.throwAnimTicks - L.throwLeadTicks) return L.throwLeadTicks + since;
      return null;
    },
  };
}
