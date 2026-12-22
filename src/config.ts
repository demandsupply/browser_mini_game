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
/** GDD 5.4: T1 slows to a stop (and drops an octave) in this many seconds after the flag of level 1. */
export const AUDIO_SLOW_STOP_S = 2;
/** GDD 5.4: after the king steps aside T5 plays in D major for 8 bars (90 BPM, 4 beats each), then fades out in 4 s. */
export const AUDIO_MAJOR = { bars: 8, bpm: 90, fadeS: 4 } as const;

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
  /** Top y of the bottom box when it moves up so as not to cover Pip. */
  topY: 64,
  /** The box moves up when Pip's head is closer than this (stage px) above its top edge. */
  avoidMargin: 40,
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

/** GDD 4.3: per-level deterioration effects. Rates are events per minute; durations are in ticks. */
export interface LevelGlitch {
  readonly intensity: number;
  readonly jitter?: { readonly perMin: number; readonly amp: number };
  /** Constant chroma offset in px. */
  readonly chroma?: number;
  readonly bleed?: { readonly sat: number; readonly hue: number };
  readonly scanline?: { readonly perMin: number; readonly maxH: number };
  readonly blocks?: { readonly perMin: number; readonly max: number };
  readonly quantize?: number;
  readonly vignette?: number;
  readonly ghostTrail?: boolean;
  readonly flash?: { readonly everyS: number };
  readonly crack?: 'cracked';
}

export const GLITCH_LEVELS: Readonly<Record<number, LevelGlitch>> = {
  1: { intensity: 0 },
  2: { intensity: 0.15, crack: 'cracked', jitter: { perMin: 2, amp: 1 }, chroma: 1 },
  3: {
    intensity: 0.25,
    bleed: { sat: 0.9, hue: 5 },
    scanline: { perMin: 3, maxH: 6 },
    jitter: { perMin: 3, amp: 1 },
  },
  4: {
    intensity: 0.3,
    bleed: { sat: 0.9, hue: 5 },
    scanline: { perMin: 3, maxH: 6 },
    jitter: { perMin: 3, amp: 1 },
  },
  5: {
    intensity: 0.45,
    bleed: { sat: 0.75, hue: 10 },
    scanline: { perMin: 5, maxH: 8 },
    blocks: { perMin: 2, max: 1 },
    vignette: 0.2,
  },
  6: {
    intensity: 0.55,
    bleed: { sat: 0.75, hue: 10 },
    scanline: { perMin: 5, maxH: 8 },
    blocks: { perMin: 2, max: 1 },
    quantize: 16,
    vignette: 0.2,
  },
  7: {
    intensity: 0.7,
    bleed: { sat: 0.6, hue: 18 },
    scanline: { perMin: 8, maxH: 10 },
    blocks: { perMin: 6, max: 3 },
    quantize: 10,
    vignette: 0.35,
    ghostTrail: true,
    flash: { everyS: 20 },
  },
  8: { intensity: 0.6, scanline: { perMin: 4, maxH: 8 }, jitter: { perMin: 2, amp: 1 } },
  9: {
    intensity: 0.9,
    bleed: { sat: 0.5, hue: 25 },
    scanline: { perMin: 10, maxH: 12 },
    blocks: { perMin: 8, max: 4 },
    quantize: 8,
    chroma: 2,
    vignette: 0.45,
    ghostTrail: true,
    flash: { everyS: 15 },
  },
  10: { intensity: 0.1, vignette: 0.1 },
};

