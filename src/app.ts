/** Composition root: services, save, game state, stage, DOM panels and Phaser, wired together. */
import Phaser from 'phaser';
import {
  BUBBLE,
  LEVEL1,
  LEVEL2,
  LEVEL3,
  LEVEL4,
  LEVEL10,
  LEVEL5,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PHYSICS,
  POST_VIEW,
  SESSION,
  STAGE,
  AUDIO_MAJOR,
  AUDIO_SLOW_STOP_S,
} from './config';
import { makeInput } from './core/input';
import { createRng } from './core/rng';
import { createSaveStore } from './core/save/store';
import { createLeader } from './core/tabs/leader';
import { createDirector, DEFAULT_AUDIO_SETTINGS } from './audio/director';
import type { AudioEngine } from './audio/engine';
import { musicFor } from './audio/music-for';
import { mountOverlays } from './dom/ui/overlays';
import { el } from './dom/ui/dom';
import { createBubbles } from './dom/ui/bubble';
import { createDialogueUi } from './dom/ui/dialogue';
import { createNoteOverlay, type NoteId } from './dom/ui/note';
import { createPostNote } from './dom/ui/post-note';
import { createHintScheduler, type HintStep } from './core/hints/scheduler';
import { createConsoleMessages, type ConsoleMessages } from './console-api/messages';
import { createPipApi } from './console-api/pip';
import { createNameWindow } from './dom/ui/name';
import type { TextKey } from './i18n/keys';
import { createStepper } from './core/stepper';
import { createKeyReader } from './dom/keys';
import { createUi, type PanelId, type Ui } from './dom/ui/ui';
import { mountLangButton } from './dom/ui/lang-button';
import { mountStage, type Stage } from './dom/stage';
import { applyClosedEnding, createGameState, type GameState, type Screen } from './game/game-state';
import { createLevel1 } from './game/levels/l01/logic';
import { L02_HINTS } from './game/levels/l02/data';
import { createLevel2 } from './game/levels/l02/logic';
import { L03_HINTS } from './game/levels/l03/data';
import { createLevel3 } from './game/levels/l03/logic';
import { L04_HINTS } from './game/levels/l04/data';
import { createLevel4 } from './game/levels/l04/logic';
import { L05_HINTS } from './game/levels/l05/data';
import { L06_HINTS } from './game/levels/l06/data';
import { L07_HINTS } from './game/levels/l07/data';
import { L08_HINTS } from './game/levels/l08/data';
import { L09_HINTS } from './game/levels/l09/data';
import { createLevel9 } from './game/levels/l09/logic';
import { L10_HINTS } from './game/levels/l10/data';
import { createLevel10 } from './game/levels/l10/logic';
import { decideEnding } from './core/ending/detect';
import { createLevel5 } from './game/levels/l05/logic';
import { createLevel6 } from './game/levels/l06/logic';
import { createLevel7 } from './game/levels/l07/logic';
import { createLevel8 } from './game/levels/l08/logic';
import { createLevel6Single } from './game/levels/l06/single';
import { mountLevel6Panel } from './dom/ui/level6-panel';
import { mountFakeAlert } from './dom/ui/fake-alert';
import { mountCountdown } from './dom/ui/countdown';
import { createTitleScroller, formatCode, titleWindow } from './game/levels/l03/title-scroll';
import { createKeypad } from './dom/ui/keypad';
import { mountWidthHandle } from './dom/ui/width-handle';
import { mountSite } from './dom/site';
import { mountPagePip } from './dom/page-pip';
import type { LevelEvent, Room, WindowMetrics } from './game/room';
import { createTestRoom } from './game/test-room';
import { createTitleSchedule, type TitleFrame } from './game/title-schedule';
import { i18n, type Lang } from './i18n/i18n';
import { faviconCanvas, type FaviconKind } from './render/favicon';
import { BootScene } from './scenes/BootScene';
import {
  createGlitchDirector,
  type GlitchContext,
  type GlitchFrame,
  type GlitchTrigger,
} from './core/glitch/director';
import { mountFrameCrack } from './dom/ui/frame-crack';
import type { SceneBridge } from './scenes/bridge';
import { POST_SCENE_KEY, PostScene } from './scenes/PostScene';
import { LEVEL_SCENE_KEY, LevelScene, pipFrameKey } from './scenes/LevelScene';
import { TITLE_SCENE_KEY, TitleScene } from './scenes/TitleScene';
import type { AudioState } from './audio/engine';
import type { Services } from './services/types';

/** Options coming from the test build URL parameters (PIANO 2.2). */
export interface TestOptions {
  seed: number | null;
  manual: boolean;
  fast: boolean;
  level: number | null;
  checkpoint: string | null;
  lang: Lang | null;
  /** Multiplier of the hint times (test build only). */
  hintFactor: number | null;
  /** `nofx=1`: no GlitchDirector effect on screen (colour sample screenshots, PIANO 4). */
  noFx: boolean;
}

export interface App {
  readonly services: Services;
  readonly gameState: GameState;
  readonly ui: Ui;
  readonly stage: Stage;
  ready(): boolean;
  /** Test-only: texts drawn in the canvas by level 8. */
  level8Texts(): { comments: string[]; code: string[] } | null;
  /** Test-only: p95 of the last 600 tick durations (ms) and the objects alive in the level scene. */
  perf(): { tickMsP95: number; activeObjects: number };
  ticks(): number;
  room(): Room;
  /** Runs `n` fixed ticks regardless of real time (manual mode of the test API). */
  step(n: number): void;
  /** Input simulated by the test API, added to the real keyboard. */
  setSimulatedMask(mask: number): void;
  simulatedMask(): number;
  paused(): boolean;
  /** State of the tab election (GDD 7.4). */
  tabState(): string;
  /** Opens a dialogue (or appends lines to the open one). */
  openDialogue(keys: readonly TextKey[]): void;
  /** Key of the line on screen, or `null`. */
  dialogueKey(): TextKey | null;
  /** Runs `fn` when no dialogue is open (now, if none is). */
  whenDialogueEnds(fn: () => void): void;
  /** Advance key press. */
  advanceDialogue(): void;
  /** Shows a bubble above Pip. */
  showBubble(key: TextKey): void;
  /** Starts the hint step of a level (GDD 7.3); `null` outside levels. Restarting the same step keeps its time. */
  setHintStep(step: HintStep | null): void;
  /** Key H: repeats the last unlocked hint, or says there is none. */
  showLastHint(): void;
  hints(): { step: string; unlocked: 0 | 1 | 2 | 3 };
  /** Opens a note of Marco and records it as found (GDD 9.1). */
  openNote(id: NoteId): void;
  /** Console messages of the levels (GDD 9.2). */
  readonly consoleMessages: ConsoleMessages;
  /**
   * Name window (GDD 8.1): saves the name (or the default one) and opens `l01.twist.10` / `l01.twist.10_skip`.
   */
  askName(followUp?: readonly TextKey[]): void;
  /** Log of dialogue and name events, for the test API. */
  events(): string[];
  /** Current GlitchDirector frame and level override (test API). */
  glitch(): GlitchFrame;
  setGlitchContext(ctx: GlitchContext): void;
  triggerGlitch(t: GlitchTrigger): void;
  /** Audio state for the test API. */
  audio(): { state: AudioState; theme: string | null };
}

