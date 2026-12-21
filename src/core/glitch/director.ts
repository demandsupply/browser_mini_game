/** GlitchDirector (GDD 4.3): pure logic that decides, tick by tick, which deterioration effects are active. */
import {
  GLITCH,
  GLITCH_LEVELS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  TICKS_PER_SECOND,
  type LevelGlitch,
} from '../../config';
import type { Rng } from '../rng';

export type GlitchContext = number | 'menu' | 'post';
export type GlitchTrigger = 'turn' | 'resize' | 'arrive' | 'calm' | 'flash';
export type FrameCrackState = 'intact' | 'cracked' | 'broken';

export interface GlitchBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
}

export interface GlitchFrame {
  intensity: number;
  /** Canvas shift in logical px. */
  jitterX: number;
  /** Chromatic aberration offset in px. */
  chroma: number;
  /** Saturation 1 -> 0.4 and hue shift in degrees. */
  bleed: { sat: number; hue: number };
  scanline: { y: number; h: number; dx: number } | null;
  blocks: GlitchBlock[];
  /** Colour levels per channel, or null when off. */
  quantize: number | null;
  vignette: number;
  flash: 'white' | 'magenta' | null;
  ghostTrail: boolean;
  frameCrack: FrameCrackState;
  /** Effects that started on this tick (for sfx and tests). */
  started: ('jitter' | 'scanline' | 'blocks' | 'flash')[];
}

export interface GlitchDirector {
  setContext(ctx: GlitchContext): void;
  setFrameCrack(state: FrameCrackState): void;
  trigger(t: GlitchTrigger): void;
  tick(): GlitchFrame;
}

interface Timer {
  next: number;
}

const NONE: LevelGlitch = { intensity: 0 };