/** GDD 4.3: every other parameter of the GlitchDirector. */
export const GLITCH = {
  menuIntensity: 0.02,
  reduceIntensity: 0.15,
  reduceChroma: 1,
  reduceScanlinePerMin: 1,
  jitterTicks: 2,
  scanlineTicks: 3,
  scanlineMinH: 4,
  scanlineMinDx: 4,
  scanlineMaxDx: 16,
  blocksTicks: 4,
  blocksMinSize: 8,
  blocksMaxSize: 48,
  flashTicks: 2,
  /** Photosensitivity limiter (GDD 4.3): at most this many flashes in any window. */
  flashMaxPerWindow: 3,
  flashWindowTicks: TICKS_PER_SECOND,
  /** Random spread of the interval between two events of the same kind. */
  intervalSpread: 0.2,
  /** Level 1 / level 4 / level 10 one-off triggers. */
  turnChromaTicks: 20,
  resizeChromaTicks: 20,
  calmTicks: 4 * TICKS_PER_SECOND,
  calmIntensity: 0.3,
  /** Ghost trail alphas (GDD 4.3). */
  ghostAlphas: [0.3, 0.2, 0.1],
  /** Intensity ramp of level 1 after the flag. */
  level1Intensity: 0.15,
} as const;

/** GDD 3.4 / 8.1: level 1 numbers (ticks unless noted). */
export const LEVEL1 = {
  blobbo: {
    w: 12,
    h: 10,
    speed: 30,
    /** Pip's bounce after a stomp (px/s). */
    stompBounce: -260,
    squashTicks: 30,
    /** Horizontal push of the S3 aid (side contact = bounce back), px/s. */
    aidPush: 90,
    aidBounce: -200,
    /** Pip's feet must be at most this far below the top of the Blobbo to count as a stomp (px). */
    stompTolerance: 6,
  },
  coin: { size: 8 },
  /** Respawn delay after dying (0.5 s). */
  deathTicks: 30,
  /** Flag pole hitbox (4 x 96 px) and the cell it is drawn from. */
  pole: { w: 4, h: 96 },
  slideTicks: 36,
  /** `l01.clear`: still for 1 s, then one letter every 80 ms. */
  clearHoldTicks: 60,
  letterFallTicks: 5,
  clearMaxLetters: 19,
  silenceTicks: 120,
  /** Pip walks one tile to the right by himself. */
  walkPx: 16,
  /** Banner `lvl.banner` (1.5 s) and the start bubble (shown after it for 3 s). */
  bannerTicks: 90,
  startBubbleTicks: 180,
  /** Camera dead zone (px) and the line of Pip that makes the glitch start. */
  cameraDeadZone: 48,
  /** Dialogue line on which Pip looks at the player and the only glitch fires (GDD 8.1). */
  lookLine: 'l01.twist.05',
  /** The line shown after `l01.twist.07`: the console message is printed when it appears (GDD 9.2). */
  consoleLine: 'l01.twist.08',
  /** Checkpoint ids saved in the slot. */
  checkpointId: 'c1',
  flagCheckpointId: 'flag',
} as const;

/** Sky colour of each level (GDD 4.2: palette A for level 1, palette B from level 2). */
export const LEVEL_SKY: Readonly<Record<number, number>> = {
  0: 0x6ec6ff,
  1: 0x6ec6ff,
  2: 0x7fb8d9,
  3: 0x7fb8d9,
  4: 0x7fb8d9,
  5: 0x4a4e69,
  6: 0x4a4e69,
  7: 0x4a4e69,
  8: 0x0b0f14,
  9: 0x1a0f14,
  10: 0xf4f1ea,
};

