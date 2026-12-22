import { createEventBus, type EventBus } from '../core/events';
import { defaultSave, type GhostRecording, type LevelId, type SaveV1 } from '../core/save/schema';
import type { LoadStatus, SaveStore } from '../core/save/store';
import type { Lang } from '../i18n/i18n';
import type { NavType } from '../services/types';

/** Global screens (PIANO 2.3). `level` 0 is the F06B test room. */
export type Screen = 'lang' | 'photo' | 'title' | 'level' | 'post' | 'mobile' | 'iframe';

export type Settings = SaveV1['settings'];

export interface GameStateOptions {
  store: SaveStore;
  save: SaveV1;
  status: LoadStatus;
  navType: NavType | null;
  touchOnly: boolean;
  framed: boolean;
}

export interface GameStateChange {
  screen: Screen;
  level: number | null;
}

export interface GameState {
  readonly changes: EventBus<GameStateChange>;
  save(): SaveV1;
  screen(): Screen;
  /** 0 = test room, 1-10 = real level, null outside a level. */
  level(): number | null;
  hasProgress(): boolean;
  /** Screen shown when the game was opened with the "try anyway" gate dismissed. */
  dismissMobile(): void;
  goto(screen: Screen, level?: number | null): void;
  /** Language chosen on the first screen: persists it and moves to the next onboarding step. */
  chooseLang(lang: Lang): void;
  /** Language changed anywhere else (button, settings). */
  setLang(lang: Lang): void;
  /** Photosensitivity warning confirmed; `reduce` turns "reduce glitches" on. */
  acknowledgePhoto(reduce: boolean): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Records a note of Marco as read (GDD 9.1); true when it was new. */
  noteFound(id: string): boolean;
  /** Stores the player's name (GDD 8.1) and saves. */
  setName(name: string): void;
  /** Saves a checkpoint of the current level with its level state (GDD 7.1). */
  saveCheckpoint(
    id: string | null,
    levelState: Record<string, unknown>,
    ghosts?: readonly GhostRecording[],
  ): void;
  /** Counts a death (GDD 8.0). */
  addDeath(): void;
  /** Moves on to the next level without a loading screen (GDD 8.1): fresh checkpoint and level state. */
  advanceLevel(next: number): void;
  /** Level 10: arms the ending in a single write (GDD 8.10). */
  armEnding(): void;
  /** Counts a page load of level 5 (GDD 8.5: every load there increments `stats.reloads`). */
  countReload(): void;
  /** Starts from scratch keeping language, warning acknowledgement and settings (GDD 6.3). */
  newGame(seed: number, now: number): void;
  continueGame(): void;
  toTitle(): void;
  /** Test hook: jumps to a level with a coherent save (PIANO 2.2). */
  jumpTo(level: number, checkpoint: string | null, lang: Lang, seed: number, now: number): void;
}

function copyGhost(g: GhostRecording): GhostRecording {
  return { cycle: g.cycle, ticks: g.ticks, rle: g.rle.map(([m, c]) => [m, c]) };
}

/** True when the save holds a game in progress (GDD 6.3 "Continua"). */
export function saveHasProgress(save: SaveV1): boolean {
  return (
    save.ending !== 'done' &&
    (save.level > 1 ||
      save.checkpoint !== null ||
      save.name !== null ||
      save.notesFound.length > 0 ||
      save.stats.playMs > 0 ||
      save.levelState.entered === true)
  );
}

/** First screen, from the loaded save (GDD 6.1; reload resumes a game in progress, PIANO F06B). */
export function initialScreen(o: GameStateOptions): Screen {
  if (o.touchOnly) return 'mobile';
  if (o.status !== 'ok') return 'lang';
  if (!o.save.photosensitivityAck) return 'photo';
  if (o.save.ending === 'done') return 'post';
  if (o.save.ending === 'armed') return 'level';
  if (o.navType === 'reload' && saveHasProgress(o.save)) return 'level';
  return 'title';
}

