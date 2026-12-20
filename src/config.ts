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