/** GDD 8.2: level 2 numbers (ticks unless noted; positions in stage px). */
export const LEVEL2 = {
  /** 1 s of continuous push makes a crack. */
  pushTicks: 60,
  /** The canvas shrinks in 0.8 s. */
  shrinkTicks: 48,
  /** The site recomposes in 0.8 s. */
  regroupTicks: 48,
  /** The link trembles for 0.3 s by +-2 px. */
  shakeTicks: 18,
  shakeStepTicks: 2,
  shakePx: 2,
  /** The link outline goes 1 -> 3 -> 1 px at 1 Hz. */
  pulsePeriod: 60,
  physicsScale: 2,
  /** Hitbox of Pip on the page at the start of part B (feet on the top of the footer). */
  pageStart: { x: 542, y: 594 },
  canvasFull: { x: 0, y: 56, w: 1024, h: 576 },
  canvasSmall: { x: 24, y: 328, w: 512, h: 288 },
  /** HUD tremor: `px` for `ticks` ticks every `period` ticks. */
  hudJitter: { px: 1, ticks: 3, period: 45 },
  /** Help arrow blinks at 1 Hz. */
  arrowPeriod: 30,
  /** Intro bubble delay (after the banner) and the hint times of the click step (seconds). */
  bannerTicks: 90,
  clickHintSeconds: [20, 45, 90],
  /** Visitor counter after Pip lands on it. */
  counterBefore: 3,
  counterAfter: 4,
  pageWidth: 1024,
  pageHeight: 640,
  /** Gap used to decide that Pip stands on an element (px). */
  supportEps: 0.01,
} as const;

/** GDD 8.3: level 3 numbers (ticks unless noted; positions in logical px). */
export const LEVEL3 = {
  /** Lamp on the ceiling. */
  lamp: { x: 248, y: 24 },
  /** The searchlight: centre of the cone on the floor `center + amp * sin(2 pi t / periodSec)`. */
  light: {
    center: 232,
    amp: 160,
    periodSec: 6,
    half: 20,
    aidHalf: 14,
    margin: 5,
    /** Speed of the light with the S3 aid (50%). */
    aidSpeed: 0.5,
    floorY: 240,
    color: 0xfff3b0,
    alpha: 0.35,
  },
  bannerTicks: 90,
  deathTicks: 30,
  kingLeaveTicks: 60,
  /** px per tick while King Bolt walks away. */
  kingSpeed: 0.5,
  climbTicks: 60,
  descendTicks: 60,
  /** The keypad stays open this long after the right code. */
  keypadHoldTicks: 30,
  gateTicks: 36,
  /** `ui.keypad.wrong` stays on the display this long. */
  wrongTicks: 60,
  /** Y of Pip's hitbox above the canvas while he is in the tab title. */
  aboveY: -16,
  titleWidth: 28,
  titleStepTicks: 15,
  titleStepMs: 250,
  /** Open and closed eyes of the favicon alternate every 3 s. */
  faviconBlinkTicks: 180,
  /** Fallback (GDD 8.3): the mirror of the title is always visible. */
  mirrorAlways: false as boolean,
  codeLength: 4,
  brick: { color: 0xc9a27e, alpha: 0.18 },
  /** Keypad box and title mirror in stage px. */
  keypadBox: { x: 352, y: 140, w: 320, h: 340 },
  mirrorBox: { x: 352, y: 488, w: 320, h: 40 },
} as const;

/** GDD 8.4: level 4 numbers (ticks unless noted; positions in logical px). */
export const LEVEL4 = {
  /** `innerWidth` thresholds in CSS px. */
  narrowMax: 800,
  wideMin: 1150,
  /** Small-screen case: wide from this width when the window fills the screen. */
  wideSmallMin: 950,
  screenMargin: 40,
  /** The beam takes this many ticks to bend or to straighten (0.4 s). */
  archTicks: 24,
  /** Minimum gap (ticks, 2 s) between two console messages about the width thresholds (GDD 9.2). */
  consoleGapTicks: 120,
  /** Lift of the bent beam in px (bottom 232 -> 200). */
  archLift: 32,
  bannerTicks: 90,
  deathTicks: 30,
  kingFadeTicks: 30,
  /** "Approach" distance in px (2 tiles). */
  approachPx: 32,
  /** Pip is at a point when his centre is within this distance. */
  reachPx: 8,
  /** Virtual width of the handle (ripiego), in window px. */
  handle: { minW: 480, maxW: 1400, w: 24, h: 120 },
  /** Fallback (GDD 8.4): the handle is there from the start. */
  handleAlways: false as boolean,
  beamColor: '#c68642',
  beamNail: '#5f6b78',
  beamThickness: 8,
  ropeColor: '#e0c9a6',
  ropeThickness: 2,
  ropeSag: 40,
  knotEvery: 16,
} as const;