export function createGlitchDirector(opts: { rng: Rng; reduce: () => boolean }): GlitchDirector {
  const rng = opts.rng.fork('glitch');
  let ctx: GlitchContext = 'post';
  let base: LevelGlitch = NONE;
  let frameCrack: FrameCrackState = 'intact';
  let t = 0;
  const timers: Record<'jitter' | 'scanline' | 'blocks' | 'flash', Timer> = {
    jitter: { next: Infinity },
    scanline: { next: Infinity },
    blocks: { next: Infinity },
    flash: { next: Infinity },
  };
  // Active effect end ticks and payloads.
  let jitterUntil = -1;
  let jitterX = 0;
  let scanUntil = -1;
  let scan: { y: number; h: number; dx: number } | null = null;
  let blocksUntil = -1;
  let blocks: GlitchBlock[] = [];
  let flashUntil = -1;
  let flashColor: 'white' | 'magenta' = 'magenta';
  let chromaUntil = -1;
  let calmFrom = -1;
  let level1Active = false;
  const flashStarts: number[] = [];
  let pendingFlash = false;
  let lastReduce = false;

  const interval = (perMin: number): number => {
    const mean = (60 * TICKS_PER_SECOND) / perMin;
    return mean * (1 + (rng.next() * 2 - 1) * GLITCH.intervalSpread);
  };
  const schedule = (k: keyof typeof timers, perMin: number | undefined, first: boolean): void => {
    if (!perMin || perMin <= 0) {
      timers[k].next = Infinity;
      return;
    }
    const iv = interval(perMin);
    timers[k].next = t + (first ? iv * (0.3 + rng.next() * 0.7) : iv);
  };

  /** Fraction of the base intensity left after the level 9 calm-down (1 = none). */
  const calmFactor = (): number => {
    if (calmFrom < 0) return 1;
    const p = Math.min(1, (t - calmFrom) / GLITCH.calmTicks);
    const target = GLITCH.calmIntensity / base.intensity;
    return 1 + (target - 1) * p;
  };

  const rates = (): {
    jitter: number | undefined;
    scanline: number | undefined;
    blocks: number | undefined;
    flash: number | undefined;
  } => {
    const reduce = opts.reduce();
    const k = calmFactor();
    const scale = (v: number | undefined): number | undefined => (v === undefined ? v : v * k);
    return {
      jitter: reduce ? undefined : scale(base.jitter?.perMin),
      scanline: reduce
        ? base.scanline
          ? Math.min(GLITCH.reduceScanlinePerMin, base.scanline.perMin)
          : undefined
        : scale(base.scanline?.perMin),
      blocks: reduce ? undefined : scale(base.blocks?.perMin),
      flash: reduce || k < 1 || !base.flash ? undefined : 60 / base.flash.everyS,
    };
  };

  const reschedule = (first: boolean): void => {
    const r = rates();
    for (const k of ['jitter', 'scanline', 'blocks', 'flash'] as const) schedule(k, r[k], first);
  };

  const tryFlash = (): boolean => {
    if (opts.reduce()) return false;
    while (flashStarts.length > 0 && t - (flashStarts[0] ?? 0) >= GLITCH.flashWindowTicks)
      flashStarts.shift();
    if (flashStarts.length >= GLITCH.flashMaxPerWindow) return false;
    flashStarts.push(t);
    flashUntil = t + GLITCH.flashTicks;
    return true;
  };

  const startJitter = (): void => {
    if (opts.reduce()) return;
    const amp = Math.max(1, base.jitter?.amp ?? 1);
    const mag = 1 + rng.int(amp);
    jitterX = rng.next() < 0.5 ? -mag : mag;
    jitterUntil = t + GLITCH.jitterTicks;
  };

  return {
    setContext(c) {
      ctx = c;
      base = typeof c === 'number' ? (GLITCH_LEVELS[c] ?? NONE) : NONE;
      level1Active = false;
      calmFrom = -1;
      jitterX = 0;
      lastReduce = opts.reduce();
      chromaUntil = jitterUntil = scanUntil = blocksUntil = flashUntil = -1;
      scan = null;
      blocks = [];
      frameCrack = base.crack ?? 'intact';
      reschedule(true);
    },
    setFrameCrack(s) {
      frameCrack = s;
    },
    trigger(trig) {
      if (trig === 'turn' && ctx === 1) {
        level1Active = true;
        chromaUntil = t + GLITCH.turnChromaTicks;
        startJitter();
      } else if (trig === 'resize' && ctx === 4) {
        chromaUntil = t + GLITCH.resizeChromaTicks;
      } else if (trig === 'arrive' && ctx === 10) {
        startJitter();
      } else if (trig === 'calm' && ctx === 9 && calmFrom < 0) {
        calmFrom = t;
        timers.flash.next = Infinity;
      } else if (trig === 'flash') {
        pendingFlash = true;
      }
    },
    tick() {
      t++;
      const started: GlitchFrame['started'] = [];
      const reduce = opts.reduce();
      if (reduce !== lastReduce) {
        // The accessibility setting changed mid-level: reschedule the periodic effects.
        lastReduce = reduce;
        reschedule(true);
      }
      const r = rates();

      if (t >= timers.jitter.next) {
        startJitter();
        if (!reduce) started.push('jitter');
        schedule('jitter', r.jitter, false);
      }
      if (t >= timers.scanline.next) {
        const maxH = Math.max(GLITCH.scanlineMinH, base.scanline?.maxH ?? GLITCH.scanlineMinH);
        const h = GLITCH.scanlineMinH + rng.int(maxH - GLITCH.scanlineMinH + 1);
        const dx = GLITCH.scanlineMinDx + rng.int(GLITCH.scanlineMaxDx - GLITCH.scanlineMinDx + 1);
        scan = { y: rng.int(LOGICAL_HEIGHT - h), h, dx: rng.next() < 0.5 ? -dx : dx };
        scanUntil = t + GLITCH.scanlineTicks;
        started.push('scanline');
        schedule('scanline', r.scanline, false);
      }
      if (t >= timers.blocks.next && !reduce) {
        const n = 1 + rng.int(Math.max(1, base.blocks?.max ?? 1));
        blocks = Array.from({ length: n }, () => {
          const span = GLITCH.blocksMaxSize - GLITCH.blocksMinSize + 1;
          const w = GLITCH.blocksMinSize + rng.int(span);
          const h = GLITCH.blocksMinSize + rng.int(span);
          return {
            x: rng.int(LOGICAL_WIDTH - w),
            y: rng.int(LOGICAL_HEIGHT - h),
            w,
            h,
            dx: rng.int(17) - 8,
            dy: rng.int(9) - 4,
          };
        });
        blocksUntil = t + GLITCH.blocksTicks;
        started.push('blocks');
        schedule('blocks', r.blocks, false);
      }
      if (pendingFlash || t >= timers.flash.next) {
        const scheduled = t >= timers.flash.next;
        pendingFlash = false;
        flashColor = 'magenta';
        if (tryFlash()) started.push('flash');
        if (scheduled) schedule('flash', r.flash, false);
      }

      const k = calmFactor();
      let intensity = ctx === 'menu' ? GLITCH.menuIntensity : base.intensity * (calmFrom >= 0 ? k : 1);
      if (ctx === 1) intensity = level1Active ? GLITCH.level1Intensity : 0;
      if (reduce) intensity = Math.min(intensity, GLITCH.reduceIntensity);

      let chroma = (base.chroma ?? 0) * (calmFrom >= 0 ? Math.round(k * 10) / 10 : 1);
      if (t < chromaUntil) chroma = Math.max(chroma, 1);
      if (reduce) chroma = Math.min(chroma, GLITCH.reduceChroma);

      const bleed = base.bleed
        ? { sat: 1 - (1 - base.bleed.sat) * k, hue: base.bleed.hue * k }
        : { sat: 1, hue: 0 };

      return {
        intensity,
        jitterX: t < jitterUntil && !reduce ? jitterX : 0,
        chroma,
        bleed,
        scanline: t < scanUntil ? scan : null,
        blocks: t < blocksUntil && !reduce ? blocks : [],
        quantize: base.quantize ? Math.round(32 - (32 - base.quantize) * k) : null,
        vignette: (base.vignette ?? 0) * k,
        flash: t < flashUntil && !reduce ? flashColor : null,
        ghostTrail: !!base.ghostTrail,
        frameCrack,
        started,
      };
    },
  };
}