const sceneFor = (screen: Screen): string =>
  screen === 'level' ? LEVEL_SCENE_KEY : screen === 'post' ? POST_SCENE_KEY : TITLE_SCENE_KEY;

/** Frame with every visual effect off (test option `nofx`); the frame crack is kept. */
function withoutEffects(f: GlitchFrame): GlitchFrame {
  return {
    ...f,
    jitterX: 0,
    chroma: 0,
    bleed: { sat: 1, hue: 0 },
    scanline: null,
    blocks: [],
    quantize: null,
    vignette: 0,
    flash: null,
    ghostTrail: false,
    started: [],
  };
}

const PERF_SAMPLES = 600;

export function startApp(deps: { services: Services; test: TestOptions | null; audio: AudioEngine }): App {
  const { services, test } = deps;
  const root = document.querySelector<HTMLElement>('#stage');
  if (!root) throw new Error('missing #stage');

  // The session key must be read before it is written (GDD 8.10: closing detection).
  const sessionPresent = services.session.get(SESSION.key) !== null;
  services.session.set(SESSION.key, '1');
  const store = createSaveStore(services.local);
  const query = services.nav.params();
  /** Tab B of level 6 (GDD 8.6): the address carries `scheda=2` until the level ends. */
  let tabB = query.get('scheda') === '2';
  if (query.has('reset')) {
    // Hidden reset (GDD 10.4): wipe the save and carry on as a first launch.
    store.reset();
    query.delete('reset');
    services.nav.replaceParams(query);
  }
  const now = services.clock.now();
  const seed = (test?.seed ?? now) >>> 0;
  const loaded = store.load(seed, now);
  if (loaded.status === 'ok' && test?.level == null) {
    const lastHide = Number(services.local.get(SESSION.lastHideKey));
    const verdict = decideEnding({
      ending: loaded.save.ending,
      navType: services.nav.navType(),
      sessionPresent,
      mode: LEVEL10.detection,
      lastHide:
        services.local.get(SESSION.lastHideKey) === null || !Number.isFinite(lastHide) ? null : lastHide,
      now,
      reloadWindowMs: LEVEL10.reloadWindowMs,
    });
    if (verdict === 'closed') loaded.save = applyClosedEnding(store, loaded.save);
  }
  if (LEVEL10.detection === 'lastHide') {
    services.lifecycle.onPageHide(() => {
      if (gs.save().ending === 'armed') services.local.set(SESSION.lastHideKey, String(services.clock.now()));
    });
  }

  const suggested: Lang = services.nav.language().toLowerCase().startsWith('it') ? 'it' : 'en';
  const gs = createGameState({
    store,
    save: loaded.save,
    status: loaded.status,
    navType: services.nav.navType(),
    touchOnly: services.viewport.isTouchOnly(),
    framed: services.nav.isFramed(),
  });
  if (test?.level != null) {
    gs.jumpTo(test.level, test.checkpoint, test.lang ?? 'it', seed, now);
  }
  // The other half of level 6 opens straight into the level of the shared save.
  if (tabB && gs.screen() === 'title' && gs.save().level === 6 && gs.hasProgress()) gs.continueGame();
  i18n.setLang(loaded.status === 'ok' || test?.level != null ? gs.save().lang : (test?.lang ?? suggested));

  const director = createDirector({
    engine: deps.audio,
    clock: services.clock,
    rng: createRng(gs.save().seed).fork('audio'),
  });
  const applyAudioSettings = (): void => {
    const { music, sfx, muted } = gs.save().settings;
    director.settings({ ...DEFAULT_AUDIO_SETTINGS, music, sfx, muted });
  };
  applyAudioSettings();
  // Autoplay policies: the context is created and resumed on the first click or key.
  services.lifecycle.onUserLook(() => {
    director.unlock();
  });

  const zoom = STAGE.canvasWidth / LOGICAL_WIDTH;
  const stage = mountStage(root, services.viewport, i18n);
  mountLangButton(stage.headerTools, i18n);

  const keys = createKeyReader(window);
  // Test build only: durations of the last ticks, for the performance spec.
  const tickMs = new Float64Array(PERF_SAMPLES);
  let tickMsCount = 0;
  const stepper = createStepper(
    () => {
      if (test) {
        const t0 = performance.now();
        tick();
        tickMs[tickMsCount++ % PERF_SAMPLES] = performance.now() - t0;
      } else tick();
    },
    { manual: test?.manual ?? false },
  );
  /** Lifetime of a bubble (GDD 6.2): 4 s + 60 ms per character in the current language. */
  const bubbleTicks = (key: TextKey): number =>
    Math.round(
      BUBBLE.baseTicks +
        BUBBLE.perCharTicks * i18n.t(key, { name: gs.save().name ?? i18n.t('ui.name.default') }).length,
    );
  const schedule = createTitleSchedule(createRng(gs.save().seed).fork('title'));
  /** First room of a level built in this page counts as a page load (GDD 8.5); test jumps (`?level`) do not. */
  let pageLoad = test?.level == null;
  let levelStart: { loaded: boolean; flicker: boolean } = { loaded: false, flicker: false };
  /** Start imposed by a simulated reload (GDD 8.5 fallback). */
  let forcedStart: { loaded: boolean; flicker: boolean } | null = null;
  const room = createRoomHolder(() => {
    const save = gs.save();
    const coins = save.levelState.coins;
    if (gs.level() === 1) {
      return createLevel1({
        checkpoint: save.checkpoint,
        coins: typeof coins === 'number' ? coins : 0,
        completions: store.loadMeta().completions,
      });
    }
    if (gs.level() === 2) return createLevel2({ checkpoint: save.checkpoint, levelState: save.levelState });
    if (gs.level() === 3) {
      return createLevel3({
        checkpoint: save.checkpoint,
        levelState: save.levelState,
        rng: createRng(save.seed).fork('l03'),
        bubbleTicks,
      });
    }
    if (gs.level() === 4) {
      return createLevel4({
        checkpoint: save.checkpoint,
        levelState: save.levelState,
        bubbleTicks,
        handleAlways: LEVEL4.handleAlways,
      });
    }
    if (gs.level() === 5) {
      return createLevel5({
        checkpoint: save.checkpoint,
        levelState: save.levelState,
        start: levelStart,
        simulated: !store.available || LEVEL5.simulatedReload,
        bubbleTicks,
      });
    }
    if (gs.level() === 6) {
      if (save.levelState.single === true) {
        return createLevel6Single({ checkpoint: save.checkpoint, levelState: save.levelState });
      }
      return createLevel6({
        role: tabB ? 'B' : 'A',
        checkpoint: save.checkpoint,
        levelState: save.levelState,
        rng: createRng(save.seed).fork('l06'),
        manual: test?.manual ?? false,
        deps: {
          bus: services.bus,
          clock: services.clock,
          visibility: services.visibility,
          lifecycle: services.lifecycle,
        },
        bubbleTicks,
      });
    }
    if (gs.level() === 7) {
      return createLevel7({
        checkpoint: save.checkpoint,
        levelState: save.levelState,
        ghosts: save.ghosts,
        rng: createRng(save.seed).fork('l07'),
        bubbleTicks,
      });
    }
    if (gs.level() === 8) {
      return createLevel8({
        playerName: () => gs.save().name ?? i18n.t('ui.name.default'),
        checkpoint: save.checkpoint,
        levelState: save.levelState,
      });
    }
    if (gs.level() === 9) {
      return createLevel9({
        checkpoint: save.checkpoint,
        levelState: save.levelState,
        rng: createRng(save.seed).fork('l09'),
        echoes: save.ghosts.length,
        simulated: !store.available || LEVEL5.simulatedReload,
        bubbleTicks,
        manual: test?.manual ?? false,
        deps: {
          bus: services.bus,
          clock: services.clock,
          visibility: services.visibility,
          lifecycle: services.lifecycle,
        },
      });
    }
    if (gs.level() === 10) {
      return createLevel10({ checkpoint: save.checkpoint, levelState: save.levelState, start: levelStart });
    }
    return createTestRoom();
  });
  const glitchDirector = createGlitchDirector({
    rng: createRng(gs.save().seed).fork('glitch'),
    reduce: () => gs.save().settings.reduceGlitch,
  });
  const frameCrack = mountFrameCrack(stage.canvasHost);
  const site = mountSite({
    siteLayer: stage.siteLayer,
    canvasHost: stage.canvasHost,
    i18n,
    onLinkClick: () => {
      linkClicked();
    },
  });
  const pagePip = mountPagePip(stage.pageLayer, (key) => {
    const tex = game.textures.exists(key) ? game.textures.get(key).getSourceImage() : null;
    return tex instanceof HTMLCanvasElement || tex instanceof HTMLImageElement ? tex : null;
  });
  let glitchFrame: GlitchFrame = glitchDirector.tick();
  let simTicks = 0;
  let levelTicks = 0;
  let simMask = 0;
  let prevMask = 0;
  let titleFrame: TitleFrame = { looking: false, logoGlitch: false };
  let readyScene: string | null = null;
  let documentHidden = services.visibility.isHidden();
  const eventLog: string[] = [];
  const afterDialogue: (() => void)[] = [];
  /** Level 10: a waiting line held back while a hint bubble is visible. */
  let pendingWait: TextKey | null = null;

  const levelOpen = (): boolean => gs.screen() === 'level';
  const leader = createLeader({ bus: services.bus, clock: services.clock, lifecycle: services.lifecycle });
  const overlays = mountOverlays({ i18n, services, leader });
  overlays.setFramed(gs.screen() === 'iframe');
  const consoleMessages = createConsoleMessages({ console: services.console, i18n });
  /** Level 6 keeps running in a hidden tab: its unwatched time is measured with the clock (GDD 8.6). */
  const inLevel6 = (): boolean => levelOpen() && gs.level() === 6;
  /** Level 9 room 3 (GDD 8.9): a hidden tab is the mechanic, not a pause. */
  const inLeverRoom = (): boolean =>
    levelOpen() && gs.level() === 9 && room.current.view()?.level9?.room === 3;
  const halted = (): boolean =>
    ui.isOpen() ||
    stage.isTooSmall() ||
    (documentHidden && !inLevel6() && !inLeverRoom()) ||
    leader.isPaused();
  /** Logical pause: panels, small window, hidden tab, dialogues and the name window (GDD 6.2). */
  const paused = (): boolean =>
    halted() || dialogue.isOpen() || nameWindow.isOpen() || notes.isOpen() || fakeAlert.isOpen();
  const textParams = (): { name: string; n: number } => ({
    name: gs.save().name ?? i18n.t('ui.name.default'),
    n: room.current.view()?.level4?.largeN ?? LEVEL4.wideMin,
  });
  const syncKeys = (): void => {
    keys.setEnabled(
      !ui.isOpen() &&
        !leader.isPaused() &&
        !dialogue.isOpen() &&
        !nameWindow.isOpen() &&
        !notes.isOpen() &&
        !fakeAlert.isOpen(),
    );
  };
  // The panel layer is emptied by the panel stack, so dialogues, bubbles and the name window have their own.
  const keypadLayer = el('div', { class: 'stage-ui', testid: 'keypad-layer' });
  const dialogueLayer = el('div', { class: 'stage-ui', testid: 'dialogue-layer' });
  stage.root.append(keypadLayer, dialogueLayer);
  const keypad = createKeypad({
    i18n,
    layer: keypadLayer,
    sfx: (key) => {
      director.sfx(key);
    },
    blocked: () =>
      ui.isOpen() ||
      nameWindow.isOpen() ||
      leader.isPaused() ||
      stage.isTooSmall() ||
      dialogue.isOpen() ||
      notes.isOpen() ||
      fakeAlert.isOpen(),
    onSubmit: (digits) => {
      handleLevelEvents(room.current.keypadSubmit(digits));
    },
  });
  const fakeAlert = mountFakeAlert({
    layer: dialogueLayer,
    i18n,
    onButton: (b) => {
      eventLog.push(`alert:${b}`);
      handleLevelEvents(room.current.alertButton(b));
      syncAlert();
    },
  });
  const countdown = mountCountdown({
    layer: dialogueLayer,
    i18n,
    onReload: () => {
      eventLog.push('countdown:reload');
      handleLevelEvents(room.current.alertButton('reload'));
    },
  });
  const dialogue = createDialogueUi({
    i18n,
    layer: dialogueLayer,
    params: textParams,
    sfx: (key) => {
      director.sfx(key);
    },
    blocked: () => ui.isOpen() || nameWindow.isOpen() || leader.isPaused() || stage.isTooSmall(),
    instant: test?.fast ?? false,
    pipAnchor: () => (room.current.where() === 'canvas' ? pipAnchor() : null),
    onChange: (open, key) => {
      eventLog.push(open && key ? `dialogue:${key}` : 'dialogue:end');
      prevMask = 0;
      syncKeys();
      if (open && key) handleLevelEvents(room.current.dialogueLine(key));
      if (!open) {
        const run = afterDialogue.splice(0);
        run.forEach((fn) => {
          fn();
        });
        renderPage();
        syncAlert();
      }
    },
  });
  const bubbles = createBubbles({ i18n, layer: dialogueLayer, params: textParams });
  const hintBubbles = createBubbles({ i18n, layer: dialogueLayer, params: textParams, testid: 'hint' });
  const nameWindow = createNameWindow({ i18n, layer: dialogueLayer });
  const notes = createNoteOverlay({
    i18n,
    layer: dialogueLayer,
    sfx: (key) => {
      director.sfx(key);
    },
    instant: test?.fast ?? false,
    onClose: (id) => {
      // A key still held (E closes the note) must not count as a new press.
      prevMask = keys.mask() | simMask;
      eventLog.push(`note-close:${id}`);
      syncKeys();
    },
  });
  const postNote = createPostNote({
    i18n,
    layer: dialogueLayer,
    rng: createRng(seed).fork('post-note'),
    params: textParams,
    onOpen: () => {
      director.play({ id: 'ticket', bpm: POST_VIEW.musicBoxBpm, once: true });
      eventLog.push('post-note:open');
    },
    onClose: () => {
      director.play(null);
      eventLog.push('post-note:close');
    },
  });
  const hints = createHintScheduler({
    fast: () => gs.save().settings.fastHints,
    ...(test?.hintFactor != null ? { scale: test.hintFactor } : {}),
  });
  /** Head of Pip in bubble-layer px: in the canvas, or on the page (level 2). `null` when he is nowhere. */
  const pipAnchor = (): { x: number; y: number } | null => {
    const page = room.current.page();
    const p = room.current.pip();
    if (page && page.where !== 'canvas') {
      if (page.where === 'none') return null;
      // The bubble layer starts below the header (y 56).
      return { x: p.x + (PHYSICS.hitboxW * LEVEL2.physicsScale) / 2, y: p.y - STAGE.headerHeight };
    }
    const camX = room.current.view()?.cameraX ?? 0;
    const camY = room.current.view()?.cameraY ?? 0;
    const fit = stage.canvasFit();
    return {
      x: (p.x + PHYSICS.hitboxW / 2 - Math.round(camX)) * zoom * fit,
      y: (p.y - Math.round(camY)) * zoom * fit,
    };
  };
  /** Hints go to the top of the stage while Pip is outside the canvas (GDD 7.3). */
  const hintAnchor = (): { x: number; y: number } | null =>
    room.current.where() === 'canvas' ? pipAnchor() : null;
  const sayHint = (key: TextKey): void => {
    bubbles.hide();
    hintBubbles.show(key, {}, hintAnchor, 'ui.hint.label');
  };
  const showLastHint = (): void => {
    const last = hints.last();
    if (last === null) {
      bubbles.hide();
      hintBubbles.show('ui.hint.none', {}, hintAnchor);
    } else sayHint(last);
  };

  /** Opens a note of Marco and records it as found (GDD 9.1). */
  function openNote(id: NoteId): void {
    if (gs.noteFound(id)) eventLog.push(`note:${id}`);
    notes.open(id);
    syncKeys();
  }

  /** Click on the goal link of the site (GDD 8.2): ignored while a panel, a dialogue or a window is open. */
  function linkClicked(): void {
    if (!levelOpen() || paused()) return;
    const events = room.current.linkClicked();
    for (const e of events) {
      if (e.t === 'say' && e.key === 'l02.wait.01') eventLog.push('link:wait');
      if (e.t === 'dialogue' && e.keys[0] === 'l02.link.04') eventLog.push('link:ok');
    }
    handleLevelEvents(events);
    renderPage();
  }

  /** Carries out what the level asks for (GDD 8.1 sequence, checkpoints, deaths). */
  function handleLevelEvents(events: readonly LevelEvent[]): void {
    for (const e of events) {
      switch (e.t) {
        case 'sfx':
          director.sfx(e.key);
          break;
        case 'checkpoint':
          gs.saveCheckpoint(e.id, { coins: e.coins });
          eventLog.push(`checkpoint:${e.id}`);
          break;
        case 'flag':
          gs.saveCheckpoint(LEVEL1.flagCheckpointId, { coins: e.coins });
          hints.start(null);
          bubbles.hide();
          hintBubbles.hide();
          eventLog.push('flag');
          break;
        case 'death':
          gs.addDeath();
          eventLog.push('death');
          break;
        case 'music-stop':
          director.slowStop(AUDIO_SLOW_STOP_S);
          break;
        case 'dialogue': {
          const owner = room.current;
          dialogue.open(e.keys);
          afterDialogue.push(() => {
            if (room.current === owner) handleLevelEvents(owner.dialogueDone());
          });
          break;
        }
        case 'name-prompt': {
          const owner = room.current;
          eventLog.push('name-prompt');
          promptName((picked) => {
            if (room.current === owner) handleLevelEvents(owner.nameChosen(picked !== null));
          });
          break;
        }
        case 'glitch':
          glitchDirector.trigger(e.trigger);
          break;
        case 'music':
          director.play({ id: 'T5M' });
          services.clock.after(((AUDIO_MAJOR.bars * 4 * 60) / AUDIO_MAJOR.bpm) * 1000, () => {
            if (director.theme() === 'T5M') director.fadeOut(AUDIO_MAJOR.fadeS);
          });
          eventLog.push('music:major');
          break;
        case 'console':
          if (e.repeat === true) consoleMessages.say(e.key, e.params);
          else consoleMessages.once(e.key, e.params);
          break;
        case 'bubble':
          bubbles.show(e.key, {}, e.at === 'pip' ? pipAnchor : undefined, undefined, e.ticks);
          break;
        case 'keypad':
          keypad.showResult(e.result);
          eventLog.push(`keypad:${e.result}`);
          break;
        case 'note':
          openNote(e.id);
          break;
        case 'save':
          gs.saveCheckpoint(e.checkpoint, { ...e.levelState }, e.ghosts);
          eventLog.push(`save:${e.checkpoint ?? 'null'}`);
          break;
        case 'say':
          if (e.key.startsWith('l10.wait.') && hintBubbles.current() !== null) {
            // A hint is on screen: the waiting line comes right after it (queue of 1).
            pendingWait = e.key;
            break;
          }
          bubbles.show(e.key, {}, pipAnchor);
          eventLog.push(`bubble:${e.key}`);
          break;
        case 'hint-step':
          hints.start(e.id === null ? null : hintStep(e.id, gs.level()));
          if (e.id === null) hintBubbles.hide();
          break;
        case 'arm':
          gs.armEnding();
          director.fadeOut(LEVEL10.musicFadeS);
          eventLog.push('arm');
          chrome();
          break;
        case 'reload':
          eventLog.push(`reload:${e.mode}`);
          if (e.mode === 'real') services.nav.reload();
          else {
            // Fallback: the world is rebuilt as after a page load, after a black flicker.
            forcedStart = { loaded: true, flicker: true };
            gs.goto('level', gs.level() ?? 5);
          }
          break;
        case 'complete':
          eventLog.push('complete');
          if (tabB) {
            // The other half is done: its address goes back to the plain one.
            tabB = false;
            const p = services.nav.params();
            p.delete('scheda');
            services.nav.replaceParams(p);
          }
          gs.advanceLevel((gs.level() ?? 1) + 1);
          break;
      }
    }
  }

  /** Shows or hides the fake window of level 5 as the logic says; the keys follow. */
  function syncAlert(): void {
    countdown.render(levelOpen() ? (room.current.view()?.level9?.countdown ?? null) : null);
    const want = levelOpen() ? (room.current.view()?.level5?.alert ?? null) : null;
    const was = fakeAlert.isOpen();
    fakeAlert.render(want);
    if (was === (want !== null)) return;
    // A key still held (Enter closes the window) must not count as a new press.
    prevMask = keys.mask() | simMask;
    syncKeys();
  }

  /** Name window (GDD 8.1): saves the name (or the default one), then `then` decides what follows. */
  function promptName(then: (picked: string | null) => void): void {
    nameWindow.open((picked) => {
      gs.setName(picked ?? i18n.t('ui.name.default'));
      syncKeys();
      eventLog.push('name');
      then(picked);
    });
    syncKeys();
  }

  /** Cracks of the frame in level 2 (the logic decides how many); `null` elsewhere. */
  const crackLines = (): 0 | 1 | 2 | 3 | null => {
    const page = levelOpen() ? room.current.page() : null;
    return page ? (page.cracks as 0 | 1 | 2 | 3) : null;
  };
  const crackState = (lines: 0 | 1 | 2 | 3): GlitchFrame['frameCrack'] =>
    lines === 0 ? 'intact' : lines === 3 ? 'broken' : 'cracked';
  /** Tells the GlitchDirector the state of the frame before its tick; the lines are drawn after it. */
  function presetFrameCrack(): void {
    const lines = crackLines();
    if (lines !== null) glitchDirector.setFrameCrack(crackState(lines));
  }
  function applyFrameCrack(): void {
    const lines = crackLines();
    if (lines === null) frameCrack.set(glitchFrame.frameCrack);
    else frameCrack.set(crackState(lines), lines);
  }

  /** Draws the DOM of the page (site, canvas geometry, Pip of the page) from the logic. */
  function renderPage(): void {
    const page = levelOpen() ? room.current.page() : null;
    site.setVisible(page !== null);
    site.render(page);
    const p = page?.pip ?? null;
    pagePip.render(p, p ? pipFrameKey(p, simTicks) : '');
  }

  // Title of the tab (level 3, GDD 8.3): a window of 28 characters that scrolls one step at a time.
  const scroller = createTitleScroller();
  let titleOn = false;
  let lastWindow: string | null = null;
  let mirrorForced = false;
  let faviconKind: FaviconKind | null = null;
  let byeBlink = false;
  /** Level 10 with the ending armed (GDD 8.10). */
  const endingArmed = (): boolean => levelOpen() && gs.level() === 10 && gs.save().ending === 'armed';
  /** The browser trims and collapses the white space of the title. */
  const normTitle = (text: string): string => text.trim().replace(/\s+/g, ' ');
  const titleActive = (): boolean => levelOpen() && room.current.titleView()?.scroll === true;
  const syncMirror = (): void => {
    const view = levelOpen() ? room.current.titleView() : null;
    const show = titleOn && lastWindow !== null && (view?.mirror === true || mirrorForced);
    keypad.setMirror(show ? lastWindow : null);
  };
  /** Writes the window of the current step in the title (and in the mirror). */
  function emitTitleStep(): void {
    const view = room.current.titleView();
    if (!view) return;
    const full = i18n.t(view.scrollKey, { ...textParams(), code: formatCode(view.code) });
    const win = normTitle(titleWindow(full, scroller.step()));
    lastWindow = win;
    services.title.set(win);
    // Fallback (GDD 8.3): if the browser does not keep the title, the mirror becomes visible.
    if (normTitle(services.title.get()) !== win) mirrorForced = true;
    syncMirror();
  }
  /** Follows the logic: the scroll starts and stops, the keypad opens and closes. */
  function syncTitleState(): void {
    const active = titleActive();
    if (active && !titleOn) {
      titleOn = true;
      scroller.reset();
      emitTitleStep();
    } else if (!active && titleOn) {
      titleOn = false;
      lastWindow = null;
      chrome();
    }
    keypad.setOpen(levelOpen() && room.current.titleView()?.keypad === true);
    syncMirror();
    updateFavicon();
  }
  function updateFavicon(): void {
    const lvl = gs.level() ?? 1;
    const post = gs.screen() === 'post';
    const face = levelOpen() && (lvl >= 4 || room.current.titleView()?.face === true);
    // Level 10 armed: the face blinks every second on the wall clock (GDD 8.10).
    const kind: FaviconKind = post
      ? 'empty'
      : !face
        ? 'coin'
        : (endingArmed() ? byeBlink : Math.floor(simTicks / LEVEL3.faviconBlinkTicks) % 2 === 1)
          ? 'face-closed'
          : 'face';
    if (kind === faviconKind) return;
    faviconKind = kind;
    services.favicon.set(faviconCanvas(kind));
  }
  services.clock.every(LEVEL10.faviconBlinkMs, () => {
    byeBlink = !byeBlink;
    if (endingArmed()) updateFavicon();
  });
  // Hidden tab: the browser throttles the timers, so the title keeps scrolling from the clock.
  services.clock.every(LEVEL3.titleStepMs, () => {
    if (!titleOn || !documentHidden) return;
    scroller.advance();
    emitTitleStep();
  });

  // Level 4 (GDD 8.4): the world is as wide as the window; the canvas follows the logical width.
  const inLevel4 = (): boolean =>
    levelOpen() && (gs.level() === 4 || (gs.level() === 9 && room.current.view()?.level9?.room === 2));
  /** Levels that follow the window width (4, and room 2 of level 9): the window is read from the start. */
  const readsWindow = (): boolean => levelOpen() && (gs.level() === 4 || gs.level() === 9);
  let freeOn = false;
  const windowMetrics = (): WindowMetrics => {
    const size = services.viewport.size();
    return {
      w: size.w,
      h: size.h,
      availW: services.viewport.screenAvail().w,
      fullscreen: services.viewport.isFullscreen(),
    };
  };
  const widthHandle = mountWidthHandle({
    layer: stage.root,
    i18n,
    host: () => ({ left: stage.canvasHost.getBoundingClientRect().left, k: stage.canvasFit() }),
    onWidth: (v) => {
      if (!inLevel4()) return;
      handleLevelEvents(room.current.setVirtualWidth(v));
      syncCanvas();
    },
  });
  let canvasW: number = LOGICAL_WIDTH;
  function syncCanvas(): void {
    syncAlert();
    const wantFree = inLevel4();
    if (wantFree !== freeOn) {
      freeOn = wantFree;
      stage.setFreeWidth(wantFree);
    }
    const v = inLevel4() ? room.current.view()?.level4 : null;
    if (!v) {
      if (canvasW !== LOGICAL_WIDTH) {
        canvasW = LOGICAL_WIDTH;
        game.scale.resize(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
      stage.setCanvasBox(STAGE.canvasWidth, STAGE.canvasHeight);
      widthHandle.setVisible(false);
      return;
    }
    if (canvasW !== v.W) {
      canvasW = v.W;
      game.scale.resize(v.W, LOGICAL_HEIGHT);
    }
    const s4 = stage.freeLayout()?.scale ?? 1;
    const k = v.handle.active
      ? Math.min(1, (services.viewport.size().w - LEVEL4.handle.w * s4) / LEVEL4.handle.maxW)
      : 1;
    const boxW = v.W * zoom * k;
    const boxH = STAGE.canvasHeight * k;
    stage.setCanvasBox(boxW, boxH);
    widthHandle.setVisible(v.handle.active);
    widthHandle.place(boxW, STAGE.headerHeight + (boxH - LEVEL4.handle.h) / 2);
  }

  // Level 6 (GDD 8.6): link to the other half, single-tab button and status text.
  const level6Panel = mountLevel6Panel({
    layer: stage.root,
    i18n,
    params: () => services.nav.params(),
    onLinkClick: () => {
      if (inLevel6() && !paused()) handleLevelEvents(room.current.linkClicked());
    },
    onSingle: () => {
      if (!inLevel6()) return;
      const save = gs.save();
      gs.saveCheckpoint(save.checkpoint, { ...save.levelState, single: true });
      gs.goto('level', 6);
    },
  });
  function syncLevel6(): void {
    const v = inLevel6() ? room.current.view()?.level6 : null;
    if (!v) {
      level6Panel.render({ link: false, single: false, text: null });
      return;
    }
    const aid = hints.aidActive() && ['open', 'gate', 'bridge'].includes(hints.stepId());
    const offered =
      !v.single && v.status === 'active' && (v.singleOffered || aid || services.bus.transport === 'none');
    const text: TextKey | null =
      v.status === 'moved'
        ? 'ui.dup.moved'
        : v.status === 'doneOther'
          ? 'l06.done_other'
          : v.leftShown
            ? 'l06.left_a'
            : v.empty
              ? 'l06.b.empty'
              : null;
    level6Panel.render({ link: v.linkVisible, single: offered, text });
  }
  // A hidden tab gets no animation frames: its unwatched time still counts (never in manual mode).
  if (!(test?.manual ?? false)) {
    services.clock.every(1000, () => {
      if (!(inLevel6() || inLeverRoom()) || !room.current.poll) return;
      handleLevelEvents(room.current.poll());
      syncLevel6();
    });
  }

  function tick(): void {
    // The title scrolls even with a panel open, but only while the tab is visible.
    if (titleOn && !documentHidden && scroller.tick()) emitTitleStep();
    mainTick();
    syncCanvas();
    syncLevel6();
    syncTitleState();
  }

  function mainTick(): void {
    if (halted() && levelOpen()) return;
    simTicks++;
    keypad.tick();
    presetFrameCrack();
    glitchFrame = glitchDirector.tick();
    applyFrameCrack();
    if (levelOpen()) {
      bubbles.tick();
      hintBubbles.tick();
      if (pendingWait !== null && hintBubbles.current() === null) {
        bubbles.show(pendingWait, {}, pipAnchor);
        eventLog.push(`bubble:${pendingWait}`);
        pendingWait = null;
      }
      if (notes.isOpen()) {
        notes.tick();
        return;
      }
      if (dialogue.isOpen() || nameWindow.isOpen()) {
        dialogue.tick();
        return;
      }
      if (fakeAlert.isOpen()) return;
      const unlocked = hints.tick(true);
      if (unlocked !== null) {
        eventLog.push(`hint:${unlocked}`);
        sayHint(unlocked);
      }
      const mask = keys.mask() | simMask;
      levelTicks++;
      room.current.setAid(hints.aidActive());
      handleLevelEvents(room.current.tick(makeInput(mask, prevMask)));
      prevMask = mask;
      renderPage();
    } else {
      titleFrame = schedule.tick();
    }
  }

  const bridge: SceneBridge = {
    i18n,
    ticks: () => simTicks,
    titleFrame: () => titleFrame,
    room: () => room.current,
    levelNumber: () => (levelOpen() ? (gs.level() ?? 0) : 0),
    levelTicks: () => levelTicks,
    glitch: () => (test?.noFx ? withoutEffects(glitchFrame) : glitchFrame),
    reduceGlitch: () => gs.save().settings.reduceGlitch,
    sceneReady(key) {
      readyScene = key;
    },
    frame(delta) {
      stepper.advance(delta);
    },
  };

  const chrome = (): void => {
    const lvl = gs.level();
    const text =
      gs.screen() === 'level' && endingArmed()
        ? i18n.t('titolo.l10.bye', textParams())
        : gs.screen() === 'level'
          ? ui.current() === 'pause'
            ? i18n.t('titolo.paused')
            : i18n.t('titolo.level', { n: Math.max(lvl ?? 1, 1) })
          : gs.screen() === 'post'
            ? i18n.t('titolo.post')
            : i18n.t('titolo.menu');
    services.title.set(titleOn && lastWindow !== null ? lastWindow : text);
    updateFavicon();
  };

  const panelFor = (screen: Screen): PanelId | null => {
    switch (screen) {
      case 'mobile':
        return 'mobile';
      case 'lang':
        return 'lang';
      case 'photo':
        return 'photo';
      case 'title':
        return 'menu';
      default:
        return null;
    }
  };

  const ui = createUi({
    i18n,
    layer: stage.uiLayer,
    settings: () => gs.save().settings,
    hasProgress: () => gs.hasProgress(),
    isPostGame: () => gs.screen() === 'post',
    suggestedLang: () => suggested,
    actions: {
      mobileContinue: () => {
        gs.dismissMobile();
      },
      chooseLang: (lang) => {
        director.unlock();
        i18n.setLang(lang);
        gs.chooseLang(lang);
      },
      setLang: (lang) => {
        i18n.setLang(lang);
      },
      acknowledgePhoto: (reduce) => {
        gs.acknowledgePhoto(reduce);
      },
      afterPhoto: () => {
        gs.goto('title');
      },
      newGame: () => {
        gs.newGame(seed, services.clock.now());
      },
      continueGame: () => {
        gs.continueGame();
      },
      toTitle: () => {
        gs.toTitle();
      },
      resume: () => {
        ui.hide();
        chrome();
      },
      updateSettings: (patch) => {
        gs.updateSettings(patch);
        applyAudioSettings();
      },
    },
    onChange: () => {
      syncKeys();
      chrome();
    },
    onEscape: (current) => {
      if (current === 'pause' || (current === 'settings' && gs.screen() === 'post')) {
        ui.hide();
        chrome();
      } else if (current === null && gs.screen() === 'post' && !postNote.isOpen()) {
        // Reduced menu of the post-game (GDD 6.4): language, reduce glitches, mute.
        ui.show('settings');
        chrome();
      } else if (
        current === null &&
        levelOpen() &&
        !stage.isTooSmall() &&
        !nameWindow.isOpen() &&
        !notes.isOpen()
      ) {
        ui.show('pause');
        chrome();
      }
    },
  });

  const syncScreen = (): void => {
    if (!store.available) overlays.warnStorage();
    const screen = gs.screen();
    const panel = panelFor(screen);
    if (panel) ui.show(panel);
    else ui.hide();
    prevMask = 0;
    director.keepWhenHidden(inLevel6());
    director.play(
      screen === 'level' && gs.level() === 1 && gs.save().checkpoint === LEVEL1.flagCheckpointId
        ? null
        : musicFor(screen, gs.level(), gs.save().ending === 'armed'),
    );
    freeOn = screen === 'level' && gs.level() === 4;
    stage.setFreeWidth(freeOn);
    // In level 6 the tabs are told apart by the pair logic, not by the election of tab 'main'.
    leader.setExclusive(!(tabB || (screen === 'level' && gs.level() === 6)));
    if (screen === 'level') {
      const start = forcedStart ?? { loaded: pageLoad, flicker: false };
      forcedStart = null;
      pageLoad = false;
      levelStart = start;
      if (start.loaded && gs.level() === 5) gs.countReload();
      if (start.loaded && gs.level() === 5) consoleMessages.once('console.l05');
      room.reset();
      levelTicks = 0;
      if (gs.level() === 8) consoleMessages.once('console.l08.shortcut');
      hints.start(levelHints(gs.level(), gs.save().checkpoint));
      bubbles.hide();
      hintBubbles.hide();
      // GDD 7.5: reopening a saved level shows Pip's welcome-back line (levels 5 and 10 have their own).
      if (start.loaded && gs.save().checkpoint !== null && gs.level() !== 5 && gs.level() !== 10) {
        bubbles.show('sys.welcome_back.01', {}, pipAnchor);
      }
      if (gs.level() === 4 || gs.level() === 9) handleLevelEvents(room.current.setWindow(windowMetrics()));
    }
    syncCanvas();
    syncLevel6();
    renderPage();
    glitchDirector.setContext(
      screen === 'level' ? Math.max(gs.level() ?? 1, 1) : screen === 'post' ? 'post' : 'menu',
    );
    postNote.setActive(screen === 'post');
    dialogue.setLevel(screen === 'level' ? gs.level() : null);
    presetFrameCrack();
    applyFrameCrack();
    if (screen !== 'level') {
      bubbles.hide();
      hintBubbles.hide();
      hints.start(null);
    }
    syncTitleState();
    chrome();
  };

  i18n.onLangChange(({ lang }) => {
    gs.setLang(lang);
    chrome();
  });
  services.visibility.onChange((hidden) => {
    documentHidden = hidden;
    director.setHidden(hidden);
  });
  director.setHidden(documentHidden);
  director.keepWhenHidden(inLevel6());
  // M mutes or unmutes (GDD 5.1), unless the player is typing.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
      if (!(target instanceof HTMLInputElement && target.type === 'checkbox')) return;
    }
    gs.updateSettings({ muted: !gs.save().settings.muted });
    applyAudioSettings();
    ui.refresh();
  });

  // E or Enter opens the note of Pip in the post-game (GDD 10.1), unless a panel has the keyboard.
  window.addEventListener('keydown', (e) => {
    if ((e.code !== 'KeyE' && e.code !== 'Enter') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (gs.screen() !== 'post' || ui.isOpen() || postNote.isOpen()) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (
      target &&
      /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName) &&
      target.dataset.testid !== 'post-note'
    )
      return;
    e.preventDefault();
    postNote.open();
  });

  // H repeats the last unlocked hint (GDD 7.3), only while playing.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyH' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (!levelOpen() || paused()) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    showLastHint();
  });

  // Console (GDD 7.6, 9.2): hidden commands and boot messages.
  services.console.installGlobal(
    'pip',
    createPipApi({
      messages: consoleMessages,
      postGame: () => gs.screen() === 'post',
      reset: () => {
        store.reset();
        services.nav.reload();
      },
      level8: () => room.current.level8Hooks?.() ?? null,
    }),
  );
  if (gs.screen() === 'post') {
    consoleMessages.once('console.post.marco');
    consoleMessages.once('console.post.reset');
  } else {
    consoleMessages.once('console.boot.banner');
    consoleMessages.once('console.boot.marco');
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: stage.canvasHost,
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    pixelArt: true,
    backgroundColor: '#6ec6ff',
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE, zoom: STAGE.canvasWidth / LOGICAL_WIDTH },
    scene: [
      new BootScene(() => sceneFor(gs.screen())),
      new TitleScene(bridge),
      new LevelScene(bridge),
      new PostScene(bridge),
    ],
  });

  gs.changes.on(() => {
    const key = sceneFor(gs.screen());
    syncScreen();
    if (readyScene !== null && readyScene !== key) {
      readyScene = null;
      for (const s of [TITLE_SCENE_KEY, LEVEL_SCENE_KEY, POST_SCENE_KEY]) game.scene.stop(s);
      game.scene.start(key);
    }
  });
  syncScreen();
  services.viewport.onResize(() => {
    if (!readsWindow()) return;
    handleLevelEvents(room.current.setWindow(windowMetrics()));
    syncCanvas();
  });
  leader.onChange(syncKeys);
  leader.start();

  return {
    services,
    gameState: gs,
    ui,
    stage,
    ready: () => readyScene === sceneFor(gs.screen()),
    perf() {
      const n = Math.min(tickMsCount, PERF_SAMPLES);
      const sorted = Array.from(tickMs.subarray(0, n)).sort((a, b) => a - b);
      const lvl = game.scene.getScene(LEVEL_SCENE_KEY) as LevelScene | null;
      const active = lvl && game.scene.isActive(LEVEL_SCENE_KEY) ? lvl.children.length : 0;
      return { tickMsP95: sorted[Math.max(0, Math.ceil(n * 0.95) - 1)] ?? 0, activeObjects: active };
    },
    level8Texts() {
      const scene = game.scene.getScene(LEVEL_SCENE_KEY) as LevelScene | null;
      return scene && game.scene.isActive(LEVEL_SCENE_KEY) ? scene.level8Texts() : null;
    },
    ticks: () => simTicks,
    room: () => room.current,
    glitch: () => glitchFrame,
    setGlitchContext: (c) => {
      glitchDirector.setContext(c);
    },
    triggerGlitch: (t) => {
      glitchDirector.trigger(t);
    },
    step: (n) => {
      stepper.step(n);
    },
    setSimulatedMask(mask) {
      simMask = mask;
    },
    simulatedMask: () => simMask,
    paused,
    tabState: () => leader.state(),
    audio: () => ({ state: director.state(), theme: director.theme() }),
    openDialogue: (k) => {
      dialogue.open(k);
    },
    dialogueKey: () => dialogue.current(),
    whenDialogueEnds: (fn) => {
      if (dialogue.isOpen()) afterDialogue.push(fn);
      else fn();
    },
    advanceDialogue: () => {
      dialogue.advance();
    },
    showBubble: (key) => {
      bubbles.show(key, {}, pipAnchor);
    },
    setHintStep: (step) => {
      hints.start(step);
    },
    showLastHint,
    hints: () => ({ step: hints.stepId(), unlocked: hints.unlocked() }),
    openNote,
    consoleMessages,
    askName: (followUp = []) => {
      promptName((picked) => {
        dialogue.open([picked === null ? 'l01.twist.10_skip' : 'l01.twist.10', ...followUp]);
      });
    },
    events: () => [...eventLog],
  };
}