/** GDD 8.5: level 5 numbers (ticks unless noted; positions in px). */
export const LEVEL5 = {
  bannerTicks: 90,
  /** One brick of the bridge falls every 5 ticks (80 ms), from the right. */
  brickEvery: 5,
  collapse01At: 30,
  collapse02At: 150,
  /** `l05.stuck.01` comes 4 s after the last brick. */
  stuckDelay: 240,
  deathTicks: 30,
  flickerTicks: 30,
  reachPx: 8,
  signPx: 16,
  brickFallTicks: 12,
  brickFallSpeed: 3,
  keyBob: { amp: 1, period: 60 },
  /** Fallback (GDD 8.5): the reload button is there from the start and the reload is simulated. */
  simulatedReload: false as boolean,
} as const;

/** GDD 8.6: level 6 numbers (ticks unless noted; times in ms; lengths in px or tiles). */
export const LEVEL6 = {
  bannerTicks: 90,
  /** The gate rises 1 tile per second while A is unwatched: 4 s cumulative. */
  gateTicks: 240,
  /** The bridge grows 4 tiles per second while B is unwatched: 3 s cumulative. */
  bridgeTicks: 180,
  gateTiles: 4,
  bridgeTiles: 12,
  /** Most unwatched ticks added in one go (GDD 8.6). */
  maxAddTicks: 600,
  /** An unwatched period of at least 1 s makes the statues move. */
  statueMinTicks: 60,
  statueRange: 3,
  ackTimeoutMs: 2000,
  byeGraceMs: 3000,
  peerProbeMs: 3000,
  helloTimeoutMs: 10000,
  helloFails: 2,
  signPx: 16,
  reachPx: 8,
  nearGateTiles: 2,
  deathTicks: 30,
  /** Single-tab fallback (GDD 8.6): 64 columns; the screen fades in 0.3 s to 80% black while C is held. */
  single: { cols: 64, fadeTicks: 18, darkAlpha: 0.8 },
} as const;

/** Level 7, "Eco" (GDD 8.7). */
export const LEVEL7 = {
  /** A cycle lasts 25 s. */
  cycleTicks: 1500,
  /** The cycle banner stays 1 s. */
  bannerTicks: 60,
  /** Bits recorded per tick: left, right, jump, interact. */
  recordMask: 15,
  /** Guided echoes fallback (GDD 8.7): off by default; the aid of S3 or the saved state turn it on. */
  guided: false as boolean,
  /** Thickness of the plates (solid from above). */
  plateH: 4,
  /** Proximity (Chebyshev, in tiles) that triggers the plates bubbles. */
  nearTiles: 3,
  /** Lifetime of a bubble when the application does not provide one. */
  bubbleTicks: 180,
  clock: { size: 16, color: '#22d3ee', y: 4, flickerSeconds: 5 },
  banner: { size: 16, y: 40 },
  /** Echoes: all colored `#9be7ff`, alpha 0.45; ancestors `#c8c8c8` (GDD 3.1). */
  echoAlpha: 0.45,
  echoTint: 0x9be7ff,
  ancestorTint: 0xc8c8c8,
  ancestors: {
    count: 20,
    /** Each path lasts 4 s. */
    periodTicks: 240,
    /** Alpha in cycle 1 and from cycle 2 on. */
    alpha: [0.18, 0.1],
    /** Candidate cells are in columns 1 to 30. */
    colMin: 1,
    colMax: 30,
    paths: {
      /** Run 2 tiles: out in `move` ticks, pause, back, pause. */
      run: { tiles: 2, move: 60, pause: 60 },
      /** One jump in place: height px and duration in ticks. */
      jump: { height: 20, ticks: 36 },
      /** Two hops starting at the given ticks. */
      hops: { height: 10, ticks: 24, starts: [0, 40] },
      /** Facing flips every `every` ticks. */
      turn: { every: 120 },
    },
  },
} as const;