/** The tab was closed after the ending was armed: the game is finished (GDD 8.10). Call once, before `createGameState`. */
export function applyClosedEnding(store: SaveStore, save: SaveV1): SaveV1 {
  const done: SaveV1 = { ...save, ending: 'done' };
  store.write(done);
  store.incrementCompletions();
  return done;
}

export function createGameState(o: GameStateOptions): GameState {
  let save = o.save;
  let screen: Screen = o.framed ? 'iframe' : initialScreen(o);
  let level: number | null = screen === 'level' ? save.level : null;
  const changes = createEventBus<GameStateChange>();

  const persist = (): void => {
    o.store.write(save);
  };
  const go = (next: Screen, nextLevel: number | null = null): void => {
    screen = next;
    level = next === 'level' ? nextLevel : null;
    changes.emit({ screen, level });
  };
  const afterOnboarding = (): Screen => (save.ending === 'done' ? 'post' : 'title');

  return {
    changes,
    save: () => save,
    screen: () => screen,
    level: () => level,
    hasProgress: () => saveHasProgress(save),
    dismissMobile() {
      if (screen !== 'mobile') return;
      if (o.status !== 'ok') go('lang');
      else if (!save.photosensitivityAck) go('photo');
      else go(afterOnboarding());
    },
    goto: go,
    chooseLang(lang) {
      save = { ...save, lang };
      persist();
      go(save.photosensitivityAck ? afterOnboarding() : 'photo');
    },
    setLang(lang) {
      if (save.lang === lang) return;
      save = { ...save, lang };
      persist();
    },
    acknowledgePhoto(reduce) {
      save = {
        ...save,
        photosensitivityAck: true,
        settings: { ...save.settings, reduceGlitch: reduce || save.settings.reduceGlitch },
      };
      persist();
    },
    noteFound(id) {
      if (save.notesFound.includes(id)) return false;
      save = { ...save, notesFound: [...save.notesFound, id] };
      persist();
      return true;
    },
    setName(name) {
      save = { ...save, name };
      persist();
    },
    saveCheckpoint(id, levelState, ghosts) {
      save = { ...save, checkpoint: id, levelState, ...(ghosts ? { ghosts: ghosts.map(copyGhost) } : {}) };
      persist();
    },
    addDeath() {
      save = { ...save, stats: { ...save.stats, deaths: save.stats.deaths + 1 } };
      persist();
    },
    armEnding() {
      save = { ...save, checkpoint: 'armed', levelState: { entered: true, talk: true }, ending: 'armed' };
      persist();
    },
    countReload() {
      save = { ...save, stats: { ...save.stats, reloads: save.stats.reloads + 1 } };
      persist();
    },
    advanceLevel(next) {
      save = {
        ...save,
        level: Math.min(Math.max(next, 1), 10) as LevelId,
        checkpoint: null,
        levelState: { entered: true },
      };
      persist();
      go('level', next);
    },
    updateSettings(patch) {
      save = { ...save, settings: { ...save.settings, ...patch } };
      persist();
    },
    newGame(seed, now) {
      const fresh = defaultSave(seed, now);
      save = {
        ...fresh,
        lang: save.lang,
        photosensitivityAck: save.photosensitivityAck,
        settings: save.settings,
        levelState: { entered: true },
      };
      persist();
      go('level', 1);
    },
    continueGame() {
      go('level', save.level);
    },
    toTitle() {
      go('title');
    },
    jumpTo(target, checkpoint, lang, seed, now) {
      save = {
        ...defaultSave(seed, now),
        lang,
        name: 'Tester',
        photosensitivityAck: true,
        level: Math.min(Math.max(target, 1), 10) as LevelId,
        checkpoint,
        levelState: { entered: true },
        ending: target === 10 && checkpoint === 'armed' ? 'armed' : 'none',
      };
      persist();
      go('level', target);
    },
  };
}