/** The room is recreated every time a level starts. */
function createRoomHolder(make: () => Room): { current: Room; reset(): void } {
  const holder = {
    current: make(),
    reset() {
      holder.current.dispose?.();
      holder.current = make();
    },
  };
  return holder;
}

/** Hint step of a level (GDD 7.3, 8.1); none once the flag sequence has started. */
function levelHints(level: number | null, checkpoint: string | null): HintStep | null {
  if (level === 1 && checkpoint !== LEVEL1.flagCheckpointId) {
    return { id: 'flag', keys: ['l01.hint.s1', 'l01.hint.s2', 'l01.hint.s3'] };
  }
  if (level === 2) return L02_HINTS[checkpoint === 'page' ? 'climb' : 'crack'];
  if (level === 5) return L05_HINTS[checkpoint === 'key' ? 'door' : 'key'];
  if (level === 4) return L04_HINTS[checkpoint === 'c1' ? 'rope' : 'beam'];
  if (level === 8) return checkpoint === 'door' ? L08_HINTS.loop : null;
  // Level 9 emits its own `hint-step` events, also when resuming.
  if (level === 9) return null;
  if (level === 3)
    return L03_HINTS[checkpoint === 'title' ? 'title' : checkpoint === 'gate' ? 'exit' : 'sneak'];
  return null;
}