/** Level 8, "Sorgente" (GDD 8.8): the code tower. Positions in px unless noted. */
export const LEVEL8 = {
  /** Code cells: 8 x 16 px (VT323). */
  cellW: 8,
  cellH: 16,
  cols: 64,
  rows: 64,
  /** Pip starts here (left of the hitbox), standing on the floor. */
  spawnX: 16,
  /** Row of the floor bar, of the two barriers and the gaps (first and last column, inclusive). */
  floorRow: 63,
  doorBarrier: { row: 36, gap0: 40, gap1: 47 },
  cageBarrier: { row: 19, gap0: 26, gap1: 33 },
  /** Exit door `D`: x, first row (two rows tall). */
  exit: { x: 240, row: 14 },
  /** The values the gravity can have (console and landing). */
  gravityValues: [1400, 700],
  /** Highlight of the editable values: alpha range and period (ticks). */
  pulse: { min: 0.4, max: 0.8, periodTicks: 120 },
  /** Rewriting animation of a value (0.3 s). */
  rewriteTicks: 18,
  /** Font size that gives 8 px cells with VT323. */
  fontSize: 20,
  /** Lifetime of a bubble without a per-language duration (ticks). */
  bubbleTicks: 180,
  /** Column where the comments of Marco start. */
  commentCol: 2,
  /** Marco's portrait (16 x 16 drawn at 2x): position and scale. */
  portrait: { x: 200, y: 192, scale: 2 },
  /** Distances (rows) that start the dialogue of the loop and the bubble of the portrait. */
  loopNearRows: 3,
  portraitNearRows: 2,
  /** Row of the portrait (comment `l08.c14`). */
  portraitRow: 13,
  /** Where Pip restarts from a checkpoint: line number and x of the left of the hitbox. */
  restart: { door: { line: 6, x: 280 }, cage: { line: 8, x: 232 } },
  colors: {
    background: 0x0b0f14,
    floor: 0x1c2430,
    text: '#d6deeb',
    keyword: '#ff6b8b',
    string: '#ffd580',
    number: '#7fdbca',
    comment: '#637777',
    door: 0xff6b8b,
    cage: 0x7fdbca,
  },
} as const;

