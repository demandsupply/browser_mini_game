/** Single numeric source of truth for the GDD constants (physics, timings, thresholds). */

/** GDD 1.1 */
export const LOGICAL_WIDTH = 512;
export const LOGICAL_HEIGHT = 288;
export const TILE = 16;
export const TICKS_PER_SECOND = 60;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Maximum simulation ticks run for a single rendered frame (PIANO 2.1). */
export const MAX_TICKS_PER_FRAME = 5;

/** GDD 1.2: platformer physics, in logical px and seconds. */
export const PHYSICS = {
  gravity: 1400,
  maxRunSpeed: 110,
  groundAccel: 1100,
  groundDecel: 1600,
  airControl: 0.7,
  jumpVelocity: -420,
  jumpCutVelocity: -150,
  maxFallSpeed: 420,
  coyoteTicks: 6,
  jumpBufferTicks: 6,
  hitboxW: 10,
  hitboxH: 15,
  spriteW: 12,
  spriteH: 16,
  dt: 1 / TICKS_PER_SECOND,
} as const;

/** GDD 7.3: progressive hints, in seconds of active play. */
export const HINTS = {
  s1Seconds: 60,
  s2Seconds: 150,
  s3Seconds: 270,
  fastFactor: 0.5,
} as const;

/** GDD 7.1: saving. */
export const SAVE = {
  saveKey: 'still-here.save.v1',
  corruptKey: 'still-here.save.corrupt',
  metaKey: 'still-here.meta.v1',
  playMsIntervalSeconds: 10,
  maxGhosts: 3,
  levels: 10,
} as const;

/** GDD 5.1: audio defaults. */
export const AUDIO_DEFAULTS = { music: 0.5, sfx: 0.7 } as const;

/** GDD 7.4 / 8.6: multi-tab protocol (PIANO 1.4, F05). */
export const TABS = {
  channel: 'still-here',
  busKey: 'still-here.bus',
  heartbeatMs: 1000,
  duplicateWindowMs: 1500,
  closedAfterMs: 90000,
  seenIds: 256,
} as const;

/** PIANO 1.5: session keys. */
export const SESSION = { key: 'still-here.session', lastHideKey: 'still-here.lastHide' } as const;

/** Browser services tuning. */
export const SERVICES = { resizeDebounceMs: 100, probeKey: 'still-here.probe' } as const;

/** GDD 9.2: CSS of the console messages. */
export const CONSOLE_STYLES = {
  pip: 'font-family: monospace; color: #ffd23f; background: #2b1d0e; padding: 2px 4px;',
  marco: 'font-family: monospace; color: #7fdbca; background: #0b0f14; padding: 2px 4px;',
} as const;

/** GDD 4.6: stage geometry (CSS logical px) and scale limits. */
export const STAGE = {
  width: 1024,
  height: 640,
  headerHeight: 56,
  canvasWidth: 1024,
  canvasHeight: 576,
  minScale: 0.75,
  maxScale: 2,
  /** Smallest supported window (GDD 7.5). */
  minWindowW: 768,
  minWindowH: 480,
  /** Minimum width in the "free width" levels (4 and 9 trial 3). */
  freeMinWindowW: 480,
  /** GDD 8.4: free-width scale limits. */
  freeMinScale: 0.75,
  freeMaxScale: 1.25,
} as const;

/** GDD 6.3: near-imperceptible glitches of the title screen, in ticks. */
export const TITLE_GLITCH = {
  lookMinTicks: 9 * TICKS_PER_SECOND,
  lookMaxTicks: 14 * TICKS_PER_SECOND,
  lookDurationTicks: 8,
  logoMinTicks: 45 * TICKS_PER_SECOND,
  logoMaxTicks: 60 * TICKS_PER_SECOND,
  logoDurationTicks: 2,
} as const;

/** GDD 6.3: title screen palette and logo (logical px). */
export const TITLE_VIEW = {
  sky: 0x6ec6ff,
  grass: 0x3fa34d,
  grassTop: 0x6fd36f,
  cloud: 0xffffff,
  logoColor: '#ffd23f',
  logoStroke: '#2b1d0e',
  logoY: 40,
  grassY: 224,
  cloudSpeed: 6,
} as const;

/** F06B test room (also used as the stand-in for levels not implemented yet): 32 x 18 tiles. */
export const TEST_ROOM = { startCol: 2, startRow: 16, rows: 18, cols: 32 } as const;

/** Volume slider step, in percent. */
export const VOLUME_STEP = 5;

/** GDD 6.2: typewriter speed (characters per second) and sound interval (characters per blip) by speaker. */
export const DIALOGUE_SPEED = {
  pip: { cps: 40, blipEvery: 2 },
  sistema: { cps: 40, blipEvery: 3 },
  bullone: { cps: 28, blipEvery: 2 },
  marco: { cps: 55, blipEvery: 1 },
} as const;

/** Speed used for speakers that are not in {@link DIALOGUE_SPEED} (UI, site, titles). */
export const DIALOGUE_DEFAULT_SPEED = DIALOGUE_SPEED.sistema;

/** GDD 6.2: dialogue box position in stage px; level 2 moves it to the top left. */
export const DIALOGUE_BOX = {
  bottom: { x: 64, y: 488, w: 896, h: 128 },
  topLeft: { x: 24, y: 64, w: 512, h: 128 },
  /** From this level on the box is dark (GDD 6). */
  darkFromLevel: 8,
  /** Level where the box sits at the top left. */
  topLeftLevel: 2,
} as const;

/** GDD 6.2: speech bubble lifetime (ticks) and size. */
export const BUBBLE = {
  baseTicks: 4 * TICKS_PER_SECOND,
  perCharTicks: 3.6,
  maxLines: 2,
  /** Vertical gap above Pip's head, stage px. */
  gapAbove: 12,
} as const;

/** GDD 8.1: allowed player names, applied after `trim`. */
export const NAME_RULE = { maxLength: 16, pattern: /^[\p{L}\p{N} '-]{1,16}$/u } as const;