/** Hint step started by a level event. */
function hintStep(
  id:
    | 'crack'
    | 'climb'
    | 'click'
    | 'sneak'
    | 'title'
    | 'exit'
    | 'beam'
    | 'rope'
    | 'key'
    | 'stuck'
    | 'door'
    | 'open'
    | 'gate'
    | 'bridge'
    | 'echo'
    | 'gravity'
    | 'name'
    | 'loop'
    | 'dodge'
    | 'wall'
    | 'lever'
    | 'reset'
    | 'throne'
    | 'close',
  level: number | null,
): HintStep {
  if (id === 'close') return L10_HINTS.close;
  if (
    id === 'dodge' ||
    id === 'wall' ||
    id === 'reset' ||
    id === 'throne' ||
    id === 'lever' ||
    (level === 9 && (id === 'title' || id === 'echo'))
  ) {
    return L09_HINTS[id];
  }
  if (id === 'echo') return L07_HINTS.echo;
  if (id === 'gravity' || id === 'name' || id === 'loop') return L08_HINTS[id];
  if (id === 'open' || id === 'gate' || id === 'bridge') return L06_HINTS[id];
  if (id === 'key' || id === 'stuck' || id === 'door') return L05_HINTS[id];
  if (id === 'beam' || id === 'rope') return L04_HINTS[id];
  return id === 'sneak' || id === 'title' || id === 'exit' ? L03_HINTS[id] : L02_HINTS[id];
}