/** GDD 8.9: level 9, room 1 (the arena): trial 1 (bolts) and the numbers of trial 2. Ticks unless noted; px of the stage. */
export const LEVEL9 = {
  bannerTicks: 90,
  /** The king announces the wave and aims this long before the first bolt. */
  leadTicks: 60,
  /** Pause between waves (2 s). */
  gapTicks: 120,
  /** Pause after a hit before the wave restarts. */
  hitPauseTicks: 120,
  waves: [
    { count: 5, interval: 72, shock: false },
    { count: 8, interval: 48, shock: false },
    { count: 10, interval: 48, shock: true },
  ] as readonly { readonly count: number; readonly interval: number; readonly shock: boolean }[],
  /** Flight of a bolt in ticks (1.2 s); with the S3 aid 1.6 s. */
  flightTicks: 72,
  aidFlightTicks: 96,
  /** Centre of the bolt at the throw (projectile of frame `throw` f2) and of its landing. */
  origin: { x: 448, y: 126 },
  landY: 236,
  vy0: -200,
  /** Half side of the 6 x 6 hitbox of a bolt. */
  boltHalf: 3,
  /** Vertical speed after the bounce, as a fraction of the impact speed. */
  bounceFactor: 0.35,
  /** The throw animation starts this many ticks before the bolt leaves and lasts `throwAnimTicks`. */
  throwLeadTicks: 15,
  throwAnimTicks: 23,
  shock: {
    firstTick: 180,
    everyTicks: 180,
    size: 8,
    startX: 352,
    speed: 2,
    floorY: 240,
    endX: 16,
  },
  hit: { vx: 150, vy: -180, stunTicks: 18, hurtTicks: 24 },
  /** Fallbacks (GDD 8.9): the S3 aid active from the start; the title mirror always visible. */
  aidFromStart: false as boolean,
  mirrorAlways: false as boolean,
  /** Room 3 (the lever): the unwatched time that makes the king leave, the bridge, and the fallback key C. */
  room3: {
    /** Cumulative unwatched ticks (2 s) after which the king moves. */
    unwatchedTicks: 120,
    /** The bridge extends in 1 s. */
    bridgeTicks: 60,
    bridgeTiles: 8,
    deathTicks: 30,
    /** Distance (px) from the centre of the lever at which E works. */
    reachPx: 12,
    /** Fallback (GDD 8.9): the key C (eyes closed) works from the start instead of with the S3 aid. */
    eyesFromStart: false as boolean,
    fadeTicks: 18,
    darkAlpha: 0.8,
  },
  /** Room 4 (the reset): the countdown starts at `from` and drops one number per `secondTicks`; it freezes at 1. */
  room4: { from: 10, secondTicks: 60 },
  /** Room 5 (the echoes): 7 ghosts, one every 0.3 s, after 1 s on the base; step `i` is at column `col0 + colStep * i`. */
  room5: {
    ghosts: 7,
    standTicks: 60,
    everyTicks: 18,
    col0: 9,
    colStep: 2,
    platformH: 4,
    /** Alpha of the ancestors when there is no saved echo (they are the steps and must be visible). */
    ancestorAlpha: 0.45,
  },
  /** Room 6 (the throne): the line of code, the bow and the music that follows. */
  room6: {
    /** Line `const KING_MUST_WIN = true;`: left, top, width (27 chars x 8 px) and height in px. */
    line: { x: 160, y: 144, w: 216, h: 16 },
  },
} as const;

/** GDD 8.10: level 10, "Esci". Ticks unless noted; px of the stage. */
export const LEVEL10 = {
  /** Closing detection: `nav` (navigation type) or the GDD fallbacks `session` and `lastHide`. */
  detection: 'nav' as 'nav' | 'session' | 'lastHide',
  /** `lastHide` mode: a load within this window of the last hide counts as a reload. */
  reloadWindowMs: 3000,
  /** Pip starts above P and falls. */
  spawnY: -32,
  /** Pause between landing and the dialogue. */
  talkDelayTicks: 60,
  /** Pip waves for 4 s after the armed line. */
  waveTicks: 240,
  /** A waiting line every 45 s of visible tab. */
  waitEveryTicks: 2700,
  faviconBlinkMs: 1000,
  /** Music fade at the arming (s). */
  musicFadeS: 6,
  /** Invisible walls: the left one ends at x = 32, the right one starts at x = 480. */
  wallLeft: 32,
  wallRight: 480,
  wallTop: -256,
  floorY: 240,
  floorColour: 0xc8c3b8,
  pipDesaturate: 0.3,
} as const;

/** GDD 10.1: post-game scene (level 1, first screen, greyscale) and the note of Pip. */
export const POST_VIEW = {
  /** Columns of level 1 shown (0-31). */
  cols: 32,
  /** Tile position of Pip's note (Pip's start). */
  noteCol: 2,
  noteRow: 14,
  /** Note sprite scale (10 x 12 -> 20 x 24 logical px). */
  noteScale: 2,
  /** Vertical float of the note (logical px) and its period (ticks). */
  floatAmp: 2,
  floatPeriodTicks: 90,
  /** Each handwritten line is rotated by a random angle within +/- this many degrees. */
  lineTiltDeg: 0.5,
  paper: '#fffdf5',
  ink: '#2b1d0e',
  inkSizePx: 22,
  /** Theme request of the music box (GDD 5.4). */
  musicBoxBpm: 70,
} as const;
